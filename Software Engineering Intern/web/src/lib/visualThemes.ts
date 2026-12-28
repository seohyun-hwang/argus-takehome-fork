export type VisualThemeId = "oceanic" | "editorial" | "botanical" | "studio";

export interface VisualThemeDefinition {
    id: VisualThemeId;
    name: string;
    description: string;
    swatches: [string, string, string];
    workspaceBgLight: string;
    workspaceBgDark: string;
    rackTrayLight: string;
    rackTrayDark: string;
    rackRailLight: string;
    rackRailDark: string;
}

export const VISUAL_THEMES: Record<VisualThemeId, VisualThemeDefinition> = {
    oceanic: {
        id: "oceanic",
        name: "Oceanic Indigo",
        description: "Crisp fintech slate with sapphire graph and teal summary accents",
        swatches: ["#4f46e5", "#0d9488", "#e2e8f0"],
        workspaceBgLight: "bg-gradient-to-br from-slate-100 via-sky-50/45 to-indigo-50/35",
        workspaceBgDark: "bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/60",
        rackTrayLight: "border-slate-300/80 bg-gradient-to-b from-slate-200/80 via-slate-100/80 to-slate-200/90",
        rackTrayDark: "border-slate-700/80 bg-gradient-to-b from-slate-950/90 via-slate-900/90 to-slate-950/95",
        rackRailLight: "border-slate-300/90 bg-gradient-to-b from-slate-200/95 to-slate-300/95",
        rackRailDark: "border-slate-600/80 bg-gradient-to-b from-slate-800/95 to-slate-900/95",
    },
    editorial: {
        id: "editorial",
        name: "Editorial Paper",
        description: "Warm print-inspired stone with terracotta and sage hierarchy",
        swatches: ["#b45309", "#0f766e", "#f5f0e6"],
        workspaceBgLight: "bg-gradient-to-br from-stone-100 via-amber-50/35 to-orange-50/25",
        workspaceBgDark: "bg-gradient-to-br from-stone-950 via-neutral-900 to-stone-950",
        rackTrayLight: "border-stone-300/90 bg-gradient-to-b from-stone-200/85 via-amber-50/60 to-stone-200/95",
        rackTrayDark: "border-stone-700/80 bg-gradient-to-b from-stone-950/95 via-stone-900/90 to-stone-950",
        rackRailLight: "border-stone-400/70 bg-gradient-to-b from-stone-200 to-stone-300",
        rackRailDark: "border-stone-600/70 bg-gradient-to-b from-stone-800 to-stone-900",
    },
    botanical: {
        id: "botanical",
        name: "Nordic Forest",
        description: "Calm mist-sage canvas with deep pine and warm ochre highlights",
        swatches: ["#047857", "#d97706", "#ecfdf5"],
        workspaceBgLight: "bg-gradient-to-br from-emerald-50/45 via-slate-50 to-teal-50/40",
        workspaceBgDark: "bg-gradient-to-br from-slate-950 via-emerald-950/35 to-slate-950",
        rackTrayLight: "border-emerald-200/90 bg-gradient-to-b from-emerald-100/60 via-stone-100/70 to-emerald-100/80",
        rackTrayDark: "border-emerald-900/70 bg-gradient-to-b from-slate-950 via-emerald-950/40 to-slate-950",
        rackRailLight: "border-emerald-300/80 bg-gradient-to-b from-emerald-100/95 to-teal-200/80",
        rackRailDark: "border-emerald-800/70 bg-gradient-to-b from-emerald-950/95 to-slate-900/95",
    },
    studio: {
        id: "studio",
        name: "Cobalt Studio",
        description: "High-clarity gallery neutral with vivid violet and cyan contrast",
        swatches: ["#7c3aed", "#0284c7", "#eef2ff"],
        workspaceBgLight: "bg-gradient-to-br from-zinc-100 via-violet-50/35 to-sky-50/35",
        workspaceBgDark: "bg-gradient-to-br from-zinc-950 via-slate-950 to-violet-950/50",
        rackTrayLight: "border-zinc-300/85 bg-gradient-to-b from-zinc-200/75 via-zinc-100/80 to-zinc-200/90",
        rackTrayDark: "border-zinc-700/80 bg-gradient-to-b from-zinc-950 via-zinc-900/90 to-zinc-950",
        rackRailLight: "border-zinc-300/95 bg-gradient-to-b from-zinc-200 to-zinc-300",
        rackRailDark: "border-zinc-700/80 bg-gradient-to-b from-zinc-800 to-zinc-900",
    },
};

export const VISUAL_THEME_LIST: VisualThemeDefinition[] = Object.values(VISUAL_THEMES);

export function resolveVisualTheme(themeId?: string): VisualThemeId {
    if (themeId && themeId in VISUAL_THEMES) return themeId as VisualThemeId;
    return "oceanic";
}