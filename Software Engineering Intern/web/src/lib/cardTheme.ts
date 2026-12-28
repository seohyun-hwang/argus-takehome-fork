import { resolveVisualTheme, type VisualThemeId } from "./visualThemes";

export type CardTone =
    | "heroGraph"
    | "aiSummary"
    | "survival"
    | "median"
    | "downside"
    | "shortfall"
    | "recommendation"
    | "neutral";

interface ToneClasses {
    container: string;
    accentBar: string;
    title: string;
    muted: string;
    badge: string;
}

const LIGHT_TONES: Record<CardTone, ToneClasses> = {
    heroGraph: {
        container:
            "border-indigo-300/90 bg-gradient-to-b from-indigo-50/55 via-white to-white shadow-xl shadow-indigo-950/10 ring-1 ring-indigo-500/15",
        accentBar: "bg-gradient-to-r from-indigo-600 via-blue-500 to-cyan-500 h-1.5",
        title: "text-indigo-950",
        muted: "text-slate-600",
        badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
    },
    aiSummary: {
        container:
            "border-teal-300/80 bg-gradient-to-br from-teal-50/70 via-white to-sky-50/50 shadow-lg shadow-teal-950/10 ring-1 ring-teal-500/10",
        accentBar: "bg-gradient-to-r from-teal-500 via-emerald-500 to-sky-500 h-1",
        title: "text-teal-950",
        muted: "text-slate-600",
        badge: "bg-teal-100 text-teal-800 border-teal-200",
    },
    survival: {
        container: "border-emerald-200/90 bg-gradient-to-b from-[#f4fcf8] via-white to-emerald-50/40",
        accentBar: "bg-emerald-500 h-1",
        title: "text-emerald-950",
        muted: "text-emerald-800/75",
        badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    },
    median: {
        container: "border-sky-200/90 bg-gradient-to-b from-[#f3f9ff] via-white to-sky-50/40",
        accentBar: "bg-sky-500 h-1",
        title: "text-sky-950",
        muted: "text-sky-800/75",
        badge: "bg-sky-100 text-sky-800 border-sky-200",
    },
    downside: {
        container: "border-amber-200/90 bg-gradient-to-b from-[#fffbf2] via-white to-amber-50/40",
        accentBar: "bg-amber-500 h-1",
        title: "text-amber-950",
        muted: "text-amber-900/75",
        badge: "bg-amber-100 text-amber-900 border-amber-200",
    },
    shortfall: {
        container: "border-rose-200/85 bg-gradient-to-b from-[#fff6f7] via-white to-rose-50/35",
        accentBar: "bg-rose-400 h-1",
        title: "text-rose-950",
        muted: "text-rose-900/75",
        badge: "bg-rose-100 text-rose-800 border-rose-200",
    },
    recommendation: {
        container: "border-violet-200/90 bg-gradient-to-b from-[#f8f5ff] via-white to-violet-50/40",
        accentBar: "bg-violet-500 h-1",
        title: "text-violet-950",
        muted: "text-violet-900/75",
        badge: "bg-violet-100 text-violet-800 border-violet-200",
    },
    neutral: {
        container: "border-slate-200/90 bg-white/90 shadow-sm",
        accentBar: "bg-slate-300 h-0.5",
        title: "text-slate-900",
        muted: "text-slate-500",
        badge: "bg-slate-100 text-slate-700 border-slate-200",
    },
};

