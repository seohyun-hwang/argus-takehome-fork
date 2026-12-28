"use client";

import { useState, type FormEvent } from "react";
import { DEFAULT_APPEARANCE_SETTINGS } from "@/lib/appearanceSettings";
import { formatDateTimeWithZone } from "@/lib/dateFormatting";
import type { PlanDocument } from "@/lib/documentStore";
import { formatDollars } from "@/lib/formatting";
import { exportDocumentPdf } from "@/lib/pdfExport";
import type { StoredUserAccount } from "@/lib/sha256Auth";
import type { AccountSettingsHandlers } from "./AccountSettingsTab";
import { ConfirmActionModal } from "./ConfirmActionModel";
import { SettingsWindow } from "./SettingsWindow";
import { UserMenu } from "./UserMenu";

interface DocumentPortalProps {
    user: StoredUserAccount;
    documents: PlanDocument[];
    isDarkMode: boolean;
    account?: AccountSettingsHandlers;
    onToggleTheme: () => void;
    onCreateDocument: (title: string, subtitle: string) => void;
    onOpenDocument: (document: PlanDocument) => void;
    onRenameDocument: (documentId: string, nextTitle: string, nextSubtitle: string) => void;
    onDeleteDocument: (documentId: string) => void;
    onSignOut: () => void;
}

type PendingAction =
    | { type: "delete"; document: PlanDocument }
    | { type: "pdf"; document: PlanDocument }
    | null;

