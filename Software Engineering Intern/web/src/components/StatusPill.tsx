"use client";

import type { ExploreResponse } from "@/lib/types";

interface StatusPillProps {
    isDarkMode: boolean;
    isRefreshing: boolean;
    activeErrorMessage: string | null;
    explorationData: ExploreResponse | null;
    roundTripMilliseconds: number | null;
}

export function StatusPill({
                               isDarkMode,
                               isRefreshing,
                               activeErrorMessage,
                               explorationData,
                               roundTripMilliseconds,
                           }: StatusPillProps) {
    const isWaiting = isRefreshing || (!explorationData && !activeErrorMessage);

    const pillStyleClass = activeErrorMessage
        ? "border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-200"
        : isWaiting
            ? "border-amber-500 bg-amber-400/90 text-amber-950 dark:border-amber-400 dark:bg-amber-500/90 dark:text-slate-950"
            : isDarkMode
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-100"
                : "border-emerald-300 bg-emerald-50/90 text-emerald-950";

    const hoverCardClass = isDarkMode
        ? "border-slate-700 bg-slate-900/95 text-slate-100"
        : "border-slate-200 bg-white/95 text-slate-900";

    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";
    const simulationMs = explorationData ? Math.round(explorationData.elapsed_ms) : null;

    return (
        <div className="group relative inline-flex items-center" aria-live="polite">
            <div
                tabIndex={0}
                aria-describedby="status-timing-hovercard"
                className={`inline-flex h-8 w-[224px] cursor-default items-center justify-center gap-2 rounded-full border px-3 text-xs font-medium tabular-nums transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${pillStyleClass}`}
            >
        <span
            className={`h-2 w-2 shrink-0 rounded-full ${
                activeErrorMessage
                    ? "bg-rose-600"
                    : isWaiting
                        ? "animate-pulse bg-amber-950"
                        : "bg-emerald-500"
            }`}
        />
                <span className="truncate">
          {activeErrorMessage
              ? "Calculation Error"
              : isWaiting
                  ? "Please wait..."
                  : `${explorationData!.num_scenarios.toLocaleString()} paths · ${explorationData!.results.length} options`}
        </span>
            </div>

            {/* Hover / Focus Timing Card */}
            <div
                id="status-timing-hovercard"
                role="tooltip"
                style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                className={`pointer-events-none invisible absolute left-1/2 top-full z-40 mt-2 w-56 -translate-x-1/2 translate-y-1 rounded-xl border p-3 text-xs opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 ${hoverCardClass}`}
            >
                <div
                    aria-hidden="true"
                    className={`absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t ${
                        isDarkMode ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white"
                    }`}
                />

                <div className="relative space-y-2">
                    <div className={`text-[10px] font-semibold uppercase tracking-wider ${mutedText}`}>
                        Run Timing
                    </div>

                    {explorationData ? (
                        <div className="space-y-1 font-mono text-[11px] tabular-nums">
                            <div className="flex items-center justify-between gap-2">
                                <span className={mutedText}>Simulation</span>
                                <span className="font-semibold">{simulationMs} ms</span>
                            </div>
                            {roundTripMilliseconds !== null && (
                                <div className="flex items-center justify-between gap-2">
                                    <span className={mutedText}>Total round-trip</span>
                                    <span className="font-semibold">{roundTripMilliseconds} ms</span>
                                </div>
                            )}
                            {isWaiting && (
                                <div className="pt-1 font-sans text-[11px] text-amber-500">
                                    Recalculating updated plan...
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={`text-[11px] ${mutedText}`}>
                            {activeErrorMessage ? "Last request failed." : "Connecting to simulation server..."}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}