const DARK_TONES: Record<CardTone, ToneClasses> = {
    heroGraph: {
        container:
            "border-indigo-400/50 bg-gradient-to-b from-indigo-950/75 via-slate-900/95 to-slate-900/95 shadow-2xl shadow-indigo-950/60 ring-1 ring-indigo-400/25",
        accentBar: "bg-gradient-to-r from-indigo-400 via-sky-400 to-cyan-300 h-1.5",
        title: "text-indigo-50",
        muted: "text-slate-300",
        badge: "bg-indigo-500/20 text-indigo-200 border-indigo-400/40",
    },
    aiSummary: {
        container:
            "border-teal-400/45 bg-gradient-to-br from-teal-950/60 via-slate-900/95 to-sky-950/45 shadow-xl shadow-slate-950/60 ring-1 ring-teal-400/20",
        accentBar: "bg-gradient-to-r from-teal-400 via-emerald-400 to-sky-400 h-1",
        title: "text-teal-50",
        muted: "text-slate-300",
        badge: "bg-teal-500/20 text-teal-200 border-teal-400/40",
    },
    survival: {
        container: "border-emerald-500/35 bg-gradient-to-b from-emerald-950/65 via-slate-900/95 to-slate-900",
        accentBar: "bg-emerald-400 h-1",
        title: "text-emerald-100",
        muted: "text-emerald-200/75",
        badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/35",
    },
    median: {
        container: "border-sky-500/35 bg-gradient-to-b from-sky-950/65 via-slate-900/95 to-slate-900",
        accentBar: "bg-sky-400 h-1",
        title: "text-sky-100",
        muted: "text-sky-200/75",
        badge: "bg-sky-500/20 text-sky-200 border-sky-400/35",
    },
    downside: {
        container: "border-amber-500/35 bg-gradient-to-b from-amber-950/55 via-slate-900/95 to-slate-900",
        accentBar: "bg-amber-400 h-1",
        title: "text-amber-100",
        muted: "text-amber-200/75",
        badge: "bg-amber-500/20 text-amber-200 border-amber-400/35",
    },
    shortfall: {
        container: "border-rose-500/35 bg-gradient-to-b from-rose-950/55 via-slate-900/95 to-slate-900",
        accentBar: "bg-rose-400 h-1",
        title: "text-rose-100",
        muted: "text-rose-200/75",
        badge: "bg-rose-500/20 text-rose-200 border-rose-400/35",
    },
    recommendation: {
        container: "border-violet-500/35 bg-gradient-to-b from-violet-950/65 via-slate-900/95 to-slate-900",
        accentBar: "bg-violet-400 h-1",
        title: "text-violet-100",
        muted: "text-violet-200/75",
        badge: "bg-violet-500/20 text-violet-200 border-violet-400/35",
    },
    neutral: {
        container: "border-slate-700/80 bg-slate-900/85 shadow-sm",
        accentBar: "bg-slate-600 h-0.5",
        title: "text-slate-100",
        muted: "text-slate-400",
        badge: "bg-slate-800 text-slate-300 border-slate-700",
    },
};

const THEME_OVERRIDES: Record<
    VisualThemeId,
    Partial<Record<"light" | "dark", Partial<Record<"heroGraph" | "aiSummary", ToneClasses>>>>
