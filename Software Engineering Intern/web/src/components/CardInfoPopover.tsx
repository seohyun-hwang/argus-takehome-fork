"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { CardHelpEntry } from "@/lib/cardHelpCopy";

interface FloatingCoords {
    top: number;
    left: number;
    width: number;
    placeAbove: boolean;
}

function computeAnchoredPosition(
    rect: DOMRect,
    preferredWidth: number,
    align: "left" | "center" | "right",
    estimatedHeight = 150,
): FloatingCoords {
    const margin = 12;
    const width = Math.min(preferredWidth, Math.max(180, window.innerWidth - margin * 2));
    const placeAbove =
        window.innerHeight - rect.bottom < estimatedHeight + margin &&
        rect.top > estimatedHeight + margin;

    const rawLeft =
        align === "left"
            ? rect.left
            : align === "right"
                ? rect.right - width
                : rect.left + rect.width / 2 - width / 2;

    const left = Math.max(margin, Math.min(window.innerWidth - width - margin, rawLeft));
    const top = placeAbove ? rect.top - 10 : rect.bottom + 10;

    return { top, left, width, placeAbove };
}

interface CardClickInfoButtonProps {
    help: CardHelpEntry;
    isDarkMode: boolean;
    align?: "left" | "right";
}

export function CardClickInfoButton({
                                        help,
                                        isDarkMode,
                                        align = "right",
                                    }: CardClickInfoButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [coords, setCoords] = useState<FloatingCoords | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const popoverId = useId();

    const updatePosition = useCallback(() => {
        if (!buttonRef.current) return;
        setCoords(computeAnchoredPosition(buttonRef.current.getBoundingClientRect(), 288, align));
    }, [align]);

    useEffect(() => {
        if (!isOpen) return;
        updatePosition();

        function handleOutside(event: MouseEvent) {
            const target = event.target as Node;
            if (buttonRef.current?.contains(target) || popoverRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
        }
        function handleKey(event: KeyboardEvent) {
            if (event.key === "Escape") setIsOpen(false);
        }

        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleKey);
        window.addEventListener("scroll", updatePosition, true);
        window.addEventListener("resize", updatePosition);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleKey);
            window.removeEventListener("scroll", updatePosition, true);
            window.removeEventListener("resize", updatePosition);
        };
    }, [isOpen, updatePosition]);

    const cardSurface = isDarkMode
        ? "border-slate-700 bg-slate-900/95 text-slate-100 shadow-black/60"
        : "border-slate-200 bg-white/95 text-slate-900 shadow-slate-900/20";

    return (
        <div className="relative inline-flex items-center">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-expanded={isOpen}
                aria-controls={popoverId}
                aria-label={`About ${help.title}`}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-bold italic ${
                    isDarkMode
                        ? "border-slate-600 bg-slate-800 text-sky-300 hover:bg-slate-700"
                        : "border-slate-300 bg-slate-50 text-indigo-700 hover:bg-indigo-50"
                }`}
            >
                i
            </button>

            {isOpen &&
                coords &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={popoverRef}
                        id={popoverId}
                        role="dialog"
                        aria-label={help.title}
                        style={{
                            top: coords.top,
                            left: coords.left,
                            width: coords.width,
                            transform: coords.placeAbove ? "translateY(-100%)" : undefined,
                            backdropFilter: "blur(12px)",
                            WebkitBackdropFilter: "blur(12px)",
                        }}
                        className={`fixed z-[9999] rounded-xl border p-3.5 text-left text-xs shadow-2xl ${cardSurface}`}
                    >
                        <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="font-semibold tracking-tight">{help.title}</span>
                            <button
                                type="button"
                                data-flat="true"
                                onClick={() => setIsOpen(false)}
                                className="rounded px-1 text-[11px] opacity-70 hover:opacity-100"
                                aria-label="Close explanation"
                            >
                                ✕
                            </button>
                        </div>
                        <p className={`leading-relaxed ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                            {help.body}
                        </p>
                        {help.tip && (
                            <p
                                className={`mt-2 border-t pt-1.5 text-[11px] ${
                                    isDarkMode ? "border-slate-800 text-sky-300" : "border-slate-100 text-indigo-700"
                                }`}
                            >
                                Tip: {help.tip}
                            </p>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

interface CardHoverInfoProps {
    help: CardHelpEntry;
    bodyPrefix?: ReactNode;
    isDarkMode: boolean;
    children: ReactNode;
    className?: string;
    focusableWrapper?: boolean;
}

export function CardHoverInfo({
                                  help,
                                  bodyPrefix,
                                  isDarkMode,
                                  children,
                                  className = "",
                                  focusableWrapper = true,
                              }: CardHoverInfoProps) {
    const [isVisible, setIsVisible] = useState(false);
    const [coords, setCoords] = useState<FloatingCoords | null>(null);
    const triggerRef = useRef<HTMLDivElement>(null);
    const tooltipId = useId();

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        setCoords(computeAnchoredPosition(triggerRef.current.getBoundingClientRect(), 256, "center"));
    }, []);

    useEffect(() => {
        if (!isVisible) return;
        updatePosition();
        window.addEventListener("scroll", updatePosition, true);
        window.addEventListener("resize", updatePosition);
        return () => {
            window.removeEventListener("scroll", updatePosition, true);
            window.removeEventListener("resize", updatePosition);
        };
    }, [isVisible, updatePosition]);

    const cardSurface = isDarkMode
        ? "border-slate-700 bg-slate-900/95 text-slate-100 shadow-black/60"
        : "border-slate-200 bg-white/95 text-slate-900 shadow-slate-900/20";

    return (
        <div
            ref={triggerRef}
            className={`group relative ${className}`}
            tabIndex={focusableWrapper ? 0 : undefined}
            aria-describedby={isVisible ? tooltipId : undefined}
            onMouseEnter={() => {
                updatePosition();
                setIsVisible(true);
            }}
            onMouseLeave={() => setIsVisible(false)}
            onFocus={() => {
                updatePosition();
                setIsVisible(true);
            }}
            onBlur={(event) => {
                if (triggerRef.current?.contains(event.relatedTarget as Node)) return;
                setIsVisible(false);
            }}
        >
            {children}
            {isVisible &&
                coords &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        id={tooltipId}
                        role="tooltip"
                        style={{
                            top: coords.top,
                            left: coords.left,
                            width: coords.width,
                            transform: coords.placeAbove ? "translateY(-100%)" : undefined,
                            backdropFilter: "blur(12px)",
                            WebkitBackdropFilter: "blur(12px)",
                        }}
                        className={`pointer-events-none fixed z-[9999] rounded-xl border p-3 text-xs shadow-2xl ${cardSurface}`}
                    >
                        <div className="mb-1 font-semibold">{help.title}</div>
                        <p className={`leading-relaxed ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                            {bodyPrefix && <>{bodyPrefix} </>}
                            {help.body}
                        </p>
                        {help.tip && (
                            <p
                                className={`mt-1.5 text-[11px] ${
                                    isDarkMode ? "text-emerald-300" : "text-emerald-700"
                                }`}
                            >
                                {help.tip}
                            </p>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
}