export function DocumentPortal({
                                   user,
                                   documents,
                                   isDarkMode,
                                   account,
                                   onToggleTheme,
                                   onCreateDocument,
                                   onOpenDocument,
                                   onRenameDocument,
                                   onDeleteDocument,
                                   onSignOut,
                               }: DocumentPortalProps) {
    const [newTitle, setNewTitle] = useState("");
    const [newSubtitle, setNewSubtitle] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draftTitle, setDraftTitle] = useState("");
    const [draftSubtitle, setDraftSubtitle] = useState("");
    const [pendingAction, setPendingAction] = useState<PendingAction>(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    function handleCreate(event: FormEvent) {
        event.preventDefault();
        onCreateDocument(newTitle, newSubtitle);
        setNewTitle("");
        setNewSubtitle("");
    }

    function startRename(document: PlanDocument) {
        setEditingId(document.id);
        setDraftTitle(document.title);
        setDraftSubtitle(document.subtitle);
    }

    function commitRename(documentId: string) {
        onRenameDocument(documentId, draftTitle, draftSubtitle);
        setEditingId(null);
    }

    function handleConfirmPendingAction() {
        if (!pendingAction) return;
        if (pendingAction.type === "delete") {
            onDeleteDocument(pendingAction.document.id);
        } else if (pendingAction.type === "pdf") {
            exportDocumentPdf({
                document: pendingAction.document,
                author: { username: user.username, displayName: user.displayName },
            });
        }
        setPendingAction(null);
    }

    const cardClass = isDarkMode
        ? "border-slate-700/80 bg-slate-900/85 text-slate-100"
        : "border-slate-200/90 bg-white/85 text-slate-900";
    const inputClass = isDarkMode
        ? "border-slate-700 bg-slate-800/90 text-slate-100 placeholder:text-slate-500 focus:border-sky-400"
        : "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-slate-900";
    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";
    const userInitial = (user.displayName.trim()[0] || user.username.trim()[0] || "U").toUpperCase();

    return (
        <div className="min-h-screen">
            {/* Sticky Welcome Bar with Profile Picture + Shared Account Settings/Logout Dropdown */}
            <div
                style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                className={`sticky top-0 z-30 border-b ${
                    isDarkMode
                        ? "border-slate-800 bg-slate-950/85 text-slate-100"
                        : "border-slate-200/90 bg-white/85 text-slate-900"
                }`}
            >
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
                    <div className="flex items-center gap-3.5">
                        {user.avatarUrl ? (
                            <img
                                src={user.avatarUrl}
                                alt={`${user.displayName} profile picture`}
                                className="h-11 w-11 rounded-full border-2 border-indigo-500/50 object-cover shadow-sm"
                            />
                        ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 text-base font-bold text-white shadow-sm">
                                {userInitial}
                            </div>
                        )}
                        <div>
                            <p className="text-sm font-semibold tracking-tight">
                                Welcome back, {user.displayName}
                            </p>
                            <p className={`text-xs ${mutedText}`}>
                                @{user.username} · {documents.length}{" "}
                                {documents.length === 1 ? "saved plan" : "saved plans"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onToggleTheme}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                isDarkMode
                                    ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                        >
                            {isDarkMode ? "Light Mode" : "Dark Mode"}
                        </button>

                        <div className="relative">
                            <UserMenu
                                username={user.username}
                                displayName={user.displayName}
                                avatarUrl={user.avatarUrl}
                                isDarkMode={isDarkMode}
                                onOpenSettings={() => setIsSettingsOpen((prev) => !prev)}
                                onSignOut={onSignOut}
                            />
                            {account && (
                                <SettingsWindow
                                    isOpen={isSettingsOpen}
                                    documentTitle=""
                                    documentSubtitle=""
                                    settings={{
                                        ...DEFAULT_APPEARANCE_SETTINGS,
                                        themeMode: isDarkMode ? "dark" : "light",
                                    }}
                                    account={account}
                                    showDocumentTabs={false}
                                    defaultTab="account"
                                    onTitleChange={() => {}}
                                    onSettingsChange={() => {}}
                                    onClose={() => setIsSettingsOpen(false)}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6">
                <header className="mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Document Portal
          </span>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight">Your Retirement Plan Documents</h1>
                    <p className={`text-xs ${mutedText}`}>
                        Open a workspace, rename its title, export a PDF report, or create a new scenario study.
                    </p>
                </header>

                {/* Create New Document */}
                <form
                    onSubmit={handleCreate}
                    className={`mb-6 rounded-2xl border p-5 shadow-xs ${cardClass}`}
                    style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                >
                    <h2 className="mb-3 text-sm font-semibold">Create New Retirement Document</h2>
                    <div className="grid gap-3 md:grid-cols-12">
                        <input
                            type="text"
                            value={newTitle}
                            onChange={(event) => setNewTitle(event.target.value)}
                            placeholder="Document title (e.g., Early Retirement at 60)"
                            className={`rounded-lg border px-3 py-2 text-xs focus:outline-none md:col-span-5 ${inputClass}`}
                        />
                        <input
                            type="text"
                            value={newSubtitle}
                            onChange={(event) => setNewSubtitle(event.target.value)}
                            placeholder="Optional description or subtitle"
                            className={`rounded-lg border px-3 py-2 text-xs focus:outline-none md:col-span-5 ${inputClass}`}
                        />
                        <button
                            type="submit"
                            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 md:col-span-2 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                        >
                            + New Document
                        </button>
                    </div>
                </form>

                {/* Saved Documents Grid */}
                {documents.length === 0 ? (
                    <div
                        className={`rounded-2xl border p-10 text-center text-sm ${cardClass}`}
                        style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                    >
                        <p className="font-semibold">No retirement documents yet</p>
                        <p className={`mt-1 text-xs ${mutedText}`}>
                            Use the form above to create your first scenario document.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {documents.map((document) => {
                            const portfolioTotal =
                                document.plan.initial_cash +
                                document.plan.initial_bonds +
                                document.plan.initial_equities;
                            const isEditing = editingId === document.id;

                            return (
                                <div
                                    key={document.id}
                                    className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition ${cardClass}`}
                                    style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                                >
                                    {isEditing ? (
                                        <div className="space-y-2.5">
                                            <input
                                                type="text"
                                                value={draftTitle}
                                                onChange={(event) => setDraftTitle(event.target.value)}
                                                className={`w-full rounded-lg border px-3 py-1.5 text-xs font-semibold focus:outline-none ${inputClass}`}
                                            />
                                            <input
                                                type="text"
                                                value={draftSubtitle}
                                                onChange={(event) => setDraftSubtitle(event.target.value)}
                                                className={`w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${inputClass}`}
                                            />
                                            <div className="flex gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => commitRename(document.id)}
                                                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                                                >
                                                    Save Title
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingId(null)}
                                                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                                        isDarkMode
                                                            ? "border-slate-700 text-slate-300"
                                                            : "border-slate-200 text-slate-600"
                                                    }`}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <div>
                                                <h3 className="text-base font-semibold">{document.title}</h3>
                                                <p className={`mt-1 line-clamp-2 text-xs ${mutedText}`}>
                                                    {document.subtitle}
                                                </p>

                                                <div
                                                    className={`mt-3 flex flex-wrap gap-3 text-[11px] tabular-nums ${mutedText}`}
                                                >
                                                    <span>Portfolio: {formatDollars(portfolioTotal)}</span>
                                                    <span>Spending: {formatDollars(document.plan.annual_spending)}/yr</span>
                                                    <span>Horizon: {document.plan.horizon_years} yrs</span>
                                                </div>

                                                <div
                                                    className={`mt-3 space-y-0.5 rounded-lg border px-2.5 py-2 text-[11px] ${
                                                        isDarkMode
                                                            ? "border-slate-800 bg-slate-950/50 text-slate-300"
                                                            : "border-slate-200/80 bg-slate-50/80 text-slate-600"
                                                    }`}
                                                >
                                                    <div>
                                                        <span className="font-semibold">Created:</span>{" "}
                                                        {formatDateTimeWithZone(document.createdAt)}
                                                    </div>
                                                    <div>
                                                        <span className="font-semibold">Last updated:</span>{" "}
                                                        {formatDateTimeWithZone(document.updatedAt)}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-3 dark:border-slate-700/60">
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenDocument(document)}
                                                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                                                >
                                                    Open Workspace →
                                                </button>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => startRename(document)}
                                                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                                            isDarkMode
                                                                ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                                                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
                                                        }`}
                                                    >
                                                        Edit Title
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPendingAction({ type: "pdf", document })}
                                                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                                            isDarkMode
                                                                ? "border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                                                                : "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"
                                                        }`}
                                                    >
                                                        PDF
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPendingAction({ type: "delete", document })}
                                                        className="rounded-lg border border-rose-400/40 px-2.5 py-1 text-xs font-medium text-rose-500 transition hover:bg-rose-500/10"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <ConfirmActionModal
                isOpen={pendingAction !== null}
                title={pendingAction?.type === "delete" ? "Delete Document?" : "Download PDF Report?"}
                description={
                    pendingAction?.type === "delete"
                        ? "This will permanently remove this retirement plan document and all of its saved settings."
                        : "This will generate a 2-page Letter PDF report containing the trade-off graph, top what-if options, AI summaries, and plan assumptions."
                }
                detailLine={pendingAction?.document.title}
                confirmLabel={pendingAction?.type === "delete" ? "Delete Permanently" : "Download PDF"}
                tone={pendingAction?.type === "delete" ? "danger" : "primary"}
                isDarkMode={isDarkMode}
                onConfirm={handleConfirmPendingAction}
                onCancel={() => setPendingAction(null)}
            />
        </div>
    );
}