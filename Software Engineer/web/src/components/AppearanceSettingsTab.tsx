"use client";

import type { AppearanceAndGraphSettings } from "@/lib/appearanceSettings";

interface AppearanceSettingsTabProps {
    documentTitle: string;
    documentSubtitle: string;
    settings: AppearanceAndGraphSettings;
    isDarkMode: boolean;
    onTitleChange: (nextTitle: string, nextSubtitle: string) => void;
    onSettingsChange: (next: AppearanceAndGraphSettings) => void;
}

export function AppearanceSettingsTab({
                                          documentTitle,
                                          documentSubtitle,
                                          settings,
                                          isDarkMode,
                                          onTitleChange,
                                          onSettingsChange,
                                      }: AppearanceSettingsTabProps) {
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200";
    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";
    const inputClass = isDarkMode
        ? "border-slate-700 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-sky-400"
        : "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-slate-900";

    function handleImageUpload(file: File | undefined) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                onSettingsChange({ ...settings, backgroundImageUrl: reader.result });
            }
        };
        reader.readAsDataURL(file);
    }

    return (
        <div className="space-y-4">
            <div className={`space-y-2.5 rounded-xl border p-4 ${borderClass}`}>
                <div className="text-xs font-semibold">Document Title &amp; Description</div>
                <input
                    type="text"
                    value={documentTitle}
                    onChange={(event) => onTitleChange(event.target.value, documentSubtitle)}
                    placeholder="Document title"
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs font-semibold focus:outline-none ${inputClass}`}
                />
                <input
                    type="text"
                    value={documentSubtitle}
                    onChange={(event) => onTitleChange(documentTitle, event.target.value)}
                    placeholder="Document subtitle"
                    className={`w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${inputClass}`}
                />
            </div>

            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${borderClass}`}>
                <div>
                    <div className="text-xs font-semibold">Color Theme</div>
                    <div className={`text-[11px] ${mutedText}`}>Switch between light and dark surfaces</div>
                </div>
                <div className={`inline-flex rounded-lg border p-0.5 text-xs ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-slate-200 bg-slate-100"}`}>
                    {(["light", "dark"] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => {
                                const swapBase =
                                    (settings.themeMode === "light" && settings.graphColors.baseline.toUpperCase() === "#0F172A") ||
                                    (settings.themeMode === "dark" && settings.graphColors.baseline.toUpperCase() === "#F8FAFC");
                                onSettingsChange({
                                    ...settings,
                                    themeMode: mode,
                                    graphColors: swapBase
                                        ? { ...settings.graphColors, baseline: mode === "dark" ? "#F8FAFC" : "#0F172A" }
                                        : settings.graphColors,
                                });
                            }}
                            className={`rounded-md px-3 py-1 font-medium capitalize transition ${
                                settings.themeMode === mode
                                    ? isDarkMode
                                        ? "bg-slate-950 text-white shadow-xs"
                                        : "bg-white text-slate-900 shadow-xs"
                                    : mutedText
                            }`}
                        >
                            {mode} Mode
                        </button>
                    ))}
                </div>
            </div>

            <div className={`space-y-2 rounded-xl border p-4 ${borderClass}`}>
                <div className="flex justify-between text-xs">
                    <label htmlFor="card-opacity" className="font-semibold">Card Opacity (Frosted Glass)</label>
                    <span className="font-mono font-semibold tabular-nums">{Math.round(settings.cardOpacity * 100)}%</span>
                </div>
                <input
                    id="card-opacity"
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.01}
                    value={settings.cardOpacity}
                    onChange={(event) => onSettingsChange({ ...settings, cardOpacity: Number(event.target.value) })}
                    className="fintech-slider w-full"
                />
            </div>

            <div className={`space-y-3 rounded-xl border p-4 ${borderClass}`}>
                <div className="text-xs font-semibold">Background Image &amp; Opacity</div>
                <div className="flex flex-wrap gap-2">
                    <input
                        type="url"
                        placeholder="https://example.com/backdrop.jpg"
                        value={settings.backgroundImageUrl.startsWith("data:") ? "" : settings.backgroundImageUrl}
                        onChange={(event) => onSettingsChange({ ...settings, backgroundImageUrl: event.target.value })}
                        className={`min-w-[180px] flex-1 rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${inputClass}`}
                    />
                    <label className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold ${isDarkMode ? "border-slate-600 bg-slate-800 hover:bg-slate-700" : "border-slate-300 bg-slate-50 hover:bg-slate-100"}`}>
                        Upload Image
                        <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleImageUpload(e.target.files?.[0])} />
                    </label>
                    {settings.backgroundImageUrl && (
                        <button
                            type="button"
                            onClick={() => onSettingsChange({ ...settings, backgroundImageUrl: "" })}
                            className="rounded-lg border border-rose-400/50 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500"
                        >
                            Clear
                        </button>
                    )}
                </div>
                <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                        <label htmlFor="bg-opacity" className="font-medium">Background Opacity</label>
                        <span className="font-mono font-semibold tabular-nums">{Math.round(settings.backgroundImageOpacity * 100)}%</span>
                    </div>
                    <input
                        id="bg-opacity"
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={settings.backgroundImageOpacity}
                        onChange={(event) => onSettingsChange({ ...settings, backgroundImageOpacity: Number(event.target.value) })}
                        className="fintech-slider w-full"
                    />
                </div>
            </div>
        </div>
    );
}