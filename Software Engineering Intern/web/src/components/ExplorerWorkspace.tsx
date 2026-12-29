"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useAiSummary } from "@/hooks/useAiSummary";
import { useWhatIfExploration } from "@/hooks/useWhatIfExploration";
import {
    buildCardSurfaceStyle,
    type AppearanceAndGraphSettings,
    type GraphLayerVisibility,
} from "@/lib/appearanceSettings";
import type { PlanDocument } from "@/lib/documentStore";
import { exportDocumentPdf, savePdfDocumentSnapshot } from "@/lib/pdfExport";
import type { ExploreResponse, HouseholdPlan, WhatIfCategory, WhatIfResult } from "@/lib/types";
import { VISUAL_THEMES, resolveVisualTheme } from "@/lib/visualThemes";
import type { AccountSettingsHandlers } from "./AccountSettingsTab";
import { AiSummaryCard } from "./AiSummaryCard";
import { BaselinePlanSidebar } from "./BaselinePlanSidebar";
import { ConfirmActionModel } from "./ConfirmActionModel";
import { CustomWhatIfPreviewPanel } from "./CustomWhatIfPreviewPanel";
import { ExplorerHeader } from "./ExplorerHeader";
import { MetricsRow } from "./MetricsRow";
import { OptionComparisonDrawer } from "./OptionComparisonDrawer";
import { SettingsWindow } from "./SettingsWindow";
import { TradeoffScatterChart } from "./TradeoffScatterChart";
import {
    WhatIfOptionsTable,
    type TableSortColumn,
    type TableSortDirection,
} from "./WhatIfOptionsTable";

const MAX_DISPLAY_OPTIONS = 120;
const DOCUMENT_PERSIST_DEBOUNCE_MS = 400;

const MemoExplorerHeader = memo(ExplorerHeader);
const MemoAiSummaryCard = memo(AiSummaryCard);
const MemoMetricsRow = memo(MetricsRow);
const MemoTradeoffScatterChart = memo(TradeoffScatterChart);
const MemoCustomWhatIfPreviewPanel = memo(CustomWhatIfPreviewPanel);
const MemoWhatIfOptionsTable = memo(WhatIfOptionsTable);
const MemoOptionComparisonDrawer = memo(OptionComparisonDrawer);

function limitExplorationOptions(
    data: ExploreResponse | null,
    maxOptions: number,
): ExploreResponse | null {
    if (!data || data.results.length <= maxOptions) return data;
    if (maxOptions <= 0) return { ...data, results: [] };

    // Group original indices by category while preserving backend rank order
    const buckets = new Map<WhatIfCategory, number[]>();
    data.results.forEach((item, index) => {
        const list = buckets.get(item.option.category) ?? [];
        list.push(index);
        buckets.set(item.option.category, list);
    });

    // Allocate proportional quotas summing to maxOptions (largest-remainder method)
    const total = data.results.length;
    const allocations = Array.from(buckets.entries()).map(([category, indices]) => {
        const exact = (indices.length / total) * maxOptions;
        const base = Math.floor(exact);
        return { category, indices, count: base, remainder: exact - base };
    });

    let remaining = maxOptions - allocations.reduce((sum, entry) => sum + entry.count, 0);
    allocations
        .slice()
        .sort((a, b) => b.remainder - a.remainder)
        .forEach((entry) => {
            if (remaining > 0 && entry.count < entry.indices.length) {
                entry.count += 1;
                remaining -= 1;
            }
        });

    const selectedIndices = new Set<number>();
    allocations.forEach(({ indices, count }) => {
        for (let i = 0; i < count; i += 1) {
            selectedIndices.add(indices[i]);
        }
    });

    // Guarantee top_recommendation_id is never dropped, swapping within its category when possible
    const topIndex = data.results.findIndex(
        (item) => item.option.id === data.top_recommendation_id,
    );
    if (topIndex !== -1 && !selectedIndices.has(topIndex)) {
        const topCategory = data.results[topIndex].option.category;
        const sameCategorySelected = Array.from(selectedIndices).filter(
            (idx) => data.results[idx].option.category === topCategory,
        );
        const dropIndex =
            sameCategorySelected.length > 0
                ? Math.max(...sameCategorySelected)
                : Math.max(...selectedIndices);
        selectedIndices.delete(dropIndex);
        selectedIndices.add(topIndex);
    }

    const cappedResults = Array.from(selectedIndices)
        .sort((a, b) => a - b)
        .map((index) => data.results[index]);

    return {
        ...data,
        results: cappedResults,
    };
}

