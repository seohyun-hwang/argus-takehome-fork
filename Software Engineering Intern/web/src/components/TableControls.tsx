"use client";

import { RANKING_CATEGORY_HELP } from "@/lib/rankingCategoryHelp";
import type { WhatIfCategory } from "@/lib/types";
import { CardHoverInfo } from "./CardInfoPopover";

export type TableSortColumn =
    | "rank"
    | "success_rate"
    | "median_ending_balance"
    | "p10_ending_balance"
    | "mean_shortfall"
    | "year";

export type TableSortDirection = "ascending" | "descending";

export function DifferenceLabel({
                                    displayText,
                                    higherIsBetter,
                                    numericDifference,
                                    isDarkMode,
                                }: {
    displayText: string;
    higherIsBetter: boolean;
    numericDifference: number;
    isDarkMode: boolean;
}) {
    const isNeutral = Math.abs(numericDifference) < 1e-6;
    const isImprovement = higherIsBetter ? numericDifference > 0 : numericDifference < 0;
    const colorClass = isNeutral
        ? "text-slate-400"
        : isImprovement
            ? isDarkMode
                ? "text-emerald-400"
                : "text-emerald-700"
            : isDarkMode
                ? "text-rose-400"
                : "text-rose-600";

    return (
        <span className={`block whitespace-nowrap text-[11px] font-medium tabular-nums ${colorClass}`}>
      {displayText}
    </span>
    );
}

export function SortableColumnHeader({
                                         label,
                                         columnKey,
                                         activeSortColumn,
                                         sortDirection,
                                         isDarkMode,
                                         onSortColumnClick,
                                         alignment = "right",
                                     }: {
    label: string;
    columnKey: TableSortColumn;
    activeSortColumn: TableSortColumn;
    sortDirection: TableSortDirection;
    isDarkMode: boolean;
    onSortColumnClick: (column: TableSortColumn) => void;
    alignment?: "left" | "right";
}) {
    const isActive = activeSortColumn === columnKey;
    return (
        <th
            scope="col"
            className={`px-3 py-2.5 ${alignment === "right" ? "text-right" : "text-left"}`}
        >
            <button
                type="button"
                onClick={() => onSortColumnClick(columnKey)}
                className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider transition ${
                    isActive
                        ? isDarkMode
                            ? "text-slate-100"
                            : "text-slate-900"
                        : isDarkMode
                            ? "text-slate-400 hover:text-slate-200"
                            : "text-slate-500 hover:text-slate-800"
                }`}
            >
                <span>{label}</span>
                <span className="text-[10px]">
          {isActive ? (sortDirection === "ascending" ? "▲" : "▼") : "↕"}
        </span>
            </button>
        </th>
    );
}

interface TableFilterBarProps {
    selectedCategory: WhatIfCategory | "all";
    onCategoryChange: (next: WhatIfCategory | "all") => void;
    showOnlyTargetMeetingOptions: boolean;
    onShowOnlyTargetMeetingOptionsChange: (next: boolean) => void;
    searchQuery: string;
    onSearchQueryChange: (next: string) => void;
    visibleCount: number;
    totalOptionCount: number;
    isDarkMode: boolean;
}

export function TableFilterBar({
                                   selectedCategory,
                                   onCategoryChange,
                                   showOnlyTargetMeetingOptions,
                                   onShowOnlyTargetMeetingOptionsChange,
                                   searchQuery,
                                   onSearchQueryChange,
                                   visibleCount,
                                   totalOptionCount,
                                   isDarkMode,
                               }: TableFilterBarProps) {
    return (
        <div
            className={`flex min-w-0 flex-wrap items-center gap-2.5 border-b px-3.5 py-3 sm:px-5 ${
                isDarkMode ? "border-slate-700/80" : "border-slate-200/90"
            }`}
        >
            <div
                className={`inline-flex max-w-full flex-wrap rounded-lg border p-0.5 text-xs ${
                    isDarkMode ? "border-slate-700 bg-slate-800/80" : "border-slate-200 bg-slate-50"
                }`}
            >
                {(
                    [
                        ["all", "All"],
                        ["spending_step", "Spending"],
                        ["allocation_step", "Allocation"],
                        ["glidepath", "Glidepath"],
                    ] as const
                ).map(([categoryKey, label]) => (
                    <CardHoverInfo
                        key={categoryKey}
                        help={RANKING_CATEGORY_HELP[categoryKey]}
                        isDarkMode={isDarkMode}
                        focusableWrapper={false}
                        className="inline-flex"
                    >
                        <button
                            type="button"
                            onClick={() => onCategoryChange(categoryKey)}
                            className={`rounded-md px-2.5 py-1 font-medium transition ${
                                selectedCategory === categoryKey
                                    ? isDarkMode
                                        ? "bg-slate-950 text-white shadow-xs"
                                        : "bg-white text-slate-900 shadow-xs"
                                    : isDarkMode
                                        ? "text-slate-400 hover:text-slate-100"
                                        : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            {label}
                        </button>
                    </CardHoverInfo>
                ))}
            </div>

            <label
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    isDarkMode
                        ? "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                        : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50"
                }`}
            >
                <input
                    type="checkbox"
                    checked={showOnlyTargetMeetingOptions}
                    onChange={(event) => onShowOnlyTargetMeetingOptionsChange(event.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-emerald-600"
                />
                Meets target only
            </label>

            <input
                type="search"
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                placeholder="Filter options (example: year 6, 45%)…"
                aria-label="Filter what-if options"
                className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs focus:outline-none sm:w-auto sm:min-w-[180px] sm:flex-1 ${
                    isDarkMode
                        ? "border-slate-700 bg-slate-800/80 text-slate-100 placeholder:text-slate-500 focus:border-sky-400"
                        : "border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white"
                }`}
            />

            <span
                className={`shrink-0 text-xs tabular-nums ${
                    isDarkMode ? "text-slate-400" : "text-slate-500"
                }`}
            >
        {visibleCount} of {totalOptionCount}
      </span>
        </div>
    );
}