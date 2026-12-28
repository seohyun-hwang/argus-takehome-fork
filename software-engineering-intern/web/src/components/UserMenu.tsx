"use client";

import { useEffect, useRef, useState } from "react";

interface UserMenuProps {
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    isDarkMode: boolean;
    variant?: "default" | "floating";
    onOpenSettings: () => void;
    onSignOut: () => void;
}

export function UserMenu({
                             username,
                             displayName,
                             avatarUrl,
                             isDarkMode,
                             variant = "default",
                             onOpenSettings,
                             onSignOut,
                         }: UserMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        function handleOutsideClick(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") setIsOpen(false);
        }
        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen]);

    const labelName = displayName?.trim() || username;
    const initial = (labelName[0] || "U").toUpperCase();
    const isFloating = variant === "floating";

    return (
        <div ref={menuRef} className="relative">
            {isFloating ? (
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-label={`Account menu for ${labelName}`}
                    style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                    className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border shadow-lg ring-2 transition hover:scale-105 active:scale-95 ${
                        isDarkMode
                            ? "border-indigo-400/60 bg-slate-900/90 text-indigo-100 ring-indigo-500/30 hover:bg-slate-800/95"
                            : "border-indigo-300/90 bg-white/95 text-indigo-950 ring-indigo-500/20 hover:bg-indigo-50"
                    }`}
                >
                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt={labelName}
                            className="h-full w-full rounded-full object-cover"
                        />
                    ) : (
                        <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                                isDarkMode ? "bg-indigo-400 text-slate-950" : "bg-indigo-600 text-white"
                            }`}
                        >
                            {initial}
                        </span>
                    )}
                </button>
            ) : (
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                        isDarkMode
                            ? "border-indigo-400/40 bg-indigo-500/20 text-indigo-100 hover:bg-indigo-500/30"
                            : "border-indigo-200 bg-indigo-50 text-indigo-950 hover:bg-indigo-100"
                    }`}
                >
                    {avatarUrl ? (
                        <img
                            src={avatarUrl}
                            alt={labelName}
                            className="h-5 w-5 rounded-full object-cover ring-1 ring-white/50"
                        />
                    ) : (
                        <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                                isDarkMode ? "bg-indigo-400 text-slate-950" : "bg-indigo-600 text-white"
                            }`}
                        >
                            {initial}
                        </span>
                    )}
                    <span className="max-w-[92px] truncate lg:max-w-none">@{username}</span>
                    <span className={`text-[10px] transition-transform ${isOpen ? "rotate-180" : ""}`}>
                        ▾
                    </span>
                </button>
            )}

            {isOpen && (
                <div
                    role="menu"
                    style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                    className={`absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border p-1.5 shadow-xl ${
                        isDarkMode
                            ? "border-slate-700 bg-slate-900/95 text-slate-100"
                            : "border-slate-200 bg-white/95 text-slate-900"
                    }`}
                >
                    <div
                        className={`mb-1 border-b px-2.5 py-1.5 text-[11px] ${
                            isDarkMode ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-500"
                        }`}
                    >
                        <div className={`truncate font-semibold ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
                            {labelName}
                        </div>
                        <div className="truncate opacity-80">@{username}</div>
                    </div>

                    <button
                        type="button"
                        role="menuitem"
                        data-flat="true"
                        onClick={() => {
                            setIsOpen(false);
                            onOpenSettings();
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                            isDarkMode ? "text-slate-100 hover:bg-slate-800" : "text-slate-800 hover:bg-slate-100"
                        }`}
                    >
                        <span>⚙</span>
                        <span>Settings</span>
                    </button>

                    <button
                        type="button"
                        role="menuitem"
                        data-flat="true"
                        onClick={() => {
                            setIsOpen(false);
                            onSignOut();
                        }}
                        className={`mt-0.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                            isDarkMode ? "text-rose-300 hover:bg-rose-500/15" : "text-rose-700 hover:bg-rose-50"
                        }`}
                    >
                        <span>↪</span>
                        <span>Log out</span>
                    </button>
                </div>
            )}
        </div>
    );
}