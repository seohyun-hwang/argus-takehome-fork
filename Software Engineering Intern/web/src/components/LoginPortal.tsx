"use client";

import { useState, type FormEvent } from "react";
import {
    registerUserAccount,
    verifyUserLogin,
    type StoredUserAccount,
} from "@/lib/sha256Auth";

interface LoginPortalProps {
    isDarkMode: boolean;
    onToggleTheme: () => void;
    onAuthenticated: (account: StoredUserAccount) => void;
}

export function LoginPortal({
                                isDarkMode,
                                onToggleTheme,
                                onAuthenticated,
                            }: LoginPortalProps) {
    const [authMode, setAuthMode] = useState<"signin" | "register">("signin");
    const [username, setUsername] = useState("analyst");
    const [displayName, setDisplayName] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        setErrorMessage(null);
        setIsSubmitting(true);
        try {
            const result =
                authMode === "signin"
                    ? await verifyUserLogin(username, password)
                    : await registerUserAccount(username, displayName, password);
            if (!result.ok) {
                setErrorMessage(result.error);
            } else {
                onAuthenticated(result.account);
            }
        } finally {
            setIsSubmitting(false);
        }
    }

    const cardClass = isDarkMode
        ? "border-slate-700/80 bg-slate-900/85 text-slate-100"
        : "border-slate-200/90 bg-white/85 text-slate-900";
    const inputClass = isDarkMode
        ? "border-slate-700 bg-slate-800/90 text-slate-100 placeholder:text-slate-500 focus:border-sky-400"
        : "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-slate-900";

    return (
        <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
            <div className="mb-4 flex w-full max-w-md justify-end">
                <button
                    type="button"
                    onClick={onToggleTheme}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isDarkMode
                            ? "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
                            : "border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-100"
                    }`}
                >
                    {isDarkMode ? "Light Mode" : "Dark Mode"}
                </button>
            </div>

            <div
                className={`w-full max-w-md rounded-2xl border p-6 shadow-xl ${cardClass}`}
                style={{ backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
            >
                <div className="mb-5 space-y-1">
          <span className="inline-block rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-600 dark:text-sky-300">
            SHA-256 Verified Workspace
          </span>
                    <h1 className="text-xl font-bold tracking-tight">Retirement What-If Explorer</h1>
                    <p className={`text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        Sign in to access your saved retirement documents or create a new user account.
                    </p>
                </div>

                <div
                    className={`mb-5 grid grid-cols-2 rounded-lg border p-0.5 text-xs ${
                        isDarkMode ? "border-slate-700 bg-slate-800" : "border-slate-200 bg-slate-100"
                    }`}
                >
                    {(
                        [
                            ["signin", "Sign In"],
                            ["register", "Create Account"],
                        ] as const
                    ).map(([modeKey, label]) => (
                        <button
                            key={modeKey}
                            type="button"
                            onClick={() => {
                                setAuthMode(modeKey);
                                setErrorMessage(null);
                            }}
                            className={`rounded-md py-1.5 font-semibold transition ${
                                authMode === modeKey
                                    ? isDarkMode
                                        ? "bg-slate-950 text-white shadow-xs"
                                        : "bg-white text-slate-900 shadow-xs"
                                    : isDarkMode
                                        ? "text-slate-400"
                                        : "text-slate-600"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                        <label htmlFor="auth-username" className="mb-1 block text-xs font-medium">
                            Username
                        </label>
                        <input
                            id="auth-username"
                            type="text"
                            required
                            autoComplete="username"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            placeholder="analyst"
                            className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${inputClass}`}
                        />
                    </div>

                    {authMode === "register" && (
                        <div>
                            <label htmlFor="auth-display-name" className="mb-1 block text-xs font-medium">
                                Display Name
                            </label>
                            <input
                                id="auth-display-name"
                                type="text"
                                value={displayName}
                                onChange={(event) => setDisplayName(event.target.value)}
                                placeholder="Seohyun Hwang"
                                className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${inputClass}`}
                            />
                        </div>
                    )}

                    <div>
                        <label htmlFor="auth-password" className="mb-1 block text-xs font-medium">
                            Password
                        </label>
                        <input
                            id="auth-password"
                            type="password"
                            required
                            autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder="Enter password"
                            className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${inputClass}`}
                        />
                    </div>

                    {errorMessage && (
                        <div className="rounded-lg border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                            {errorMessage}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                    >
                        {isSubmitting
                            ? "Verifying SHA-256 digest..."
                            : authMode === "signin"
                                ? "Sign In"
                                : "Create Account & Enter"}
                    </button>
                </form>

                {authMode === "signin" && (
                    <div
                        className={`mt-4 rounded-lg border px-3 py-2.5 text-[11px] ${
                            isDarkMode
                                ? "border-slate-700/80 bg-slate-800/60 text-slate-300"
                                : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                    >
                        <strong>Demo account:</strong> username <code>analyst</code> · password{" "}
                        <code>retirement</code> (verified via salted SHA-256 hash)
                    </div>
                )}
            </div>
        </div>
    );
}