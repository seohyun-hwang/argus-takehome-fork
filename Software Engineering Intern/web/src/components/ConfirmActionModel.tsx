"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

interface ConfirmActionModalProps {
    isOpen: boolean;
    title: string;
    description: string;
    detailLine?: string;
    confirmLabel: string;
    cancelLabel?: string;
    tone?: "danger" | "primary";
    isDarkMode: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmActionModal({
                                       isOpen,
                                       title,
                                       description,
                                       detailLine,
                                       confirmLabel,
                                       cancelLabel = "Cancel",
                                       tone = "primary",
                                       isDarkMode,
                                       onConfirm,
                                       onCancel,
                                   }: ConfirmActionModalProps) {
    useEffect(() => {
        if (!isOpen) return;
        function handleKey(event: KeyboardEvent) {
            if (event.key === "Escape") onCancel();
        }
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [isOpen, onCancel]);

    if (!isOpen || typeof document === "undefined") return null;

    const confirmStyle =
        tone === "danger"
            ? "border-rose-600 bg-rose-600 text-white hover:bg-rose-500"
            : "border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500";

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={onCancel}
            style={{ backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
            className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/55 p-4"
        >
            <div
                onClick={(event) => event.stopPropagation()}
                className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
                    isDarkMode
                        ? "border-slate-700 bg-slate-900 text-slate-100 shadow-black/60"
                        : "border-slate-200 bg-white text-slate-900 shadow-slate-900/25"
                }`}
            >
                <div className="flex items-start gap-3">
                    <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base font-bold ${
                            tone === "danger"
                                ? isDarkMode
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-rose-100 text-rose-700"
                                : isDarkMode
                                    ? "bg-indigo-500/20 text-indigo-300"
                                    : "bg-indigo-100 text-indigo-700"
                        }`}
                    >
                        {tone === "danger" ? "!" : "↓"}
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold">{title}</h3>
                        <p className={`mt-1 text-xs leading-relaxed ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
                            {description}
                        </p>
                        {detailLine && (
                            <div
                                className={`mt-2.5 truncate rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                    isDarkMode
                                        ? "border-slate-700 bg-slate-800/80 text-slate-200"
                                        : "border-slate-200 bg-slate-50 text-slate-800"
                                }`}
                            >
                                {detailLine}
                            </div>
                        )}
                    </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                            isDarkMode
                                ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${confirmStyle}`}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}