"use client";

import { memo, useState, type CSSProperties } from "react";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone } from "@/lib/cardTheme";
import {
    formatDollars,
    formatPercentage,
    updateTargetCashShare,
    updateTargetEquityShare,
} from "@/lib/formatting";
import type { HouseholdPlan } from "@/lib/types";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardClickInfoButton } from "./CardInfoPopover";
import {
    CollapsibleSidebarSection,
    DollarBalanceInput,
    DropdownArrow,
    clampNumber,
    hasPlanChanged,
} from "./SidebarControls";

interface BaselinePlanSidebarProps {
    plan: HouseholdPlan;
    defaultPlan: HouseholdPlan;
    isDarkMode: boolean;
    cardSurfaceStyle: CSSProperties;
    onPlanChange: (nextPlan: HouseholdPlan) => void;
    onResetPlan: () => void;
}

export const BaselinePlanSidebar = memo(function BaselinePlanSidebar({
                                                                         plan,
                                                                         defaultPlan,
                                                                         isDarkMode,
                                                                         cardSurfaceStyle,
                                                                         onPlanChange,
                                                                         onResetPlan,
                                                                     }: BaselinePlanSidebarProps) {
    const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
    const [openSections, setOpenSections] = useState({
        spendingAndGoal: true,
        targetAllocation: true,
        startingBalances: true,
        rebalancingAndFees: false,
    });

    const toggleSection = (key: keyof typeof openSections) =>
        setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

    const tone = getCardTone("neutral", isDarkMode);
    const totalPortfolio = plan.initial_cash + plan.initial_bonds + plan.initial_equities;
    const withdrawalRate = totalPortfolio > 0 ? plan.annual_spending / totalPortfolio : 0;
    const planIsModified = hasPlanChanged(plan, defaultPlan);

    const cashPct = Math.round(plan.target_cash_share * 100);
    const bondPct = Math.round(plan.target_bond_share * 100);
    const equityPct = Math.round(plan.target_equity_share * 100);
    const maxEquityPct = 100 - cashPct;

    const dividerClass = isDarkMode ? "divide-slate-700/70" : "divide-slate-200/70";
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200/90";
    const labelClass = isDarkMode ? "text-slate-300" : "text-slate-700";

    return (
        <aside
            style={cardSurfaceStyle}
            className={`relative w-full max-w-full overflow-visible rounded-2xl border lg:sticky lg:top-6 ${tone.container}`}
        >
            <CardAccentBorder accentClassName={tone.accentBar} />

            <div
                className={`flex items-start justify-between gap-2 px-5 py-4 ${
                    isSidebarExpanded ? `border-b ${borderClass}` : ""
                }`}
            >
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            data-flat="true"
                            onClick={() => setIsSidebarExpanded((prev) => !prev)}
                            aria-expanded={isSidebarExpanded}
                            className="flex min-w-0 items-center gap-2 text-left"
                        >
                            <DropdownArrow isOpen={isSidebarExpanded} />
                            <h2 className={`truncate text-sm font-semibold ${tone.title}`}>Baseline Plan</h2>
                        </button>

                        <CardClickInfoButton
                            align="left"
                            help={CARD_HELP.planControls}
                            isDarkMode={isDarkMode}
                        />
                    </div>
                    <p className={`mt-0.5 truncate pl-5 text-xs ${tone.muted}`}>
                        {isSidebarExpanded
                            ? "Live assumptions · click arrows to collapse"
                            : `${formatDollars(totalPortfolio)} · ${formatDollars(plan.annual_spending)}/yr`}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onResetPlan}
                    disabled={!planIsModified}
                    title={
                        planIsModified
                            ? "Restore default baseline assumptions"
                            : "Already at default values"
                    }
                    className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        isDarkMode
                            ? "border-slate-600 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    Reset
                </button>
            </div>

            {isSidebarExpanded && (
                <div className={`divide-y ${dividerClass}`}>
                    <CollapsibleSidebarSection
                        title="Spending & Horizon"
                        summaryText={`${formatDollars(plan.annual_spending)}/yr`}
                        isOpen={openSections.spendingAndGoal}
                        isDarkMode={isDarkMode}
                        onToggle={() => toggleSection("spendingAndGoal")}
                    >
                        <div className="space-y-1.5">
                            <div className="flex items-baseline justify-between gap-2">
                                <label htmlFor="annual-spending" className={`text-xs font-medium ${labelClass}`}>
                                    Annual Spending (Year 0)
                                </label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                        $
                                    </span>
                                    <input
                                        id="annual-spending"
                                        type="number"
                                        min={1_000}
                                        max={5_000_000}
                                        step={1_000}
                                        value={Math.round(plan.annual_spending)}
                                        onChange={(event) => {
                                            const val = Number(event.target.value);
                                            if (Number.isFinite(val) && val > 0) {
                                                onPlanChange({ ...plan, annual_spending: val });
                                            }
                                        }}
                                        className={`w-24 rounded-md border py-1 pl-5 pr-2 text-right text-xs font-semibold tabular-nums focus:outline-none ${
                                            isDarkMode
                                                ? "border-slate-700 bg-slate-800/80 text-slate-100 focus:border-sky-400"
                                                : "border-slate-200 bg-slate-50/70 text-slate-900 focus:border-slate-900 focus:bg-white"
                                        }`}
                                    />
                                </div>
                            </div>
                            <div className={`text-[11px] tabular-nums ${tone.muted}`}>
                                Starting withdrawal rate: {formatPercentage(withdrawalRate, 2)} of portfolio
                            </div>
                            <input
                                type="range"
                                aria-label="Annual spending slider"
                                min={20_000}
                                max={Math.max(180_000, plan.annual_spending)}
                                step={1_000}
                                value={plan.annual_spending}
                                onChange={(event) =>
                                    onPlanChange({ ...plan, annual_spending: Number(event.target.value) })
                                }
                                className="fintech-slider w-full"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <label htmlFor="success-threshold" className={`font-medium ${labelClass}`}>
                                    Success Target
                                </label>
                                <span className="font-semibold text-emerald-500 tabular-nums">
                                    {formatPercentage(plan.success_threshold, 0)}
                                </span>
                            </div>
                            <input
                                id="success-threshold"
                                type="range"
                                min={0.5}
                                max={0.99}
                                step={0.01}
                                value={plan.success_threshold}
                                onChange={(event) =>
                                    onPlanChange({
                                        ...plan,
                                        success_threshold: Number(Number(event.target.value).toFixed(2)),
                                    })
                                }
                                className="fintech-slider w-full"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <label htmlFor="horizon-years" className={`font-medium ${labelClass}`}>
                                        Horizon
                                    </label>
                                    <span className={`font-semibold tabular-nums ${tone.title}`}>
                                        {plan.horizon_years} yrs
                                    </span>
                                </div>
                                <input
                                    id="horizon-years"
                                    type="range"
                                    min={4}
                                    max={45}
                                    step={1}
                                    value={plan.horizon_years}
                                    onChange={(event) =>
                                        onPlanChange({ ...plan, horizon_years: Number(event.target.value) })
                                    }
                                    className="fintech-slider w-full"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <label htmlFor="inflation-rate" className={`font-medium ${labelClass}`}>
                                        Inflation
                                    </label>
                                    <span className={`font-semibold tabular-nums ${tone.title}`}>
                                        {formatPercentage(plan.inflation_rate, 1)}
                                    </span>
                                </div>
                                <input
                                    id="inflation-rate"
                                    type="range"
                                    min={0}
                                    max={0.08}
                                    step={0.0025}
                                    value={plan.inflation_rate}
                                    onChange={(event) =>
                                        onPlanChange({
                                            ...plan,
                                            inflation_rate: Number(Number(event.target.value).toFixed(4)),
                                        })
                                    }
                                    className="fintech-slider w-full"
                                />
                            </div>
                        </div>
                    </CollapsibleSidebarSection>

                    <CollapsibleSidebarSection
                        title="Target Allocation"
                        summaryText={`${cashPct}/${equityPct}/${bondPct}`}
                        isOpen={openSections.targetAllocation}
                        isDarkMode={isDarkMode}
                        onToggle={() => toggleSection("targetAllocation")}
                    >
                        <div
                            className={`flex h-3 w-full overflow-hidden rounded-full ring-1 ${
                                isDarkMode ? "bg-slate-800 ring-slate-700" : "bg-slate-100 ring-slate-200/80"
                            }`}
                        >
                            <div
                                style={{ width: `${plan.target_cash_share * 100}%` }}
                                className="bg-amber-400 transition-all duration-200"
                            />
                            <div
                                style={{ width: `${plan.target_equity_share * 100}%` }}
                                className="bg-blue-600 transition-all duration-200"
                            />
                            <div
                                style={{ width: `${plan.target_bond_share * 100}%` }}
                                className="bg-teal-500 transition-all duration-200"
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
                            <div
                                className={`rounded-md px-1.5 py-1.5 ${
                                    isDarkMode ? "bg-amber-500/15 text-amber-200" : "bg-amber-50 text-amber-900"
                                }`}
                            >
                                <div className="text-[10px] opacity-80">Cash</div>
                                <div className="font-semibold">{cashPct}%</div>
                            </div>
                            <div
                                className={`rounded-md px-1.5 py-1.5 ${
                                    isDarkMode ? "bg-blue-500/15 text-blue-200" : "bg-blue-50 text-blue-900"
                                }`}
                            >
                                <div className="text-[10px] opacity-80">Equities</div>
                                <div className="font-semibold">{equityPct}%</div>
                            </div>
                            <div
                                className={`rounded-md px-1.5 py-1.5 ${
                                    isDarkMode ? "bg-teal-500/15 text-teal-200" : "bg-teal-50 text-teal-900"
                                }`}
                            >
                                <div className="text-[10px] opacity-80">Remainder (bonds)</div>
                                <div className="font-semibold">{bondPct}%</div>
                            </div>
                        </div>

                        <div className="space-y-3 pt-1">
                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                    <label htmlFor="target-cash" className={`font-medium ${labelClass}`}>
                                        Target Cash Floor
                                    </label>
                                    <span className="font-semibold text-amber-500 tabular-nums">{cashPct}%</span>
                                </div>
                                <input
                                    id="target-cash"
                                    type="range"
                                    min={0}
                                    max={50}
                                    step={1}
                                    value={cashPct}
                                    onChange={(event) =>
                                        onPlanChange(updateTargetCashShare(plan, Number(event.target.value) / 100))
                                    }
                                    className="fintech-slider w-full"
                                />
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                    <label htmlFor="target-equity" className={`font-medium ${labelClass}`}>
                                        Target Equities
                                    </label>
                                    <span className="font-semibold text-blue-500 tabular-nums">{equityPct}%</span>
                                </div>
                                <input
                                    id="target-equity"
                                    type="range"
                                    min={0}
                                    max={maxEquityPct}
                                    step={1}
                                    value={equityPct}
                                    onChange={(event) =>
                                        onPlanChange(updateTargetEquityShare(plan, Number(event.target.value) / 100))
                                    }
                                    className="fintech-slider w-full"
                                />
                            </div>

                            <div
                                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs tabular-nums ${
                                    isDarkMode
                                        ? "border-slate-700/80 bg-slate-800/60 text-slate-300"
                                        : "border-slate-200/80 bg-slate-50/80 text-slate-600"
                                }`}
                            >
                                <span>Remainder (bonds)</span>
                                <span className="font-semibold text-teal-500">{bondPct}%</span>
                            </div>
                        </div>
                    </CollapsibleSidebarSection>

                    <CollapsibleSidebarSection
                        title="Starting Balances"
                        summaryText={formatDollars(totalPortfolio)}
                        isOpen={openSections.startingBalances}
                        isDarkMode={isDarkMode}
                        onToggle={() => toggleSection("startingBalances")}
                    >
                        <DollarBalanceInput
                            inputId="initial-cash"
                            label="Cash"
                            indicatorColorClassName="bg-amber-400"
                            amount={plan.initial_cash}
                            sliderMaximum={500_000}
                            stepAmount={10_000}
                            isDarkMode={isDarkMode}
                            onAmountChange={(val) => onPlanChange({ ...plan, initial_cash: val })}
                        />
                        <DollarBalanceInput
                            inputId="initial-equities"
                            label="Equities"
                            indicatorColorClassName="bg-blue-600"
                            amount={plan.initial_equities}
                            sliderMaximum={2_000_000}
                            stepAmount={20_000}
                            isDarkMode={isDarkMode}
                            onAmountChange={(val) => onPlanChange({ ...plan, initial_equities: val })}
                        />
                        <DollarBalanceInput
                            inputId="initial-bonds"
                            label="Remainder (bonds)"
                            indicatorColorClassName="bg-teal-500"
                            amount={plan.initial_bonds}
                            sliderMaximum={1_500_000}
                            stepAmount={20_000}
                            isDarkMode={isDarkMode}
                            onAmountChange={(val) => onPlanChange({ ...plan, initial_bonds: val })}
                        />
                    </CollapsibleSidebarSection>

                    <CollapsibleSidebarSection
                        title="Rebalancing & Fees"
                        summaryText={`±${formatPercentage(plan.rebalance_band, 1)}`}
                        isOpen={openSections.rebalancingAndFees}
                        isDarkMode={isDarkMode}
                        onToggle={() => toggleSection("rebalancingAndFees")}
                    >
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                                <label htmlFor="rebalance-band" className={tone.muted}>
                                    Rebalance Drift Band
                                </label>
                                <span className={`font-semibold tabular-nums ${tone.title}`}>
                                    ±{formatPercentage(plan.rebalance_band, 1)}
                                </span>
                            </div>
                            <input
                                id="rebalance-band"
                                type="range"
                                min={0}
                                max={0.15}
                                step={0.005}
                                value={plan.rebalance_band}
                                onChange={(e) =>
                                    onPlanChange({
                                        ...plan,
                                        rebalance_band: clampNumber(Number(Number(e.target.value).toFixed(4)), 0, 1),
                                    })
                                }
                                className="fintech-slider w-full"
                            />
                        </div>
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                                <label htmlFor="expense-ratio" className={tone.muted}>
                                    Fund Expense Ratio
                                </label>
                                <span className={`font-semibold tabular-nums ${tone.title}`}>
                                    {formatPercentage(plan.expense_ratio, 2)}
                                </span>
                            </div>
                            <input
                                id="expense-ratio"
                                type="range"
                                min={0}
                                max={0.015}
                                step={0.0005}
                                value={plan.expense_ratio}
                                onChange={(e) =>
                                    onPlanChange({
                                        ...plan,
                                        expense_ratio: clampNumber(Number(Number(e.target.value).toFixed(5)), 0, 0.05),
                                    })
                                }
                                className="fintech-slider w-full"
                            />
                        </div>
                    </CollapsibleSidebarSection>
                </div>
            )}
        </aside>
    );
});