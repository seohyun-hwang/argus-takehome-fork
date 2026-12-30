"use client";

import type { CSSProperties } from "react";

interface CardAccentBorderProps {
    /** Accent background classes (e.g., tone.accentBar, solid bg-* or bg-gradient-to-r) */
    accentClassName: string;
    /** Optional edge override; defaults to a 4px top accent line */
    edgeClassName?: string;
}

const BORDER_MASK_STYLE: CSSProperties = {
    WebkitMaskImage: "linear-gradient(#fff 0 0), linear-gradient(#fff 0 0)",
    WebkitMaskClip: "padding-box, border-box",
    WebkitMaskOrigin: "padding-box, border-box",
    WebkitMaskComposite: "xor",
    maskImage: "linear-gradient(#fff 0 0), linear-gradient(#fff 0 0)",
    maskClip: "padding-box, border-box",
    maskOrigin: "padding-box, border-box",
    maskComposite: "exclude",
};

export function CardAccentBorder({
                                     accentClassName,
                                     edgeClassName = "border-t-[4px]",
                                 }: CardAccentBorderProps) {
    const bgOnly = accentClassName
        .replace(/(?:^|\s)(?:[a-z0-9-]+:)*(?:h|w|rounded)(?:-\S+)?(?=\s|$)/g, " ")
        .trim();

    return (
        <div
            aria-hidden="true"
            style={BORDER_MASK_STYLE}
            className={`pointer-events-none absolute -inset-px z-10 rounded-[inherit] border-0 border-solid border-transparent bg-origin-border ${edgeClassName} ${bgOnly}`}
        />
    );
}