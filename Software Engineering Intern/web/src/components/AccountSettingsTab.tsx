"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

export interface AccountActionResult {
    ok: boolean;
    message: string;
}

export interface AccountSettingsHandlers {
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    isDemoAccount?: boolean;
    onUpdateDisplayName?: (
        nextDisplayName: string,
    ) => Promise<AccountActionResult> | AccountActionResult;
    onUpdateUsername: (nextUsername: string) => Promise<AccountActionResult> | AccountActionResult;
    onUpdateAvatar: (nextAvatarUrl: string | null) => Promise<AccountActionResult> | AccountActionResult;
    onUpdatePassword: (
        currentPassword: string,
        nextPassword: string,
    ) => Promise<AccountActionResult> | AccountActionResult;
    onDeleteAccount?: (
        currentPassword: string,
    ) => Promise<AccountActionResult> | AccountActionResult;
}

interface AccountSettingsTabProps {
    account: AccountSettingsHandlers;
    isDarkMode: boolean;
}

function resizeImageToDataUrl(file: File, maxSize = 160): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("Unsupported image format."));
            img.onload = () => {
                const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
                const width = Math.max(1, Math.round(img.width * scale));
                const height = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                if (!ctx) return reject(new Error("Canvas unavailable."));
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL("image/jpeg", 0.85));
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
    });
}

