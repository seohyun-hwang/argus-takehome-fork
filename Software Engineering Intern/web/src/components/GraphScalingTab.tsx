"use client";

import type {
    AppearanceAndGraphSettings,
    GraphAxisWindow,
    GraphLayerVisibility,
} from "@/lib/appearanceSettings";

interface GraphScalingTabProps {
    settings: AppearanceAndGraphSettings;
    isDarkMode: boolean;
    onSettingsChange: (next: AppearanceAndGraphSettings) => void;
}

export function GraphScalingTab({
                                    settings,
                                    isDarkMode,
                                    onSettingsChange,
                                }: GraphScalingTabProps) {
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200";
    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";
    const inputClass = isDarkMode
        ? "border-slate-700 bg-slate-800 text-slate-100"
        : "border-slate-300 bg-white text-slate-900";

    const updateVisibility = (key: keyof GraphLayerVisibility, value: boolean) =>
        onSettingsChange({ ...settings, graphVisibility: { ...settings.graphVisibility, [key]: value } });

    const updateAxisWindow = (partial: Partial<GraphAxisWindow>) =>
        onSettingsChange({ ...settings, graphAxisWindow: { ...settings.graphAxisWindow, ...partial } });

    return (
        <div className="space-y-4">
            <div className={`space-y-2.5 rounded-xl border p-4 ${borderClass}`}>
                <div className="text-xs font-semibold">Visible Graph Elements</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                        [
                            ["spending_step", "Spending Step points"],
                            ["allocation_step", "Allocation Shift points"],
                            ["glidepath", "Equity Glidepath points"],
                            ["belowTargetPoints", "Below-target (faded) points"],
                            ["baseline", "Baseline diamond & crosshairs"],
                            ["targetZone", "Target survival line & zone"],
                            ["categoryBestFits", "Best-fit lines (per category)"],
                            ["overallBestFit", "Overall best-fit line"],
                        ] as const
                    ).map(([key, label]) => (
                        <label
                            key={key}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                                isDarkMode ? "border-slate-700/80 bg-slate-800/50" : "border-slate-200 bg-slate-50/70"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={settings.graphVisibility[key]}
                                onChange={(event) => updateVisibility(key, event.target.checked)}
                                className="h-3.5 w-3.5 rounded accent-sky-600"
                            />
                            <span>{label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div className={`space-y-3 rounded-xl border p-4 ${borderClass}`}>
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold">Independent Axis Window (Survival %)</div>
                        <div className={`text-[11px] ${mutedText}`}>Set horizontal min &amp; max range</div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                            type="checkbox"
                            checked={settings.graphAxisWindow.useCustomIndependentRange}
                            onChange={(e) => updateAxisWindow({ useCustomIndependentRange: e.target.checked })}
                            className="h-3.5 w-3.5 rounded accent-sky-600"
                        />
                        Custom Window
                    </label>
                </div>

                {settings.graphAxisWindow.useCustomIndependentRange && (
                    <div className="grid grid-cols-2 gap-4 pt-1">
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs tabular-nums">
                                <span className={mutedText}>Min</span>
                                <span className="font-semibold">{settings.graphAxisWindow.independentMinimumPercent}%</span>
                            </div>
                            <input
                                type="range"
                                min={0}
                                max={95}
                                step={1}
                                value={settings.graphAxisWindow.independentMinimumPercent}
                                onChange={(e) => {
                                    const minVal = Number(e.target.value);
                                    updateAxisWindow({
                                        independentMinimumPercent: minVal,
                                        independentMaximumPercent: Math.max(minVal + 5, settings.graphAxisWindow.independentMaximumPercent),
                                    });
                                }}
                                className="fintech-slider w-full"
                            />
                        </div>
                        <div className="space-y-1">
                            <div className="flex justify-between text-xs tabular-nums">
                                <span className={mutedText}>Max</span>
                                <span className="font-semibold">{settings.graphAxisWindow.independentMaximumPercent}%</span>
                            </div>
                            <input
                                type="range"
                                min={5}
                                max={100}
                                step={1}
                                value={settings.graphAxisWindow.independentMaximumPercent}
                                onChange={(e) => {
                                    const maxVal = Number(e.target.value);
                                    updateAxisWindow({
                                        independentMaximumPercent: maxVal,
                                        independentMinimumPercent: Math.min(settings.graphAxisWindow.independentMinimumPercent, maxVal - 5),
                                    });
                                }}
                                className="fintech-slider w-full"
                            />
                        </div>
                    </div>
                )}
            </div>

            <div className={`space-y-3 rounded-xl border p-4 ${borderClass}`}>
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <div className="text-xs font-semibold">Dependent Axis Window (Dollars)</div>
                        <div className={`text-[11px] ${mutedText}`}>Set vertical min &amp; max dollar range</div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                            type="checkbox"
                            checked={settings.graphAxisWindow.useCustomDependentRange}
                            onChange={(e) => updateAxisWindow({ useCustomDependentRange: e.target.checked })}
                            className="h-3.5 w-3.5 rounded accent-sky-600"
                        />
                        Custom Window
                    </label>
                </div>

                {settings.graphAxisWindow.useCustomDependentRange && (
                    <div className="grid grid-cols-2 gap-4 pt-1">
                        <div className="space-y-1">
                            <label htmlFor="dep-min" className={`block text-xs ${mutedText}`}>Minimum Dollars</label>
                            <input
                                id="dep-min"
                                type="number"
                                min={0}
                                step={50_000}
                                value={settings.graphAxisWindow.dependentMinimumDollars}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val >= 0) {
                                        updateAxisWindow({
                                            dependentMinimumDollars: val,
                                            dependentMaximumDollars: Math.max(val + 50_000, settings.graphAxisWindow.dependentMaximumDollars),
                                        });
                                    }
                                }}
                                className={`w-full rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums ${inputClass}`}
                            />
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="dep-max" className={`block text-xs ${mutedText}`}>Maximum Dollars</label>
                            <input
                                id="dep-max"
                                type="number"
                                min={50_000}
                                step={50_000}
                                value={settings.graphAxisWindow.dependentMaximumDollars}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val > 0) {
                                        updateAxisWindow({
                                            dependentMaximumDollars: Math.max(settings.graphAxisWindow.dependentMinimumDollars + 50_000, val),
                                        });
                                    }
                                }}
                                className={`w-full rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums ${inputClass}`}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}