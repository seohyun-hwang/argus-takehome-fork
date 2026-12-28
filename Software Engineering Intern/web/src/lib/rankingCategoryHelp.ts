import type { CardHelpEntry } from "./cardHelpCopy";
import type { WhatIfCategory } from "./types";

export type RankingCategoryFilterKey = WhatIfCategory | "all";

export const RANKING_CATEGORY_HELP: Record<RankingCategoryFilterKey, CardHelpEntry> = {
    all: {
        title: "All Categories",
        body: "Shows every tested adjustment side by side across spending changes, one-time allocation shifts, and gradual equity glidepaths.",
        tip: "Compare the top rows here first to see which lever moves your survival rate the most.",
    },
    spending_step: {
        title: "Spending Step",
        body: "Tests a permanent step up or down in annual inflation-adjusted withdrawals starting at a specific year in retirement.",
        tip: "Reducing spending early usually creates the largest immediate boost to downside protection.",
    },
    allocation_step: {
        title: "Allocation Shift",
        body: "Tests a single one-time shift in your target equity share at a given year, holding the new mix constant for the rest of the horizon.",
        tip: "Higher equity can raise median ending wealth (P50) while widening market downside risk (P10).",
    },
    glidepath: {
        title: "Equity Glidepath",
        body: "Gradually transitions your portfolio's equity allocation over time rather than rebalancing in one sudden jump.",
        tip: "Useful for smoothing sequence-of-returns risk around the early years of retirement.",
    },
};