> = {
    oceanic: {},
    editorial: {
        light: {
            heroGraph: {
                container:
                    "border-amber-300/90 bg-gradient-to-b from-amber-50/55 via-[#fffdf9] to-white shadow-xl shadow-stone-900/10 ring-1 ring-amber-600/15",
                accentBar: "bg-gradient-to-r from-amber-700 via-orange-600 to-rose-600 h-1.5",
                title: "text-stone-900",
                muted: "text-stone-600",
                badge: "bg-amber-100 text-amber-900 border-amber-300",
            },
            aiSummary: {
                container:
                    "border-stone-300/90 bg-gradient-to-br from-[#faf6ee] via-white to-teal-50/40 shadow-lg shadow-stone-900/10 ring-1 ring-stone-500/10",
                accentBar: "bg-gradient-to-r from-teal-700 via-emerald-600 to-amber-600 h-1",
                title: "text-stone-900",
                muted: "text-stone-600",
                badge: "bg-stone-100 text-stone-800 border-stone-300",
            },
        },
        dark: {
            heroGraph: {
                container:
                    "border-amber-500/45 bg-gradient-to-b from-amber-950/50 via-stone-900/95 to-stone-900 shadow-2xl shadow-black/60 ring-1 ring-amber-400/20",
                accentBar: "bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 h-1.5",
                title: "text-amber-50",
                muted: "text-stone-300",
                badge: "bg-amber-500/20 text-amber-200 border-amber-400/40",
            },
            aiSummary: {
                container:
                    "border-stone-600/60 bg-gradient-to-br from-stone-900 via-stone-900/95 to-teal-950/40 shadow-xl shadow-black/50",
                accentBar: "bg-gradient-to-r from-teal-400 via-amber-400 to-stone-400 h-1",
                title: "text-stone-100",
                muted: "text-stone-300",
                badge: "bg-stone-800 text-amber-200 border-stone-600",
            },
        },
    },
    botanical: {
        light: {
            heroGraph: {
                container:
                    "border-emerald-300/90 bg-gradient-to-b from-emerald-50/60 via-white to-white shadow-xl shadow-emerald-950/10 ring-1 ring-emerald-600/15",
                accentBar: "bg-gradient-to-r from-emerald-700 via-teal-600 to-lime-600 h-1.5",
                title: "text-emerald-950",
                muted: "text-slate-600",
                badge: "bg-emerald-100 text-emerald-900 border-emerald-200",
            },
            aiSummary: {
                container:
                    "border-amber-300/80 bg-gradient-to-br from-amber-50/55 via-white to-emerald-50/45 shadow-lg shadow-emerald-950/10",
                accentBar: "bg-gradient-to-r from-amber-500 via-emerald-500 to-teal-500 h-1",
                title: "text-emerald-950",
                muted: "text-slate-600",
                badge: "bg-amber-100 text-amber-900 border-amber-200",
            },
        },
        dark: {
            heroGraph: {
                container:
                    "border-emerald-400/45 bg-gradient-to-b from-emerald-950/70 via-slate-900/95 to-slate-900 shadow-2xl shadow-black/60 ring-1 ring-emerald-400/20",
                accentBar: "bg-gradient-to-r from-emerald-400 via-teal-400 to-lime-300 h-1.5",
                title: "text-emerald-50",
                muted: "text-slate-300",
                badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
            },
            aiSummary: {
                container:
                    "border-amber-400/35 bg-gradient-to-br from-amber-950/35 via-slate-900/95 to-emerald-950/40 shadow-xl shadow-black/50",
                accentBar: "bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-400 h-1",
                title: "text-amber-50",
                muted: "text-slate-300",
                badge: "bg-amber-500/20 text-amber-200 border-amber-400/35",
            },
        },
    },
    studio: {
        light: {
            heroGraph: {
                container:
                    "border-violet-300/90 bg-gradient-to-b from-violet-50/60 via-white to-white shadow-xl shadow-violet-950/10 ring-1 ring-violet-500/15",
                accentBar: "bg-gradient-to-r from-violet-600 via-fuchsia-500 to-sky-500 h-1.5",
                title: "text-violet-950",
                muted: "text-zinc-600",
                badge: "bg-violet-100 text-violet-900 border-violet-200",
            },
            aiSummary: {
                container:
                    "border-sky-300/80 bg-gradient-to-br from-sky-50/60 via-white to-violet-50/45 shadow-lg shadow-violet-950/10",
                accentBar: "bg-gradient-to-r from-sky-500 via-cyan-500 to-violet-500 h-1",
                title: "text-zinc-900",
                muted: "text-zinc-600",
                badge: "bg-sky-100 text-sky-900 border-sky-200",
            },
        },
        dark: {
            heroGraph: {
                container:
                    "border-violet-400/50 bg-gradient-to-b from-violet-950/70 via-zinc-900/95 to-zinc-900 shadow-2xl shadow-violet-950/60 ring-1 ring-violet-400/25",
                accentBar: "bg-gradient-to-r from-violet-400 via-fuchsia-400 to-sky-400 h-1.5",
                title: "text-violet-50",
                muted: "text-zinc-300",
                badge: "bg-violet-500/20 text-violet-200 border-violet-400/40",
            },
            aiSummary: {
                container:
                    "border-sky-400/40 bg-gradient-to-br from-sky-950/50 via-zinc-900/95 to-violet-950/40 shadow-xl shadow-black/60",
                accentBar: "bg-gradient-to-r from-sky-400 via-cyan-300 to-violet-400 h-1",
                title: "text-sky-50",
                muted: "text-zinc-300",
                badge: "bg-sky-500/20 text-sky-200 border-sky-400/40",
            },
        },
    },
};

export function getCardTone(
    tone: CardTone,
    isDarkMode: boolean,
    visualTheme?: string,
): ToneClasses {
    const resolved = resolveVisualTheme(visualTheme);
    const mode = isDarkMode ? "dark" : "light";
    const base = isDarkMode ? DARK_TONES[tone] : LIGHT_TONES[tone];
    if (tone === "heroGraph" || tone === "aiSummary") {
        return THEME_OVERRIDES[resolved]?.[mode]?.[tone] ?? base;
    }
    return base;
}