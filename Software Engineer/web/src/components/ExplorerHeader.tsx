"use client";

import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type FormEvent,
    type ReactNode,
} from "react";
import { formatDateTimeWithZone } from "@/lib/dateFormatting";
import type { ExploreResponse } from "@/lib/types";
import { StatusPill } from "./StatusPill";
import { UserMenu } from "./UserMenu";

interface ExplorerHeaderProps {
    documentTitle: string;
    documentSubtitle: string;
    lastUpdatedAt?: string | null;
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    isDarkMode: boolean;
    cardSurfaceStyle: CSSProperties;
    isRefreshing: boolean;
    activeErrorMessage: string | null;
    explorationData: ExploreResponse | null;
    roundTripMilliseconds: number | null;
    settingsDropdown?: ReactNode;
    onSaveTitle: (nextTitle: string, nextSubtitle: string) => void;
    onBackToDocuments: () => void;
    onRequestDownloadPdf?: () => void;
    onRequestDeleteDocument?: () => void;
    onToggleTheme: () => void;
    onOpenSettings: () => void;
    onSignOut: () => void;
}

export function ExplorerHeader({
                                   documentTitle,
                                   documentSubtitle,
                                   lastUpdatedAt,
                                   username,
                                   displayName,
                                   avatarUrl,
                                   isDarkMode,
                                   cardSurfaceStyle,
                                   isRefreshing,
                                   activeErrorMessage,
                                   explorationData,
                                   roundTripMilliseconds,
                                   settingsDropdown,
                                   onSaveTitle,
                                   onBackToDocuments,
                                   onRequestDownloadPdf,
                                   onRequestDeleteDocument,
                                   onToggleTheme,
                                   onOpenSettings,
                                   onSignOut,
                               }: ExplorerHeaderProps) {
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [draftTitle, setDraftTitle] = useState(documentTitle);
    const [draftSubtitle, setDraftSubtitle] = useState(documentSubtitle);
    const [isHeaderScrolledOut, setIsHeaderScrolledOut] = useState(false);
    const headerRef = useRef<HTMLElement>(null);

    useEffect(() => {
        function updateScrollVisibility() {
            const el = headerRef.current;
            if (!el) return;
            setIsHeaderScrolledOut(el.getBoundingClientRect().bottom <= 0);
        }

        updateScrollVisibility();
        window.addEventListener("scroll", updateScrollVisibility, { passive: true });
        window.addEventListener("resize", updateScrollVisibility, { passive: true });
        return () => {
            window.removeEventListener("scroll", updateScrollVisibility);
            window.removeEventListener("resize", updateScrollVisibility);
        };
    }, []);

    function openTitleEditor() {
        setDraftTitle(documentTitle);
        setDraftSubtitle(documentSubtitle);
        setIsEditingTitle(true);
    }

    function handleTitleSubmit(event: FormEvent) {
        event.preventDefault();
        onSaveTitle(draftTitle.trim() || documentTitle, draftSubtitle.trim() || documentSubtitle);
        setIsEditingTitle(false);
    }

    return (
        <>
            <header
                ref={headerRef}
                style={cardSurfaceStyle}
                className={`relative z-30 w-full max-w-full border-b ${
                    isDarkMode ? "border-slate-700/80" : "border-slate-200/90"
                }`}
            >
                <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-2.5 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                    {/* Mobile bottom row / Desktop Left: Document Portal Return Button */}
                    {!isEditingTitle && (
                        <button
                            type="button"
                            onClick={onBackToDocuments}
                            className={`order-3 shrink-0 self-start rounded-lg border px-2.5 py-1 text-xs font-medium transition lg:order-1 lg:self-auto ${
                                isDarkMode
                                    ? "border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700"
                                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                        >
                            ← Documents
                        </button>
                    )}

                    {/* Mobile top lines / Desktop Center: Title, Actions, Description, Date/Time */}
                    <div className="order-1 min-w-0 flex-1 lg:order-2">
                        {isEditingTitle ? (
                            <form
                                onSubmit={handleTitleSubmit}
                                className="flex flex-wrap items-center gap-2 pt-11 lg:pt-0"
                            >
                                <input
                                    type="text"
                                    value={draftTitle}
                                    onChange={(event) => setDraftTitle(event.target.value)}
                                    aria-label="Document title"
                                    className={`w-full min-w-0 rounded-lg border px-2.5 py-1 text-sm font-semibold focus:outline-none sm:w-auto ${
                                        isDarkMode
                                            ? "border-slate-600 bg-slate-800 text-white"
                                            : "border-slate-300 bg-white text-slate-900"
                                    }`}
                                />
                                <input
                                    type="text"
                                    value={draftSubtitle}
                                    onChange={(event) => setDraftSubtitle(event.target.value)}
                                    aria-label="Document subtitle"
                                    className={`w-full min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs focus:outline-none sm:min-w-[200px] ${
                                        isDarkMode
                                            ? "border-slate-600 bg-slate-800 text-slate-200"
                                            : "border-slate-300 bg-white text-slate-700"
                                    }`}
                                />
                                <button
                                    type="submit"
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                                >
                                    Save
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditingTitle(false)}
                                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700"
                                >
                                    Cancel
                                </button>
                            </form>
                        ) : (
                            <div className="min-w-0">
                                {/* Title + actions */}
                                <div className="flex flex-col gap-1.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
                                    <h1 className="min-h-9 break-words pr-36 text-lg font-semibold tracking-tight lg:min-h-0 lg:truncate lg:pr-0">
                                        {documentTitle}
                                    </h1>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={openTitleEditor}
                                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                                                isDarkMode
                                                    ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                            }`}
                                        >
                                            Edit Title
                                        </button>

                                        {(onRequestDownloadPdf || onRequestDeleteDocument) && (
                                            <div className="inline-flex shrink-0 flex-nowrap items-center gap-2 whitespace-nowrap">
                                                {onRequestDownloadPdf && (
                                                    <button
                                                        type="button"
                                                        onClick={onRequestDownloadPdf}
                                                        className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                                                            isDarkMode
                                                                ? "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
                                                                : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
                                                        }`}
                                                    >
                                                        Download PDF
                                                    </button>
                                                )}
                                                {onRequestDeleteDocument && (
                                                    <button
                                                        type="button"
                                                        onClick={onRequestDeleteDocument}
                                                        className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                                                            isDarkMode
                                                                ? "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                                                                : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                                        }`}
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Description + date/time */}
                                <div
                                    className={`mt-1.5 flex flex-col gap-1 text-xs lg:mt-0.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-2.5 lg:gap-y-0.5 ${
                                        isDarkMode ? "text-slate-400" : "text-slate-500"
                                    }`}
                                >
                                    <p className="break-words lg:truncate">{documentSubtitle}</p>
                                    {lastUpdatedAt && (
                                        <span className="shrink-0 text-[11px] opacity-85">
                                            <span className="hidden lg:inline">· </span>
                                            Last updated: {formatDateTimeWithZone(lastUpdatedAt)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Mobile: Status pill + Dark/Light side-by-side (above ← Documents); Profile button at top-right */}
                    {/* Desktop Right: Single horizontal row */}
                    <div className="order-2 flex w-full flex-wrap items-center gap-2 lg:order-3 lg:w-auto lg:shrink-0 lg:flex-nowrap lg:gap-2.5">
                        <StatusPill
                            isDarkMode={isDarkMode}
                            isRefreshing={isRefreshing}
                            activeErrorMessage={activeErrorMessage}
                            explorationData={explorationData}
                            roundTripMilliseconds={roundTripMilliseconds}
                        />

                        <button
                            type="button"
                            onClick={onToggleTheme}
                            className={`h-8 shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition ${
                                isDarkMode
                                    ? "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                                    : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-100"
                            }`}
                        >
                            {isDarkMode ? "Light" : "Dark"}
                        </button>

                        <div className="absolute right-4 top-3.5 z-40 sm:right-6 lg:relative lg:right-auto lg:top-auto lg:z-auto">
                            <UserMenu
                                username={username}
                                displayName={displayName}
                                avatarUrl={avatarUrl}
                                isDarkMode={isDarkMode}
                                onOpenSettings={onOpenSettings}
                                onSignOut={onSignOut}
                            />
                            {settingsDropdown}
                        </div>
                    </div>
                </div>
            </header>

            {/* Mobile-only floating circular profile trigger when the header scrolls out of view */}
            {isHeaderScrolledOut && (
                <div className="fixed right-4 top-4 z-40 lg:hidden">
                    <UserMenu
                        variant="floating"
                        username={username}
                        displayName={displayName}
                        avatarUrl={avatarUrl}
                        isDarkMode={isDarkMode}
                        onOpenSettings={onOpenSettings}
                        onSignOut={onSignOut}
                    />
                </div>
            )}
        </>
    );
}