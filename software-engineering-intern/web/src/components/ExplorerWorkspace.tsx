"use client";

import { useEffect, useMemo, useState } from "react";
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
import { ConfirmActionModal } from "./ConfirmActionModel";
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
    const [sortColumn, setSortColumn] = useState<TableSortColumn>("rank");
    const [sortDirection, setSortDirection] = useState<TableSortDirection>("ascending");
    const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

    const { plan, settings } = document;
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
    } = useWhatIfExploration(plan, scenarioCount, randomSeed);

    const explorationData = useMemo(
        () => limitExplorationOptions(rawExplorationData, MAX_DISPLAY_OPTIONS),
        [rawExplorationData],
    );

    const {
        summary: aiSummary,
        isLoading: isSummaryLoading,
        errorMessage: summaryError,
        regenerate: regenerateSummary,
    } = useAiSummary(plan, explorationData);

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

    const commitDocumentUpdate = (patch: Partial<PlanDocument>) =>
        onUpdateDocument({
            ...document,
            ...patch,
            updatedAt: new Date().toISOString(),
        });

    const updateSettings = (nextSettings: AppearanceAndGraphSettings) =>
        commitDocumentUpdate({ settings: nextSettings });

    function handleSortClick(column: TableSortColumn) {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === "ascending" ? "descending" : "ascending"));
        } else {
            setSortColumn(column);
            setSortDirection(
                column === "rank" || column === "mean_shortfall" || column === "year"
                    ? "ascending"
                    : "descending",
            );
        }
    }

    function handleToggleTheme() {
        const nextMode = isDarkMode ? "light" : "dark";
        const swapBase =
            (settings.themeMode === "light" && settings.graphColors.baseline.toUpperCase() === "#0F172A") ||
            (settings.themeMode === "dark" && settings.graphColors.baseline.toUpperCase() === "#F8FAFC");
        updateSettings({
            ...settings,
            themeMode: nextMode,
            graphColors: swapBase
                ? { ...settings.graphColors, baseline: nextMode === "dark" ? "#F8FAFC" : "#0F172A" }
                : settings.graphColors,
        });
    }

    const handleToggleLayer = (layerKey: keyof GraphLayerVisibility) =>
        updateSettings({
            ...settings,
            graphVisibility: {
                ...settings.graphVisibility,
                [layerKey]: !settings.graphVisibility[layerKey],
            },
        });

    function handleConfirmAction() {
        if (pendingConfirm === "pdf") {
            exportDocumentPdf({
                document,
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
        <div className={`relative z-10 min-h-screen w-full overflow-x-clip transition-colors duration-300 ${workspaceBgClass}`}>
            <ExplorerHeader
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
                onSaveTitle={(title, subtitle) => commitDocumentUpdate({ title, subtitle })}
                onBackToDocuments={onBackToDocuments}
                onRequestDownloadPdf={() => setPendingConfirm("pdf")}
                onRequestDeleteDocument={onDeleteDocument ? () => setPendingConfirm("delete") : undefined}
                onToggleTheme={handleToggleTheme}
                onOpenSettings={() => setIsSettingsOpen((prev) => !prev)}
                onSignOut={onSignOut}
                settingsDropdown={
                    <SettingsWindow
                        isOpen={isSettingsOpen}
                        documentTitle={document.title}
                        documentSubtitle={document.subtitle}
                        settings={settings}
                        account={account}
                        onTitleChange={(title, subtitle) => commitDocumentUpdate({ title, subtitle })}
                        onSettingsChange={updateSettings}
                        onClose={() => setIsSettingsOpen(false)}
                    />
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

                <AiSummaryCard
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
                            plan={plan}
                            defaultPlan={defaultPlan}
                            isDarkMode={isDarkMode}
                            cardSurfaceStyle={cardSurfaceStyle}
                            onPlanChange={(nextPlan) => commitDocumentUpdate({ plan: nextPlan })}
                            onResetPlan={() => commitDocumentUpdate({ plan: defaultPlan })}
                        />
                    </div>

                    <div className="w-full min-w-0 max-w-full space-y-5 lg:col-span-8 xl:col-span-9">
                        {explorationData ? (
                            <>
                                <MetricsRow
                                    plan={plan}
                                    explorationData={explorationData}
                                    isDarkMode={isDarkMode}
                                    visualTheme={visualTheme}
                                />
                                <TradeoffScatterChart
                                    results={filteredResults}
                                    baselineMetrics={explorationData.base_metrics}
                                    successThreshold={plan.success_threshold}
                                    selectedOptionId={selectedOptionId}
                                    topRecommendationId={explorationData.top_recommendation_id}
                                    isDarkMode={isDarkMode}
                                    visualTheme={visualTheme}
                                    cardSurfaceStyle={cardSurfaceStyle}
                                    graphColors={settings.graphColors}
                                    graphVisibility={settings.graphVisibility}
                                    graphAxisWindow={settings.graphAxisWindow}
                                    onToggleLayer={handleToggleLayer}
                                    onResetAxisWindow={() =>
                                        updateSettings({
                                            ...settings,
                                            graphAxisWindow: {
                                                ...settings.graphAxisWindow,
                                                useCustomIndependentRange: false,
                                                useCustomDependentRange: false,
                                            },
                                        })
                                    }
                                    onSelectOption={(item) => setSelectedOptionId(item.option.id)}
                                />
                                <CustomWhatIfPreviewPanel
                                    plan={plan}
                                    scenarioCount={scenarioCount}
                                    randomSeed={randomSeed}
                                    isDarkMode={isDarkMode}
                                    cardSurfaceStyle={cardSurfaceStyle}
                                />
                                <WhatIfOptionsTable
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
                                    onSelectOption={(item) => setSelectedOptionId(item.option.id)}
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

            <OptionComparisonDrawer
                selectedResult={selectedResult}
                baselineMetrics={explorationData?.base_metrics ?? null}
                plan={plan}
                isDarkMode={isDarkMode}
                graphColors={settings.graphColors}
                onClose={() => setSelectedOptionId(null)}
            />

            <ConfirmActionModal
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