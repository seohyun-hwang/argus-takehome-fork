"use client";

import type { CSSProperties } from "react";
import {
    CATEGORY_LABELS,
    buildCategoryBadgeStyle,
    type GraphColorPalette,
} from "@/lib/appearanceSettings";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone } from "@/lib/cardTheme";
import {
    formatCompactDollars,
    formatPercentage,
    formatSignedCompactDollars,
    formatSignedPercentagePoints,
} from "@/lib/formatting";
import type { WhatIfCategory, WhatIfResult } from "@/lib/types";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardClickInfoButton } from "./CardInfoPopover";
import {
    DifferenceLabel,
    SortableColumnHeader,
    TableFilterBar,
    type TableSortColumn,
    type TableSortDirection,
} from "./TableControls";

export type { TableSortColumn, TableSortDirection };

interface WhatIfOptionsTableProps {
    results: WhatIfResult[];
    totalOptionCount: number;
    selectedCategory: WhatIfCategory | "all";
    onCategoryChange: (nextCategory: WhatIfCategory | "all") => void;
    showOnlyTargetMeetingOptions: boolean;
    onShowOnlyTargetMeetingOptionsChange: (shouldFilter: boolean) => void;
    searchQuery: string;
    onSearchQueryChange: (nextQuery: string) => void;
    sortColumn: TableSortColumn;
    sortDirection: TableSortDirection;
    onSortColumnClick: (column: TableSortColumn) => void;
    selectedOptionId: string | null;
    topRecommendationId: string | null;
    rankIndexByOptionId: Map<string, number>;
    isDarkMode: boolean;
    cardSurfaceStyle: CSSProperties;
    graphColors: GraphColorPalette;
    onSelectOption: (resultItem: WhatIfResult) => void;
}

