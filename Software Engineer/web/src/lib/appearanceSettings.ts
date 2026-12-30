import type { CSSProperties } from "react";
import type { WhatIfCategory } from "./types";
import type { VisualThemeId } from "./visualThemes";

export type ThemeMode = "light" | "dark";

export interface GraphColorPalette {
    spending_step: string;
    allocation_step: string;
    glidepath: string;
    baseline: string;
}

export interface GraphLayerVisibility {
    spending_step: boolean;
    allocation_step: boolean;
    glidepath: boolean;
    baseline: boolean;
    targetZone: boolean;
    belowTargetPoints: boolean;
    categoryBestFits: boolean;
    overallBestFit: boolean;
}

export interface GraphAxisWindow {
    useCustomIndependentRange: boolean;
    independentMinimumPercent: number;
    independentMaximumPercent: number;
    useCustomDependentRange: boolean;
    dependentMinimumDollars: number;
    dependentMaximumDollars: number;
}

export interface AppearanceAndGraphSettings {
    themeMode: ThemeMode;
    visualTheme?: VisualThemeId;
    cardOpacity: number;
    backgroundImageUrl: string;
    backgroundImageOpacity: number;
    graphColors: GraphColorPalette;
    graphVisibility: GraphLayerVisibility;
    graphAxisWindow: GraphAxisWindow;
}

export const COLORBLIND_SAFE_LIGHT_PALETTE: GraphColorPalette = {
    spending_step: "#0072B2",
    allocation_step: "#D55E00",
    glidepath: "#009E73",
    baseline: "#0F172A",
};

export const COLORBLIND_SAFE_DARK_PALETTE: GraphColorPalette = {
    spending_step: "#56B4E9",
    allocation_step: "#E69F00",
    glidepath: "#009E73",
    baseline: "#F8FAFC",
};

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceAndGraphSettings = {
    themeMode: "light",
    visualTheme: "oceanic",
    cardOpacity: 0.84,
    backgroundImageUrl: "",
    backgroundImageOpacity: 0.35,
    graphColors: { ...COLORBLIND_SAFE_LIGHT_PALETTE },
    graphVisibility: {
        spending_step: true,
        allocation_step: true,
        glidepath: true,
        baseline: true,
        targetZone: true,
        belowTargetPoints: true,
        categoryBestFits: true,
        overallBestFit: false,
    },
    graphAxisWindow: {
        useCustomIndependentRange: false,
        independentMinimumPercent: 0,
        independentMaximumPercent: 100,
        useCustomDependentRange: false,
        dependentMinimumDollars: 0,
        dependentMaximumDollars: 2_500_000,
    },
};

export const CATEGORY_LABELS: Record<WhatIfCategory, { fullLabel: string; shortLabel: string }> = {
    spending_step: { fullLabel: "Spending Step", shortLabel: "Spending" },
    allocation_step: { fullLabel: "Allocation Shift", shortLabel: "Allocation" },
    glidepath: { fullLabel: "Equity Glidepath", shortLabel: "Glidepath" },
};

export function buildCardSurfaceStyle(themeMode: ThemeMode, cardOpacity: number): CSSProperties {
    const clampedOpacity = Math.min(1, Math.max(0.25, cardOpacity));
    const backgroundColor =
        themeMode === "dark"
            ? `rgba(15, 23, 42, ${clampedOpacity})`
            : `rgba(255, 255, 255, ${clampedOpacity})`;

    return {
        backgroundColor,
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
    };
}

export function buildCategoryBadgeStyle(hexColor: string, isDarkMode: boolean): CSSProperties {
    return {
        backgroundColor: `${hexColor}${isDarkMode ? "2E" : "18"}`,
        color: hexColor,
        borderColor: `${hexColor}${isDarkMode ? "66" : "44"}`,
    };
}