export function AccountSettingsTab({ account, isDarkMode }: AccountSettingsTabProps) {
    const [draftDisplayName, setDraftDisplayName] = useState(
        account.displayName ?? account.username,
    );
    const [draftUsername, setDraftUsername] = useState(account.username);
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);
    const [status, setStatus] = useState<AccountActionResult | null>(null);

    useEffect(() => {
        setDraftDisplayName(account.displayName ?? account.username);
    }, [account.displayName, account.username]);

    useEffect(() => {
        setDraftUsername(account.username);
    }, [account.username]);

    const inputClass = isDarkMode
        ? "w-full rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
        : "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none";

    const sectionBorder = isDarkMode ? "border-slate-700/80" : "border-slate-200";
    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";
    const initial = (
        (account.displayName ?? account.username).trim()[0] || "U"
    ).toUpperCase();

    async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        try {
            const dataUrl = await resizeImageToDataUrl(file);
            const res = await account.onUpdateAvatar(dataUrl);
            setStatus(res);
        } catch (err) {
            setStatus({ ok: false, message: err instanceof Error ? err.message : "Upload failed." });
        }
    }

    async function handleDisplayNameSubmit(event: FormEvent) {
        event.preventDefault();
        if (!account.onUpdateDisplayName) return;
        const cleaned = draftDisplayName.trim();
        if (cleaned.length < 1) {
            setStatus({ ok: false, message: "Display name cannot be empty." });
            return;
        }
        const res = await account.onUpdateDisplayName(cleaned);
        setStatus(res);
    }

    async function handleUsernameSubmit(event: FormEvent) {
        event.preventDefault();
        const cleaned = draftUsername.trim();
        if (cleaned.length < 3) {
            setStatus({ ok: false, message: "Username must be at least 3 characters." });
            return;
        }
        const res = await account.onUpdateUsername(cleaned);
        setStatus(res);
    }

    async function handlePasswordSubmit(event: FormEvent) {
        event.preventDefault();
        if (newPassword.length < 6) {
            setStatus({ ok: false, message: "New password must be at least 6 characters." });
            return;
        }
        if (newPassword !== confirmPassword) {
            setStatus({ ok: false, message: "New password and confirmation do not match." });
            return;
        }
        const res = await account.onUpdatePassword(currentPassword, newPassword);
        setStatus(res);
        if (res.ok) {
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
        }
    }

    async function handleDeleteAccountSubmit(event: FormEvent) {
        event.preventDefault();
        if (!account.onDeleteAccount || account.isDemoAccount) return;
        if (!deletePassword) {
            setStatus({ ok: false, message: "Enter your password to confirm account removal." });
            return;
        }
        setIsDeletingAccount(true);
        try {
            const res = await account.onDeleteAccount(deletePassword);
            if (!res.ok) {
                setStatus(res);
            }
        } finally {
            setIsDeletingAccount(false);
        }
    }

    return (
        <div className="space-y-4">
            {status && (
                <div
                    className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                        status.ok
                            ? isDarkMode
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : isDarkMode
                                ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                                : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                >
                    {status.message}
                </div>
            )}

            {/* Profile Picture */}
            <div className={`space-y-2.5 border-b pb-4 ${sectionBorder}`}>
                <h3 className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Profile Picture
                </h3>
                <div className="flex items-center gap-3">
                    {account.avatarUrl ? (
                        <img
                            src={account.avatarUrl}
                            alt={`${account.displayName ?? account.username} avatar`}
                            className="h-12 w-12 rounded-full border border-indigo-400/50 object-cover"
                        />
                    ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-base font-bold text-white">
                            {initial}
                        </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        <label
                            className={`inline-flex cursor-pointer items-center rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                isDarkMode
                                    ? "border-indigo-400/40 bg-indigo-500/20 text-indigo-100 hover:bg-indigo-500/30"
                                    : "border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
                            }`}
                        >
                            Upload Photo
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarUpload}
                                className="hidden"
                            />
                        </label>
                        {account.avatarUrl && (
                            <button
                                type="button"
                                onClick={async () => setStatus(await account.onUpdateAvatar(null))}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                    isDarkMode
                                        ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                }`}
                            >
                                Remove
                            </button>
                        )}
                    </div>
                </div>
                <p className={`text-[11px] ${mutedText}`}>
                    Shown in the header menu and document portal welcome bar.
                </p>
            </div>

            {/* Display Name */}
            {account.onUpdateDisplayName && (
                <form
                    onSubmit={handleDisplayNameSubmit}
                    className={`space-y-2 border-b pb-4 ${sectionBorder}`}
                >
                    <h3 className="text-xs font-semibold uppercase tracking-wider opacity-80">
                        Display Name
                    </h3>
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            value={draftDisplayName}
                            onChange={(event) => setDraftDisplayName(event.target.value)}
                            aria-label="Display name"
                            placeholder="e.g., Alex Chen"
                            className={inputClass}
                        />
                        <button
                            type="submit"
                            className="shrink-0 rounded-lg border border-indigo-500 bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                            Save
                        </button>
                    </div>
                </form>
            )}

            {/* Username */}
            <form onSubmit={handleUsernameSubmit} className={`space-y-2 border-b pb-4 ${sectionBorder}`}>
                <h3 className="text-xs font-semibold uppercase tracking-wider opacity-80">Username</h3>
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={draftUsername}
                        onChange={(event) => setDraftUsername(event.target.value)}
                        aria-label="Username"
                        className={inputClass}
                    />
                    <button
                        type="submit"
                        className="shrink-0 rounded-lg border border-indigo-500 bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                        Save
                    </button>
                </div>
            </form>

            {/* Password */}
            <form
                onSubmit={handlePasswordSubmit}
                className={`space-y-2.5 ${account.onDeleteAccount ? `border-b pb-4 ${sectionBorder}` : ""}`}
            >
                <h3 className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Change Password
                </h3>
                <input
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    placeholder="Current password"
                    aria-label="Current password"
                    className={inputClass}
                />
                <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="New password (min 6 characters)"
                    aria-label="New password"
                    className={inputClass}
                />
                <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Confirm new password"
                    aria-label="Confirm new password"
                    className={inputClass}
                />
                <button
                    type="submit"
                    className="rounded-lg border border-indigo-500 bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                    Update Password
                </button>
            </form>

            {/* Remove Non-Demo Account */}
            {account.onDeleteAccount && (
                <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-500">
                        Remove Account
                    </h3>
                    {account.isDemoAccount ? (
                        <p className={`text-[11px] ${mutedText}`}>
                            The built-in demo account (@{account.username}) cannot be removed.
                        </p>
                    ) : !isConfirmingDelete ? (
                        <div className="space-y-2">
                            <p className={`text-[11px] ${mutedText}`}>
                                Permanently delete @{account.username} and all retirement documents saved under this
                                account.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsConfirmingDelete(true);
                                    setDeletePassword("");
                                    setStatus(null);
                                }}
                                className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20"
                            >
                                Remove Account…
                            </button>
                        </div>
                    ) : (
                        <form
                            onSubmit={handleDeleteAccountSubmit}
                            className={`space-y-2.5 rounded-xl border p-3 ${
                                isDarkMode
                                    ? "border-rose-500/40 bg-rose-950/30"
                                    : "border-rose-200 bg-rose-50/70"
                            }`}
                        >
                            <p
                                className={`text-[11px] font-medium ${
                                    isDarkMode ? "text-rose-200" : "text-rose-800"
                                }`}
                            >
                                Enter your password to permanently remove @{account.username} and all saved plans.
                                This cannot be undone.
                            </p>
                            <input
                                type="password"
                                value={deletePassword}
                                onChange={(event) => setDeletePassword(event.target.value)}
                                placeholder="Confirm password"
                                aria-label="Password to confirm account removal"
                                className={inputClass}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="submit"
                                    disabled={isDeletingAccount}
                                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                                >
                                    {isDeletingAccount ? "Removing..." : "Confirm Removal"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsConfirmingDelete(false);
                                        setDeletePassword("");
                                    }}
                                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                        isDarkMode
                                            ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                    }`}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}