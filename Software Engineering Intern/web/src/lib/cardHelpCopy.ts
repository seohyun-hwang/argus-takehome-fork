export interface CardHelpEntry {
    title: string;
    body: string;
    tip?: string;
}

export const CARD_HELP: Record<string, CardHelpEntry> = {
    aiSummary: {
        title: "AI Plan Summary",
        body: "Synthesizes your simulation output via local Ollama into two separate views: an everyday plain-English takeaway and a formal quantitative financial analysis.",
        tip: "Click Regenerate whenever you want a fresh narrative after adjusting inputs.",
    },
    tradeoffGraph: {
        title: "Trade-Off Frontier",
        body: "Plots every simulated what-if adjustment by retirement survival probability (horizontal) against ending wealth or shortfall (vertical). Points further toward the top-right keep your plan safer while preserving more wealth.",
        tip: "Click legend items below to toggle layers, or click any point to inspect its exact delta against baseline.",
    },
    survivalRate: {
        title: "Plan Survival Rate",
        body: "The percentage of simulated market histories in which your portfolio covers every inflation-adjusted withdrawal for the entire horizon without running dry.",
        tip: "Compare this number against your target safety threshold.",
    },
    medianBalance: {
        title: "Median Ending Balance (P50)",
        body: "Your middle-of-the-road ending wealth at the end of the horizon: half of simulated market paths finish above this amount and half finish below.",
    },
    p10Balance: {
        title: "10th Percentile Outcome (P10)",
        body: "A stress-test snapshot showing what remains in an unlucky market (worse than 90% of simulated scenarios). Higher P10 signals stronger downside cushioning.",
    },
    meanShortfall: {
        title: "Mean Shortfall",
        body: "The average cumulative dollar amount of planned retirement spending that goes unfunded across all simulated market paths. While survival rate shows how often your plan succeeds, mean shortfall measures how severe the funding gap is when a portfolio runs out early.",
        tip: "Lower is better—read this alongside Survival Rate and Downside (P10) to weigh both the chance and the size of a shortfall.",
    },
    topRecommendation: {
        title: "Top Ranked Adjustment",
        body: "The highest-scoring what-if option that meets your survival threshold while minimizing spending cuts and maximizing median and downside ending wealth.",
    },
    planControls: {
        title: "Baseline Plan Inputs",
        body: "Adjust starting cash, equities, bonds, annual spending, inflation, rebalancing drift band, and horizon. Every change automatically re-runs the full Monte Carlo batch.",
    },
    customBuilder: {
        title: "Custom What-If Builder",
        body: "Lets you preview any custom spending change, one-time equity shift, or multi-year glidepath outside the preset catalog using the same Monte Carlo return paths.",
        tip: "Open the builder and drag the sliders to see live single-option deltas.",
    },
    optionsTable: {
        title: "Ranked What-If Options",
        body: "Lists every simulated spending step, allocation shift, and equity glidepath sorted from strongest to weakest, showing exact survival, wealth, and shortfall deltas versus baseline.",
        tip: "Click any column header to re-sort, or click a row to open the full comparison drawer.",
    },
};