export function WhatIfOptionsTable({
                                       results,
                                       totalOptionCount,
                                       selectedCategory,
                                       onCategoryChange,
                                       showOnlyTargetMeetingOptions,
                                       onShowOnlyTargetMeetingOptionsChange,
                                       searchQuery,
                                       onSearchQueryChange,
                                       sortColumn,
                                       sortDirection,
                                       onSortColumnClick,
                                       selectedOptionId,
                                       topRecommendationId,
                                       rankIndexByOptionId,
                                       isDarkMode,
                                       cardSurfaceStyle,
                                       graphColors,
                                       onSelectOption,
                                   }: WhatIfOptionsTableProps) {
    const tone = getCardTone("neutral", isDarkMode);
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200/90";

    return (
        <section
            style={cardSurfaceStyle}
            className={`relative overflow-visible rounded-2xl border ${tone.container}`}
        >
            <CardAccentBorder accentClassName={tone.accentBar} />

            <div className={`border-b px-5 py-4 ${borderClass}`}>
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className={`text-sm font-semibold ${tone.title}`}>Ranked What-If Options</h2>
                    <CardClickInfoButton
                        align="left"
                        help={CARD_HELP.optionsTable}
                        isDarkMode={isDarkMode}
                    />
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${tone.badge}`}>
                        {results.length} of {totalOptionCount}
                    </span>
                </div>
                <p className={`mt-0.5 text-xs ${tone.muted}`}>
                    Ranked by target survival, spending preservation, and median ending wealth · click any row to compare against baseline
                </p>
            </div>
            <div data-ranking-controls="true">
                <TableFilterBar
                    selectedCategory={selectedCategory}
                    onCategoryChange={onCategoryChange}
                    showOnlyTargetMeetingOptions={showOnlyTargetMeetingOptions}
                    onShowOnlyTargetMeetingOptionsChange={onShowOnlyTargetMeetingOptionsChange}
                    searchQuery={searchQuery}
                    onSearchQueryChange={onSearchQueryChange}
                    visibleCount={results.length}
                    totalOptionCount={totalOptionCount}
                    isDarkMode={isDarkMode}
                />
            </div>

            <div className="max-h-[540px] overflow-auto rounded-b-2xl">
                <table className="w-full border-collapse text-left text-xs">
                    <thead
                        className={`sticky top-0 z-10 border-b backdrop-blur-md ${
                            isDarkMode ? "border-slate-700/80 bg-slate-900/90" : "border-slate-200 bg-slate-50/90"
                        }`}
                    >
                    <tr>
                        <SortableColumnHeader label="Rank" columnKey="rank" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} alignment="left" />
                        <th scope="col" className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                            What-If Adjustment
                        </th>
                        <SortableColumnHeader label="Year" columnKey="year" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} />
                        <SortableColumnHeader label="Survival" columnKey="success_rate" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} />
                        <SortableColumnHeader label="Median End" columnKey="median_ending_balance" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} />
                        <SortableColumnHeader label="10th Percentile" columnKey="p10_ending_balance" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} />
                        <SortableColumnHeader label="Mean Shortfall" columnKey="mean_shortfall" activeSortColumn={sortColumn} sortDirection={sortDirection} isDarkMode={isDarkMode} onSortColumnClick={onSortColumnClick} />
                        <th scope="col" className={`px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                            Status
                        </th>
                    </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? "divide-slate-800" : "divide-slate-100"}`}>
                    {results.length === 0 ? (
                        <tr>
                            <td colSpan={8} className={`px-5 py-12 text-center text-sm ${tone.muted}`}>
                                No options match your current filters.
                            </td>
                        </tr>
                    ) : (
                        results.map((item) => {
                            const isSelected = item.option.id === selectedOptionId;
                            const isTop = item.option.id === topRecommendationId;
                            const rankNumber = (rankIndexByOptionId.get(item.option.id) ?? 0) + 1;
                            const color = graphColors[item.option.category];

                            return (
                                <tr
                                    key={item.option.id}
                                    onClick={() => onSelectOption(item)}
                                    tabIndex={0}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            onSelectOption(item);
                                        }
                                    }}
                                    className={`cursor-pointer transition-colors focus:outline-none ${
                                        isSelected
                                            ? isDarkMode
                                                ? "bg-sky-500/15"
                                                : "bg-sky-50/90"
                                            : isDarkMode
                                                ? "hover:bg-slate-800/60"
                                                : "hover:bg-slate-50/90"
                                    }`}
                                >
                                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400 tabular-nums">{rankNumber}</td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className={`font-medium ${tone.title}`}>{item.option.label}</span>
                                            <span style={buildCategoryBadgeStyle(color, isDarkMode)} className="rounded border px-1.5 py-0.5 text-[10px] font-semibold">
                                                {CATEGORY_LABELS[item.option.category].shortLabel}
                                            </span>
                                            {isTop && (
                                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                                                    Top Pick
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                                        Year {item.option.year}
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                        <span className={`font-semibold ${tone.title}`}>{formatPercentage(item.metrics.success_rate, 1)}</span>
                                        <DifferenceLabel displayText={formatSignedPercentagePoints(item.delta_vs_base.success_rate, 1)} higherIsBetter={true} numericDifference={item.delta_vs_base.success_rate} isDarkMode={isDarkMode} />
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                        <span className={`font-semibold ${tone.title}`}>{formatCompactDollars(item.metrics.median_ending_balance)}</span>
                                        <DifferenceLabel displayText={formatSignedCompactDollars(item.delta_vs_base.median_ending_balance)} higherIsBetter={true} numericDifference={item.delta_vs_base.median_ending_balance} isDarkMode={isDarkMode} />
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                        <span className={`font-semibold ${tone.title}`}>{formatCompactDollars(item.metrics.p10_ending_balance)}</span>
                                        <DifferenceLabel displayText={formatSignedCompactDollars(item.delta_vs_base.p10_ending_balance)} higherIsBetter={true} numericDifference={item.delta_vs_base.p10_ending_balance} isDarkMode={isDarkMode} />
                                    </td>
                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                        <span className={`font-semibold ${tone.title}`}>{formatCompactDollars(item.metrics.mean_shortfall)}</span>
                                        <DifferenceLabel displayText={formatSignedCompactDollars(item.delta_vs_base.mean_shortfall)} higherIsBetter={false} numericDifference={item.delta_vs_base.mean_shortfall} isDarkMode={isDarkMode} />
                                    </td>
                                    <td className="px-3 py-2.5 text-right">
                                        <span
                                            className={
                                                item.metrics.meets_target
                                                    ? "inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                                                    : isDarkMode
                                                        ? "inline-flex items-center rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400"
                                                        : "inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500"
                                            }
                                        >
                                            {item.metrics.meets_target ? "Meets" : "Below"}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })
                    )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}