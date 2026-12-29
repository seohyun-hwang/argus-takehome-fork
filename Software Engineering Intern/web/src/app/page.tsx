"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { AccountSettingsHandlers } from "@/components/AccountSettingsTab";
import { DocumentPortal } from "@/components/DocumentPortal";
import { ExplorerWorkspace } from "@/components/ExplorerWorkspace";
import {
  COLORBLIND_SAFE_DARK_PALETTE,
  COLORBLIND_SAFE_LIGHT_PALETTE,
  DEFAULT_APPEARANCE_SETTINGS,
  type ThemeMode,
} from "@/lib/appearanceSettings";
import {
  createPlanDocument,
  deleteAllUserDocuments,
  deleteUserDocument,
  loadUserDocuments,
  migrateUserDocuments,
  upsertUserDocument,
  type PlanDocument,
} from "@/lib/documentStore";
import { deletePdfDocumentSnapshots } from "@/lib/pdfExport";
import {
  deleteUserAccount,
  ensureDemoAccountExists,
  getActiveSessionUser,
  isDemoAccount,
  registerUserAccount,
  signOutSessionUser,
  updateUserAvatar,
  updateUserDisplayName,
  updateUserPassword,
  updateUsername,
  verifyUserLogin,
  type StoredUserAccount,
} from "@/lib/sha256Auth";
import type { HouseholdPlan } from "@/lib/types";

const DEFAULT_PLAN: HouseholdPlan = {
  initial_cash: 50_000,
  initial_bonds: 350_000,
  initial_equities: 600_000,
  annual_spending: 45_000,
  target_cash_share: 0.05,
  target_equity_share: 0.6,
  target_bond_share: 0.35,
  horizon_years: 30,
  success_threshold: 0.85,
  inflation_rate: 0.025,
  expense_ratio: 0.0015,
  rebalance_band: 0.05,
};

const DEFAULT_SCENARIO_COUNT = 2_000;
const DEFAULT_RANDOM_SEED = 42;
const PORTAL_THEME_KEY = "retirement_explorer_portal_theme_v1";

