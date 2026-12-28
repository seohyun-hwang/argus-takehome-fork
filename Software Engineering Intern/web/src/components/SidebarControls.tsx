"use client";

import type { ReactNode } from "react";
import type { HouseholdPlan } from "@/lib/types";

export function clampNumber(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}

export function hasPlanChanged(currentPlan: HouseholdPlan, referencePlan: HouseholdPlan): boolean {
    return (
        currentPlan.initial_cash !== referencePlan.initial_cash ||
        currentPlan.initial_bonds !== referencePlan.initial_bonds ||
        currentPlan.initial_equities !== referencePlan.initial_equities ||
        currentPlan.annual_spending !== referencePlan.annual_spending ||
        currentPlan.inflation_rate !== referencePlan.inflation_rate ||
        Math.abs(currentPlan.target_cash_share - referencePlan.target_cash_share) > 1e-6 ||
        Math.abs(currentPlan.target_equity_share - referencePlan.target_equity_share) > 1e-6 ||
        currentPlan.rebalance_band !== referencePlan.rebalance_band ||
        currentPlan.expense_ratio !== referencePlan.expense_ratio ||
        currentPlan.horizon_years !== referencePlan.horizon_years ||
        currentPlan.success_threshold !== referencePlan.success_threshold
    );
}

export function DropdownArrow({ isOpen }: { isOpen: boolean }) {
    return (
        <svg
            viewBox="0 0 16 16"
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                isOpen ? "rotate-90" : "rotate-0"
            }`}
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M5.5 3.5L10.5 8L5.5 12.5V3.5Z" />
        </svg>
    );
}

interface CollapsibleSidebarSectionProps {
    title: string;
    summaryText?: string;
    isOpen: boolean;
    isDarkMode: boolean;
    onToggle: () => void;
    children: ReactNode;
}

export function CollapsibleSidebarSection({
                                              title,
                                              summaryText,
                                              isOpen,
                                              isDarkMode,
                                              onToggle,
                                              children,
                                          }: CollapsibleSidebarSectionProps) {
    return (
        <section className="px-5 py-3.5">
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isOpen}
                className={`flex w-full items-center justify-between gap-2 text-left transition ${
                    isDarkMode ? "text-slate-200 hover:text-white" : "text-slate-700 hover:text-slate-950"
                }`}
            >
        <span className="flex items-center gap-2">
          <DropdownArrow isOpen={isOpen} />
          <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
        </span>
                {summaryText && (
                    <span className={`text-xs font-semibold tabular-nums ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
            {summaryText}
          </span>
                )}
            </button>
            {isOpen && <div className="mt-3.5 space-y-3.5">{children}</div>}
        </section>
    );
}

interface DollarBalanceInputProps {
    inputId: string;
    label: string;
    indicatorColorClassName: string;
    amount: number;
    sliderMaximum: number;
    stepAmount: number;
    isDarkMode: boolean;
    onAmountChange: (nextAmount: number) => void;
}

export function DollarBalanceInput({
                                       inputId,
                                       label,
                                       indicatorColorClassName,
                                       amount,
                                       sliderMaximum,
                                       stepAmount,
                                       isDarkMode,
                                       onAmountChange,
                                   }: DollarBalanceInputProps) {
    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <label
                    htmlFor={inputId}
                    className={`flex items-center gap-1.5 text-xs font-medium ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
                >
                    <span className={`h-2 w-2 rounded-full ${indicatorColorClassName}`} />
                    {label}
                </label>
                <div className="relative">
          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            $
          </span>
                    <input
                        id={inputId}
                        type="number"
                        min={0}
                        max={100_000_000}
                        step={stepAmount}
                        value={Math.round(amount)}
                        onChange={(event) => {
                            const parsed = Number(event.target.value);
                            if (Number.isFinite(parsed)) onAmountChange(Math.max(0, parsed));
                        }}
                        className={`w-28 rounded-md border py-1 pl-5 pr-2 text-right text-xs font-semibold tabular-nums transition focus:outline-none ${
                            isDarkMode
                                ? "border-slate-700 bg-slate-800/80 text-slate-100 focus:border-sky-400 focus:bg-slate-900"
                                : "border-slate-200 bg-slate-50/70 text-slate-900 focus:border-slate-900 focus:bg-white"
                        }`}
                    />
                </div>
            </div>
            <input
                type="range"
                aria-label={`${label} balance slider`}
                min={0}
                max={Math.max(sliderMaximum, amount)}
                step={stepAmount}
                value={amount}
                onChange={(event) => onAmountChange(Number(event.target.value))}
                className="fintech-slider w-full"
            />
        </div>
    );
}