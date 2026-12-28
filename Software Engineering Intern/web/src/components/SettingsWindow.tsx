"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
    COLORBLIND_SAFE_DARK_PALETTE,
    COLORBLIND_SAFE_LIGHT_PALETTE,
    type AppearanceAndGraphSettings,
} from "@/lib/appearanceSettings";
import { VISUAL_THEME_LIST, resolveVisualTheme } from "@/lib/visualThemes";
import { AccountSettingsTab, type AccountSettingsHandlers } from "./AccountSettingsTab";
import { AppearanceSettingsTab } from "./AppearanceSettingsTab";
import { ColorPickerControl } from "./ColorPickerControl";
import { GraphScalingTab } from "./GraphScalingTab";

export type SettingsTab = "appearance" | "colors" | "graph" | "account";

interface SettingsWindowProps {
    isOpen: boolean;
    documentTitle: string;
    documentSubtitle: string;
    settings: AppearanceAndGraphSettings;
    account?: AccountSettingsHandlers;
    showDocumentTabs?: boolean;
    defaultTab?: SettingsTab;
    onTitleChange: (nextTitle: string, nextSubtitle: string) => void;
    onSettingsChange: (nextSettings: AppearanceAndGraphSettings) => void;
    onClose: () => void;
}

export function SettingsWindow({
                                   isOpen,
                                   documentTitle,
                                   documentSubtitle,
                                   settings,
                                   account,
                                   showDocumentTabs = true,
                                   defaultTab,
                                   onTitleChange,
                                   onSettingsChange,
                                   onClose,
                               }: SettingsWindowProps) {
    const fallbackTab: SettingsTab = showDocumentTabs ? (defaultTab ?? "appearance") : "account";
    const [activeTab, setActiveTab] = useState<SettingsTab>(fallbackTab);
    const [isMobileViewport, setIsMobileViewport] = useState(false);
    const isDarkMode = settings.themeMode === "dark";
    const currentVisualTheme = resolveVisualTheme(settings.visualTheme);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 1023px)");
        const updateViewport = () => setIsMobileViewport(mediaQuery.matches);
        updateViewport();
        mediaQuery.addEventListener("change", updateViewport);
        return () => mediaQuery.removeEventListener("change", updateViewport);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        setActiveTab(fallbackTab);
    }, [isOpen, fallbackTab]);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen) return null;
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200";

    const tabs: Array<readonly [SettingsTab, string]> = showDocumentTabs
        ? [
            ["appearance", "Appearance"],
            ["colors", "Graph Colors"],
            ["graph", "Layers & Scaling"],
            ...(account ? ([["account", "Account"]] as const) : []),
        ]
        : account
            ? [["account", "Account"]]
            : [];

    const positioningClass = isMobileViewport
        ? "fixed right-4 top-[4.25rem] z-50 max-h-[calc(100dvh-5.25rem)]"
        : "absolute right-0 top-full z-50 mt-2 max-h-[78vh]";

    const dialogContent = (
        <div
            role="dialog"
            aria-label={showDocumentTabs ? "Display and Graph Settings" : "Account Settings"}
            style={{ backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
            className={`${positioningClass} flex w-[min(92vw,490px)] flex-col overflow-hidden rounded-2xl border shadow-2xl ${
                isDarkMode
                    ? "border-slate-700 bg-slate-900/95 text-slate-100 shadow-black/60"
                    : "border-slate-200/95 bg-white/95 text-slate-900 shadow-slate-900/20"
            }`}
        >
            <div className={`flex items-center justify-between gap-2 border-b px-4 py-3 ${borderClass}`}>
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold">
                        {showDocumentTabs ? "Settings & Configuration" : "Account Settings"}
                    </h2>
                    <p className={`truncate text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        {showDocumentTabs
                            ? "Changes apply live while you explore the dashboard"
                            : "Display name, username, profile picture, and password"}
                    </p>
                </div>
                <button
                    type="button"
                    data-flat="true"
                    onClick={onClose}
                    aria-label="Close settings"
                    title="Close (Esc)"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 text-lg font-bold leading-none transition ${
                        isDarkMode
                            ? "border-red-500 bg-red-500/20 text-red-300 hover:bg-red-500/35 hover:text-white"
                            : "border-red-500 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                    }`}
                >
                    ✕
                </button>
            </div>

            {tabs.length > 1 && (
                <div className={`flex flex-wrap gap-1 border-b px-4 py-2 ${borderClass}`}>
                    {tabs.map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            data-flat={activeTab === key ? undefined : "true"}
                            onClick={() => setActiveTab(key)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                activeTab === key
                                    ? isDarkMode
                                        ? "bg-slate-100 text-slate-900"
                                        : "bg-slate-900 text-white"
                                    : isDarkMode
                                        ? "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 py-4">
                {showDocumentTabs && activeTab === "appearance" && (
                    <div className="space-y-5">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold uppercase tracking-wider opacity-80">
                                    Visual Theme
                                </h3>
                                <span className={`text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                    Adapts light &amp; dark palettes
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                {VISUAL_THEME_LIST.map((themeOption) => {
                                    const isSelected = currentVisualTheme === themeOption.id;
                                    return (
                                        <button
                                            key={themeOption.id}
                                            type="button"
                                            data-flat="true"
                                            onClick={() =>
                                                onSettingsChange({ ...settings, visualTheme: themeOption.id })
                                            }
                                            aria-pressed={isSelected}
                                            className={`flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition ${
                                                isSelected
                                                    ? isDarkMode
                                                        ? "border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/50"
                                                        : "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/30"
                                                    : isDarkMode
                                                        ? "border-slate-700/80 bg-slate-800/50 hover:border-slate-600"
                                                        : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold">{themeOption.name}</span>
                                                <span className="flex items-center gap-1">
                                                    {themeOption.swatches.map((hex, index) => (
                                                        <span
                                                            key={index}
                                                            style={{ backgroundColor: hex }}
                                                            className="h-3 w-3 rounded-full border border-black/15"
                                                        />
                                                    ))}
                                                </span>
                                            </div>
                                            <span
                                                className={`line-clamp-2 text-[10px] leading-snug ${
                                                    isDarkMode ? "text-slate-400" : "text-slate-500"
                                                }`}
                                            >
                                                {themeOption.description}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className={`border-t pt-4 ${borderClass}`}>
                            <AppearanceSettingsTab
                                documentTitle={documentTitle}
                                documentSubtitle={documentSubtitle}
                                settings={settings}
                                isDarkMode={isDarkMode}
                                onTitleChange={onTitleChange}
                                onSettingsChange={onSettingsChange}
                            />
                        </div>
                    </div>
                )}

                {showDocumentTabs && activeTab === "colors" && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className={`text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                Pick colors with the 2D box, hue slider, or hex input.
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    onSettingsChange({
                                        ...settings,
                                        graphColors: isDarkMode
                                            ? { ...COLORBLIND_SAFE_DARK_PALETTE }
                                            : { ...COLORBLIND_SAFE_LIGHT_PALETTE },
                                    })
                                }
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                    isDarkMode
                                        ? "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700"
                                        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                                }`}
                            >
                                Reset Colors
                            </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <ColorPickerControl
                                label="Spending Step"
                                description="Spending adjustments"
                                hexColor={settings.graphColors.spending_step}
                                isDarkMode={isDarkMode}
                                onHexColorChange={(hex) =>
                                    onSettingsChange({
                                        ...settings,
                                        graphColors: { ...settings.graphColors, spending_step: hex },
                                    })
                                }
                            />
                            <ColorPickerControl
                                label="Allocation Shift"
                                description="One-time equity shifts"
                                hexColor={settings.graphColors.allocation_step}
                                isDarkMode={isDarkMode}
                                onHexColorChange={(hex) =>
                                    onSettingsChange({
                                        ...settings,
                                        graphColors: { ...settings.graphColors, allocation_step: hex },
                                    })
                                }
                            />
                            <ColorPickerControl
                                label="Equity Glidepath"
                                description="Gradual equity paths"
                                hexColor={settings.graphColors.glidepath}
                                isDarkMode={isDarkMode}
                                onHexColorChange={(hex) =>
                                    onSettingsChange({
                                        ...settings,
                                        graphColors: { ...settings.graphColors, glidepath: hex },
                                    })
                                }
                            />
                            <ColorPickerControl
                                label="Baseline Marker"
                                description="Baseline diamond & lines"
                                hexColor={settings.graphColors.baseline}
                                isDarkMode={isDarkMode}
                                onHexColorChange={(hex) =>
                                    onSettingsChange({
                                        ...settings,
                                        graphColors: { ...settings.graphColors, baseline: hex },
                                    })
                                }
                            />
                        </div>
                    </div>
                )}

                {showDocumentTabs && activeTab === "graph" && (
                    <GraphScalingTab
                        settings={settings}
                        isDarkMode={isDarkMode}
                        onSettingsChange={onSettingsChange}
                    />
                )}

                {activeTab === "account" && account && (
                    <AccountSettingsTab account={account} isDarkMode={isDarkMode} />
                )}
            </div>
        </div>
    );

    if (isMobileViewport && typeof document !== "undefined") {
        return createPortal(dialogContent, document.body);
    }

    return dialogContent;
}