export default function HomePage() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeUser, setActiveUser] = useState<StoredUserAccount | null>(null);
  const [documents, setDocuments] = useState<PlanDocument[]>([]);
  const [activeDocument, setActiveDocument] = useState<PlanDocument | null>(null);
  const [portalTheme, setPortalTheme] = useState<ThemeMode>("light");

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [usernameInput, setUsernameInput] = useState("analyst");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("retirement");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const activeDocumentIdRef = useRef<string | null>(null);
  activeDocumentIdRef.current = activeDocument?.id ?? null;

  const isDarkMode = activeDocument
      ? activeDocument.settings.themeMode === "dark"
      : portalTheme === "dark";

  useEffect(() => {
    let cancelled = false;

    async function init() {
      await ensureDemoAccountExists();
      if (cancelled) return;

      const savedTheme = window.localStorage.getItem(PORTAL_THEME_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setPortalTheme(savedTheme);
      }

      const sessionUser = getActiveSessionUser();
      if (sessionUser) {
        setActiveUser(sessionUser);
        setDocuments(
            loadOrSeedDocuments(sessionUser.username, savedTheme === "dark" ? "dark" : "light"),
        );
      }
      setIsHydrated(true);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
  }, [isDarkMode]);

  function loadOrSeedDocuments(username: string, theme: ThemeMode): PlanDocument[] {
    const key = `retirement_explorer_docs_v1_${username.toLowerCase()}`;
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return loadUserDocuments(username);
    }
    const starter = createPlanDocument(
        username,
        "Baseline Retirement Plan",
        "Monte Carlo sensitivity analysis across spending steps, allocation shifts, and equity glidepaths",
        DEFAULT_PLAN,
        {
          ...DEFAULT_APPEARANCE_SETTINGS,
          themeMode: theme,
          graphColors:
              theme === "dark"
                  ? { ...COLORBLIND_SAFE_DARK_PALETTE }
                  : { ...COLORBLIND_SAFE_LIGHT_PALETTE },
        },
    );
    return upsertUserDocument(starter);
  }

  async function handleAuthSubmit(event: FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setIsSubmittingAuth(true);

    try {
      const result =
          authMode === "login"
              ? await verifyUserLogin(usernameInput, passwordInput)
              : await registerUserAccount(usernameInput, displayNameInput, passwordInput);

      if (!result.ok) {
        setAuthError(result.error);
        return;
      }

      setActiveUser(result.account);
      setDocuments(loadOrSeedDocuments(result.account.username, portalTheme));
      setActiveDocument(null);
    } finally {
      setIsSubmittingAuth(false);
    }
  }

  function handleTogglePortalTheme() {
    setPortalTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      window.localStorage.setItem(PORTAL_THEME_KEY, next);
      return next;
    });
  }

  function handleCreateDocument(title: string, subtitle: string) {
    if (!activeUser) return;
    const created = createPlanDocument(activeUser.username, title, subtitle, DEFAULT_PLAN, {
      ...DEFAULT_APPEARANCE_SETTINGS,
      themeMode: portalTheme,
      graphColors:
          portalTheme === "dark"
              ? { ...COLORBLIND_SAFE_DARK_PALETTE }
              : { ...COLORBLIND_SAFE_LIGHT_PALETTE },
    });
    const nextDocs = upsertUserDocument(created);
    setDocuments(nextDocs);
    const saved = nextDocs.find((item) => item.id === created.id) ?? created;
    setActiveDocument(saved);
  }

  const handleUpdateDocument = useCallback((nextDocument: PlanDocument) => {
    const nextDocs = upsertUserDocument(nextDocument);
    setDocuments(nextDocs);
    const stamped = nextDocs.find((item) => item.id === nextDocument.id) ?? nextDocument;
    setActiveDocument(stamped);
  }, []);

  function handleRenameDocument(documentId: string, nextTitle: string, nextSubtitle: string) {
    const target = documents.find((doc) => doc.id === documentId);
    if (!target) return;
    const updated: PlanDocument = {
      ...target,
      title: nextTitle.trim() || target.title,
      subtitle: nextSubtitle.trim() || target.subtitle,
    };
    const nextDocs = upsertUserDocument(updated);
    setDocuments(nextDocs);
    if (activeDocumentIdRef.current === documentId) {
      setActiveDocument(nextDocs.find((doc) => doc.id === documentId) ?? updated);
    }
  }

  const handleDeleteDocument = useCallback(
      (documentId: string) => {
        if (!activeUser) return;
        const nextDocs = deleteUserDocument(activeUser.username, documentId);
        setDocuments(nextDocs);
        if (activeDocumentIdRef.current === documentId) {
          setActiveDocument(null);
        }
      },
      [activeUser],
  );

  const handleBackToDocuments = useCallback(() => {
    setActiveDocument(null);
  }, []);

  const handleSignOut = useCallback(() => {
    signOutSessionUser();
    setActiveUser(null);
    setActiveDocument(null);
    setDocuments([]);
  }, []);

  const accountHandlers = useMemo<AccountSettingsHandlers | undefined>(() => {
    if (!activeUser) return undefined;
    return {
      username: activeUser.username,
      displayName: activeUser.displayName,
      avatarUrl: activeUser.avatarUrl,
      isDemoAccount: isDemoAccount(activeUser.username),
      onUpdateAvatar: (nextAvatarUrl: string | null) => {
        const res = updateUserAvatar(activeUser.username, nextAvatarUrl);
        if (!res.ok) return { ok: false, message: res.error };
        setActiveUser(res.account);
        return {
          ok: true,
          message: nextAvatarUrl ? "Profile picture updated." : "Profile picture removed.",
        };
      },
      onUpdateDisplayName: (nextDisplayName: string) => {
        const res = updateUserDisplayName(activeUser.username, nextDisplayName);
        if (!res.ok) return { ok: false, message: res.error };
        setActiveUser(res.account);
        return { ok: true, message: `Display name updated to ${res.account.displayName}.` };
      },
      onUpdateUsername: (nextUsername: string) => {
        const prevUsername = activeUser.username;
        const res = updateUsername(prevUsername, nextUsername);
        if (!res.ok) return { ok: false, message: res.error };
        const migrated = migrateUserDocuments(prevUsername, res.account.username);
        setActiveUser(res.account);
        setDocuments(migrated);
        const currentActiveId = activeDocumentIdRef.current;
        if (currentActiveId) {
          const updatedActive = migrated.find((doc) => doc.id === currentActiveId) ?? null;
          setActiveDocument(updatedActive);
        }
        return { ok: true, message: `Username changed to @${res.account.username}.` };
      },
      onUpdatePassword: async (currentPassword: string, nextPassword: string) => {
        const res = await updateUserPassword(activeUser.username, currentPassword, nextPassword);
        if (!res.ok) return { ok: false, message: res.error };
        setActiveUser(res.account);
        return { ok: true, message: "Password updated successfully." };
      },
      onDeleteAccount: async (currentPassword: string) => {
        const targetUsername = activeUser.username;
        const res = await deleteUserAccount(targetUsername, currentPassword);
        if (!res.ok) return { ok: false, message: res.error };

        const removedDocIds = deleteAllUserDocuments(targetUsername);
        deletePdfDocumentSnapshots(removedDocIds);

        setActiveUser(null);
        setActiveDocument(null);
        setDocuments([]);
        setUsernameInput("analyst");
        setPasswordInput("retirement");
        setAuthMode("login");
        setAuthError(null);
        return { ok: true, message: "Account removed." };
      },
    };
  }, [activeUser]);

  if (!isHydrated) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
          Loading workspace...
        </div>
    );
  }

  if (!activeUser) {
    return (
        <div
            className={`flex min-h-screen items-center justify-center px-4 py-10 transition-colors ${
                isDarkMode
                    ? "bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/60 text-slate-100"
                    : "bg-gradient-to-br from-slate-100 via-sky-50/50 to-indigo-50/40 text-slate-900"
            }`}
        >
          <div
              className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
                  isDarkMode
                      ? "border-slate-700/80 bg-slate-900/90"
                      : "border-slate-200/90 bg-white/95"
              }`}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Retirement Plan Explorer</h1>
                <p className={`mt-1 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                  Sign in to access your Monte Carlo scenario documents
                  <br />
                  (secured with SHA-256)
                </p>
              </div>
              <button
                  type="button"
                  onClick={handleTogglePortalTheme}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      isDarkMode
                          ? "border-slate-700 bg-slate-800 text-slate-200"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
              >
                {isDarkMode ? "Light" : "Dark"}
              </button>
            </div>

            <div
                className={`mb-4 grid grid-cols-2 rounded-lg border p-0.5 text-xs font-semibold ${
                    isDarkMode ? "border-slate-700 bg-slate-800/70" : "border-slate-200 bg-slate-100"
                }`}
            >
              {(["login", "register"] as const).map((mode) => (
                  <button
                      key={mode}
                      type="button"
                      data-flat={authMode === mode ? undefined : "true"}
                      onClick={() => {
                        setAuthMode(mode);
                        setAuthError(null);
                      }}
                      className={`rounded-md py-1.5 transition ${
                          authMode === mode
                              ? isDarkMode
                                  ? "bg-slate-950 text-white"
                                  : "bg-white text-slate-900"
                              : isDarkMode
                                  ? "text-slate-400"
                                  : "text-slate-600"
                      }`}
                  >
                    {mode === "login" ? "Sign In" : "Create Account"}
                  </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Username</label>
                <input
                    type="text"
                    required
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${
                        isDarkMode
                            ? "border-slate-700 bg-slate-800 text-slate-100 focus:border-indigo-400"
                            : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500"
                    }`}
                />
              </div>

              {authMode === "register" && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Display Name</label>
                    <input
                        type="text"
                        value={displayNameInput}
                        onChange={(e) => setDisplayNameInput(e.target.value)}
                        placeholder="e.g., Alex Chen"
                        className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${
                            isDarkMode
                                ? "border-slate-700 bg-slate-800 text-slate-100 focus:border-indigo-400"
                                : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500"
                        }`}
                    />
                  </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">Password</label>
                <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none ${
                        isDarkMode
                            ? "border-slate-700 bg-slate-800 text-slate-100 focus:border-indigo-400"
                            : "border-slate-300 bg-white text-slate-900 focus:border-indigo-500"
                    }`}
                />
              </div>

              {authError && (
                  <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                    {authError}
                  </p>
              )}

              <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {isSubmittingAuth
                    ? "Authenticating..."
                    : authMode === "login"
                        ? "Sign In"
                        : "Create Account"}
              </button>
            </form>

            {authMode === "login" && (
                <p
                    className={`mt-4 text-center text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
                >
                  Demo account: <strong>analyst</strong> / <strong>retirement</strong>
                  <br />
                  (secured with SHA-256)
                </p>
            )}
          </div>
        </div>
    );
  }

  if (!activeDocument) {
    return (
        <div
            className={`min-h-screen transition-colors ${
                isDarkMode
                    ? "bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/60 text-slate-100"
                    : "bg-gradient-to-br from-slate-100 via-sky-50/45 to-indigo-50/35 text-slate-900"
            }`}
        >
          <DocumentPortal
              user={activeUser}
              documents={documents}
              isDarkMode={isDarkMode}
              account={accountHandlers}
              onToggleTheme={handleTogglePortalTheme}
              onCreateDocument={handleCreateDocument}
              onOpenDocument={(doc) => setActiveDocument(doc)}
              onRenameDocument={handleRenameDocument}
              onDeleteDocument={handleDeleteDocument}
              onSignOut={handleSignOut}
          />
        </div>
    );
  }

  const bgUrl = activeDocument.settings.backgroundImageUrl;
  const bgOpacity = activeDocument.settings.backgroundImageOpacity;

  return (
      <div
          className={`relative min-h-screen ${
              isDarkMode ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"
          }`}
      >
        {bgUrl && (
            <div
                aria-hidden="true"
                style={{
                  backgroundImage: `url(${bgUrl})`,
                  opacity: bgOpacity,
                }}
                className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
            />
        )}

        <ExplorerWorkspace
            document={activeDocument}
            defaultPlan={DEFAULT_PLAN}
            scenarioCount={DEFAULT_SCENARIO_COUNT}
            randomSeed={DEFAULT_RANDOM_SEED}
            username={activeUser.username}
            displayName={activeUser.displayName}
            avatarUrl={activeUser.avatarUrl}
            account={accountHandlers}
            onUpdateDocument={handleUpdateDocument}
            onDeleteDocument={handleDeleteDocument}
            onBackToDocuments={handleBackToDocuments}
            onSignOut={handleSignOut}
        />
      </div>
  );
}