interface ExplorerWorkspaceProps {
    document: PlanDocument;
    defaultPlan: HouseholdPlan;
    scenarioCount: number;
    randomSeed: number;
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    account?: AccountSettingsHandlers;
    onUpdateDocument: (nextDocument: PlanDocument) => void;
    onDeleteDocument?: (documentId: string) => void;
    onBackToDocuments: () => void;
    onSignOut: () => void;
}

export function ExplorerWorkspace({
                                      document,
                                      defaultPlan,
                                      scenarioCount,
                                      randomSeed,
                                      username,
                                      displayName,
                                      avatarUrl,
                                      account,
                                      onUpdateDocument,
                                      onDeleteDocument,
                                      onBackToDocuments,
                                      onSignOut,
                                  }: ExplorerWorkspaceProps) {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [pendingConfirm, setPendingConfirm] = useState<"pdf" | "delete" | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<WhatIfCategory | "all">("all");
    const [onlyTargetMeeting, setOnlyTargetMeeting] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortState, setSortState] = useState<{
        column: TableSortColumn;
        direction: TableSortDirection;
    }>({ column: "rank", direction: "ascending" });
    const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

    // Keep live slider edits local so drags don't synchronously serialize localStorage or re-render HomePage
    const [draftPlan, setDraftPlan] = useState<HouseholdPlan>(document.plan);
    const deferredPlan = useDeferredValue(draftPlan);

    const documentRef = useRef(document);
    documentRef.current = document;
    const draftPlanRef = useRef(draftPlan);
    draftPlanRef.current = draftPlan;
    const lastPersistedPlanRef = useRef<HouseholdPlan>(document.plan);

    useEffect(() => {
        setDraftPlan(document.plan);
        lastPersistedPlanRef.current = document.plan;
        // Only reset local draft when switching to a different document
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [document.id]);

    useEffect(() => {
        if (draftPlan === lastPersistedPlanRef.current) return;
        const timer = window.setTimeout(() => {
            lastPersistedPlanRef.current = draftPlan;
            onUpdateDocument({
                ...documentRef.current,
                plan: draftPlan,
                updatedAt: new Date().toISOString(),
            });
        }, DOCUMENT_PERSIST_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [draftPlan, onUpdateDocument]);

    const { settings } = document;
    const { column: sortColumn, direction: sortDirection } = sortState;
    const isDarkMode = settings.themeMode === "dark";
    const visualTheme = resolveVisualTheme(settings.visualTheme);
    const themeDef = VISUAL_THEMES[visualTheme];
    const workspaceBgClass = settings.backgroundImageUrl
        ? ""
        : isDarkMode
            ? themeDef.workspaceBgDark
            : themeDef.workspaceBgLight;

    const cardSurfaceStyle = useMemo(
        () => buildCardSurfaceStyle(settings.themeMode, settings.cardOpacity),
        [settings.themeMode, settings.cardOpacity],
    );

    const {
        explorationData: rawExplorationData,
        isRefreshing,
        errorMessage,
        roundTripMilliseconds,
    } = useWhatIfExploration(draftPlan, scenarioCount, randomSeed);

    const explorationData = useMemo(
        () => limitExplorationOptions(rawExplorationData, MAX_DISPLAY_OPTIONS),
        [rawExplorationData],
    );

    const {
        summary: aiSummary,
        isLoading: isSummaryLoading,
        errorMessage: summaryError,
        regenerate: regenerateSummary,
    } = useAiSummary(draftPlan, explorationData);

    // Keep the shared PDF snapshot synced so Document Portal exports produce the exact same PDF
    useEffect(() => {
        if (!explorationData) return;
        const timer = window.setTimeout(() => {
            savePdfDocumentSnapshot(document.id, { explorationData, aiSummary });
        }, 200);
        return () => window.clearTimeout(timer);
    }, [document.id, explorationData, aiSummary]);

    const rankIndexById = useMemo(() => {
        const map = new Map<string, number>();
        explorationData?.results.forEach((item, idx) => map.set(item.option.id, idx));
        return map;
    }, [explorationData]);

    const filteredResults = useMemo(() => {
        if (!explorationData) return [];
        const query = searchQuery.trim().toLowerCase();
        const list = explorationData.results.filter((item) => {
            if (selectedCategory !== "all" && item.option.category !== selectedCategory) return false;
            if (onlyTargetMeeting && !item.metrics.meets_target) return false;
            if (
                query &&
                !item.option.label.toLowerCase().includes(query) &&
                !item.option.id.toLowerCase().includes(query)
            ) {
                return false;
            }
            return true;
        });
        const dir = sortDirection === "ascending" ? 1 : -1;
        return [...list].sort((a, b) => {
            if (sortColumn === "rank") {
                return ((rankIndexById.get(a.option.id) ?? 0) - (rankIndexById.get(b.option.id) ?? 0)) * dir;
            }
            if (sortColumn === "year") return (a.option.year - b.option.year) * dir;
            return (a.metrics[sortColumn] - b.metrics[sortColumn]) * dir;
        });
    }, [
        explorationData,
        selectedCategory,
        onlyTargetMeeting,
        searchQuery,
        sortColumn,
        sortDirection,
        rankIndexById,
    ]);

    const selectedResult = useMemo<WhatIfResult | null>(
        () => explorationData?.results.find((item) => item.option.id === selectedOptionId) ?? null,
        [selectedOptionId, explorationData],
    );

    const commitDocumentUpdate = useCallback(
        (patch: Partial<PlanDocument>) => {
            const nextPlan = patch.plan ?? draftPlanRef.current;
            lastPersistedPlanRef.current = nextPlan;
            if (patch.plan) {
                setDraftPlan(patch.plan);
            }
            onUpdateDocument({
                ...documentRef.current,
                ...patch,
                plan: nextPlan,
                updatedAt: new Date().toISOString(),
            });
        },
        [onUpdateDocument],
    );

    const updateSettings = useCallback(
        (nextSettings: AppearanceAndGraphSettings) =>
            commitDocumentUpdate({ settings: nextSettings }),
        [commitDocumentUpdate],
    );

    const handleSaveTitle = useCallback(
        (title: string, subtitle: string) => commitDocumentUpdate({ title, subtitle }),
        [commitDocumentUpdate],
    );

    const handleResetPlan = useCallback(
        () => commitDocumentUpdate({ plan: defaultPlan }),
        [commitDocumentUpdate, defaultPlan],
    );

    const handleBackToDocuments = useCallback(() => {
        if (draftPlanRef.current !== lastPersistedPlanRef.current) {
            lastPersistedPlanRef.current = draftPlanRef.current;
            onUpdateDocument({
                ...documentRef.current,
                plan: draftPlanRef.current,
                updatedAt: new Date().toISOString(),
            });
        }
        onBackToDocuments();
    }, [onBackToDocuments, onUpdateDocument]);

    const handleSortClick = useCallback((column: TableSortColumn) => {
        setSortState((prev) => {
            if (prev.column === column) {
                return {
                    column,
                    direction: prev.direction === "ascending" ? "descending" : "ascending",
                };
            }
            return {
                column,
                direction:
                    column === "rank" || column === "mean_shortfall" || column === "year"
                        ? "ascending"
                        : "descending",
            };
        });
    }, []);

    const handleToggleTheme = useCallback(() => {
        const currentSettings = documentRef.current.settings;
        const nextMode = currentSettings.themeMode === "dark" ? "light" : "dark";
        const swapBase =
            (currentSettings.themeMode === "light" &&
                currentSettings.graphColors.baseline.toUpperCase() === "#0F172A") ||
            (currentSettings.themeMode === "dark" &&
                currentSettings.graphColors.baseline.toUpperCase() === "#F8FAFC");
        updateSettings({
            ...currentSettings,
            themeMode: nextMode,
            graphColors: swapBase
                ? {
                    ...currentSettings.graphColors,
                    baseline: nextMode === "dark" ? "#F8FAFC" : "#0F172A",
                }
                : currentSettings.graphColors,
        });
    }, [updateSettings]);

    const handleToggleLayer = useCallback(
        (layerKey: keyof GraphLayerVisibility) => {
            const currentSettings = documentRef.current.settings;
            updateSettings({
                ...currentSettings,
                graphVisibility: {
                    ...currentSettings.graphVisibility,
                    [layerKey]: !currentSettings.graphVisibility[layerKey],
                },
            });
        },
        [updateSettings],
    );

    const handleResetAxisWindow = useCallback(() => {
        const currentSettings = documentRef.current.settings;
        updateSettings({
            ...currentSettings,
            graphAxisWindow: {
                ...currentSettings.graphAxisWindow,
                useCustomIndependentRange: false,
                useCustomDependentRange: false,
            },
        });
    }, [updateSettings]);

    const handleSelectOption = useCallback((item: WhatIfResult) => {
        setSelectedOptionId(item.option.id);
    }, []);

    const handleCloseDrawer = useCallback(() => {
        setSelectedOptionId(null);
    }, []);

    const handleOpenSettings = useCallback(() => {
        setIsSettingsOpen((prev) => !prev);
    }, []);

    const handleRequestDownloadPdf = useCallback(() => {
        setPendingConfirm("pdf");
    }, []);

    const handleRequestDeleteDocument = useMemo(
        () => (onDeleteDocument ? () => setPendingConfirm("delete") : undefined),
        [onDeleteDocument],
    );

    function handleConfirmAction() {
        if (pendingConfirm === "pdf") {
            exportDocumentPdf({
                document: { ...documentRef.current, plan: draftPlanRef.current },
                author: { username, displayName: displayName ?? account?.displayName },
                explorationData,
                aiSummary,
            });
        } else if (pendingConfirm === "delete" && onDeleteDocument) {
            onDeleteDocument(document.id);
        }
        setPendingConfirm(null);
    }

    return (
        <div
            className={`relative z-10 min-h-screen w-full overflow-x-clip transition-colors duration-300 ${workspaceBgClass}`}
        >
            <MemoExplorerHeader
                documentTitle={document.title}
                documentSubtitle={document.subtitle}
                lastUpdatedAt={document.updatedAt}
                username={username}
                displayName={displayName ?? account?.displayName}
                avatarUrl={avatarUrl ?? account?.avatarUrl}
                isDarkMode={isDarkMode}
                cardSurfaceStyle={cardSurfaceStyle}
                isRefreshing={isRefreshing}
                activeErrorMessage={errorMessage}
                explorationData={explorationData}
                roundTripMilliseconds={roundTripMilliseconds}
                onSaveTitle={handleSaveTitle}
                onBackToDocuments={handleBackToDocuments}
                onRequestDownloadPdf={handleRequestDownloadPdf}
                onRequestDeleteDocument={handleRequestDeleteDocument}
                onToggleTheme={handleToggleTheme}
                onOpenSettings={handleOpenSettings}
                onSignOut={onSignOut}
                settingsDropdown={
                    isSettingsOpen ? (
                        <SettingsWindow
                            isOpen={isSettingsOpen}
                            documentTitle={document.title}
                            documentSubtitle={document.subtitle}
                            settings={settings}
                            account={account}
                            onTitleChange={handleSaveTitle}
                            onSettingsChange={updateSettings}
                            onClose={() => setIsSettingsOpen(false)}
                        />
                    ) : null
                }
            />

            <main className="mx-auto w-full min-w-0 max-w-[1440px] space-y-5 px-4 py-5 sm:px-6 sm:py-6">
                {errorMessage && (
                    <div
                        role="alert"
                        className="rounded-xl border border-rose-300 bg-rose-500/15 px-4 py-3 text-sm text-rose-600 dark:text-rose-200"
                    >
                        <strong>Error:</strong> {errorMessage}
                    </div>
                )}

                <MemoAiSummaryCard
                    isDarkMode={isDarkMode}
                    visualTheme={visualTheme}
                    summary={aiSummary}
                    isLoading={isSummaryLoading}
                    errorMessage={summaryError}
                    onRegenerate={regenerateSummary}
                />

                <div className="grid min-w-0 items-start gap-6 lg:grid-cols-12">
                    <div className="w-full min-w-0 max-w-full lg:col-span-4 xl:col-span-3">
                        <BaselinePlanSidebar
                            plan={draftPlan}
                            defaultPlan={defaultPlan}
                            isDarkMode={isDarkMode}
                            cardSurfaceStyle={cardSurfaceStyle}
                            onPlanChange={setDraftPlan}
                            onResetPlan={handleResetPlan}
                        />
                    </div>

                    <div className="w-full min-w-0 max-w-full space-y-5 lg:col-span-8 xl:col-span-9">
                        {explorationData ? (
                            <>
                                <MemoMetricsRow
                                    plan={deferredPlan}
                                    explorationData={explorationData}
                                    isDarkMode={isDarkMode}
                                    visualTheme={visualTheme}
                                />
                                <MemoTradeoffScatterChart
                                    results={filteredResults}
                                    baselineMetrics={explorationData.base_metrics}
                                    successThreshold={deferredPlan.success_threshold}
                                    selectedOptionId={selectedOptionId}
                                    topRecommendationId={explorationData.top_recommendation_id}
                                    isDarkMode={isDarkMode}
                                    visualTheme={visualTheme}
                                    cardSurfaceStyle={cardSurfaceStyle}
                                    graphColors={settings.graphColors}
                                    graphVisibility={settings.graphVisibility}
                                    graphAxisWindow={settings.graphAxisWindow}
                                    onToggleLayer={handleToggleLayer}
                                    onResetAxisWindow={handleResetAxisWindow}
                                    onSelectOption={handleSelectOption}
                                />
                                <MemoCustomWhatIfPreviewPanel
                                    plan={deferredPlan}
                                    scenarioCount={scenarioCount}
                                    randomSeed={randomSeed}
                                    isDarkMode={isDarkMode}
                                    cardSurfaceStyle={cardSurfaceStyle}
                                />
                                <MemoWhatIfOptionsTable
                                    results={filteredResults}
                                    totalOptionCount={explorationData.results.length}
                                    selectedCategory={selectedCategory}
                                    onCategoryChange={setSelectedCategory}
                                    showOnlyTargetMeetingOptions={onlyTargetMeeting}
                                    onShowOnlyTargetMeetingOptionsChange={setOnlyTargetMeeting}
                                    searchQuery={searchQuery}
                                    onSearchQueryChange={setSearchQuery}
                                    sortColumn={sortColumn}
                                    sortDirection={sortDirection}
                                    onSortColumnClick={handleSortClick}
                                    selectedOptionId={selectedOptionId}
                                    topRecommendationId={explorationData.top_recommendation_id}
                                    rankIndexByOptionId={rankIndexById}
                                    isDarkMode={isDarkMode}
                                    cardSurfaceStyle={cardSurfaceStyle}
                                    graphColors={settings.graphColors}
                                    onSelectOption={handleSelectOption}
                                />
                            </>
                        ) : (
                            <div
                                style={cardSurfaceStyle}
                                className="rounded-xl border border-slate-200/80 p-10 text-center text-sm dark:border-slate-700/80"
                            >
                                Please wait...
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <MemoOptionComparisonDrawer
                selectedResult={selectedResult}
                baselineMetrics={explorationData?.base_metrics ?? null}
                plan={deferredPlan}
                isDarkMode={isDarkMode}
                graphColors={settings.graphColors}
                onClose={handleCloseDrawer}
            />

            <ConfirmActionModel
                isOpen={pendingConfirm !== null}
                title={pendingConfirm === "delete" ? "Delete Document?" : "Download PDF Report?"}
                description={
                    pendingConfirm === "delete"
                        ? "This will permanently delete this document and return you to the Document Portal."
                        : "This will generate a 2-page Letter PDF report containing the trade-off graph, top what-if options, AI summaries, and plan assumptions."
                }
                detailLine={document.title}
                confirmLabel={pendingConfirm === "delete" ? "Delete Permanently" : "Download PDF"}
                tone={pendingConfirm === "delete" ? "danger" : "primary"}
                isDarkMode={isDarkMode}
                onConfirm={handleConfirmAction}
                onCancel={() => setPendingConfirm(null)}
            />
        </div>
    );
}