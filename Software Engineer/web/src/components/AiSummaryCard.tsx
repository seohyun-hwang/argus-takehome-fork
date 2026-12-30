"use client";

import { useState } from "react";
import type { AiSummaryResponse } from "@/lib/api";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone } from "@/lib/cardTheme";
import type { VisualThemeId } from "@/lib/visualThemes";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardClickInfoButton } from "./CardInfoPopover";

interface AiSummaryCardProps {
    isDarkMode: boolean;
    visualTheme?: VisualThemeId;
    summary: AiSummaryResponse | null;
    isLoading: boolean;
    errorMessage: string | null;
    onRegenerate: () => void;
}

export function AiSummaryCard({
                                  isDarkMode,
                                  visualTheme,
                                  summary,
                                  isLoading,
                                  errorMessage,
                                  onRegenerate,
                              }: AiSummaryCardProps) {
    const [audienceMode, setAudienceMode] = useState<"simple" | "technical">("simple");
    const isTechnical = audienceMode === "technical";
    const tone = getCardTone("aiSummary", isDarkMode, visualTheme);

    const paneStyle = isTechnical
        ? isDarkMode
            ? "border-indigo-500/25 bg-indigo-950/35 text-slate-100"
            : "border-indigo-200/80 bg-indigo-50/45 text-slate-800"
        : isDarkMode
            ? "border-teal-500/25 bg-teal-950/35 text-slate-100"
            : "border-teal-200/80 bg-teal-50/50 text-slate-800";

    return (
        <section className={`relative overflow-visible rounded-2xl border ${tone.container}`}>
            <CardAccentBorder accentClassName={tone.accentBar} />

            <div className="p-4 sm:p-5">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className={`text-sm font-semibold tracking-tight ${tone.title}`}>
                            AI Plan Summary
                        </h2>
                        <CardClickInfoButton
                            align="left"
                            help={CARD_HELP.aiSummary}
                            isDarkMode={isDarkMode}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs">
                            <span
                                className={`cursor-pointer select-none transition-opacity ${
                                    !isTechnical ? `font-semibold ${tone.title}` : `${tone.muted} opacity-75`
                                }`}
                                onClick={() => setAudienceMode("simple")}
                            >
                                Simple
                            </span>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={isTechnical}
                                aria-label="Toggle between simple and financial technical summary"
                                onClick={() =>
                                    setAudienceMode((prev) => (prev === "simple" ? "technical" : "simple"))
                                }
                                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50 ${
                                    isTechnical
                                        ? isDarkMode
                                            ? "border-indigo-400/50 bg-indigo-500/80"
                                            : "border-indigo-500 bg-indigo-600"
                                        : isDarkMode
                                            ? "border-teal-400/50 bg-teal-500/80"
                                            : "border-teal-500 bg-teal-600"
                                }`}
                            >
                                <span
                                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                        isTechnical ? "translate-x-5" : "translate-x-1"
                                    }`}
                                />
                            </button>

                            <span
                                className={`cursor-pointer select-none transition-opacity ${
                                    isTechnical ? `font-semibold ${tone.title}` : `${tone.muted} opacity-75`
                                }`}
                                onClick={() => setAudienceMode("technical")}
                            >
                                Technical
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={onRegenerate}
                            disabled={isLoading}
                            className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                                isDarkMode
                                    ? "border-teal-400/40 bg-teal-500/20 text-teal-100 hover:bg-teal-500/30 disabled:opacity-50"
                                    : "border-teal-300 bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-50"
                            }`}
                        >
                            {isLoading ? "Generating..." : "Regenerate"}
                        </button>
                    </div>
                </div>

                {errorMessage ? (
                    <p className="text-xs text-rose-500">{errorMessage}</p>
                ) : isLoading && !summary ? (
                    <div className="h-20 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
                ) : (
                    <div className={`rounded-xl border p-3.5 transition-colors duration-200 ${paneStyle}`}>
                        <div className="mb-1.5 flex items-center gap-1.5">
                            <span
                                className={`h-2 w-2 rounded-full ${isTechnical ? "bg-indigo-500" : "bg-teal-500"}`}
                            />
                            <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                                {isTechnical ? "Financial Technical Analysis" : "Simple Overview"}
                            </h3>
                        </div>
                        <p className={isTechnical ? "font-mono text-[12px] leading-relaxed" : "text-[13px] leading-relaxed"}>
                            {isTechnical
                                ? (summary?.technical_summary ??
                                    "Run a simulation to generate quantitative financial diagnostics.")
                                : (summary?.layman_summary ??
                                    "Run a simulation to generate a simple summary.")}
                        </p>
                    </div>
                )}
            </div>
        </section>
    );
}