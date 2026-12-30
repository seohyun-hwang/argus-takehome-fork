export interface StoredUserAccount {
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    saltHex: string;
    passwordHashHex: string;
    createdAt: string;
}

export const DEMO_USERNAME = "analyst";

const ACCOUNTS_STORAGE_KEY = "retirement_explorer_accounts_v1";
const SESSION_STORAGE_KEY = "retirement_explorer_active_user_v1";

export function isDemoAccount(username: string): boolean {
    return username.trim().toLowerCase() === DEMO_USERNAME;
}

export async function computeSha256Hex(plainText: string): Promise<string> {
    const encodedBytes = new TextEncoder().encode(plainText);
    const digestBuffer = await window.crypto.subtle.digest("SHA-256", encodedBytes);
    return Array.from(new Uint8Array(digestBuffer))
        .map((byteValue) => byteValue.toString(16).padStart(2, "0"))
        .join("");
}

function generateSaltHex(): string {
    const randomBytes = new Uint8Array(16);
    window.crypto.getRandomValues(randomBytes);
    return Array.from(randomBytes)
        .map((byteValue) => byteValue.toString(16).padStart(2, "0"))
        .join("");
}

function readStoredAccounts(): StoredUserAccount[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as StoredUserAccount[]) : [];
    } catch {
        return [];
    }
}

function writeStoredAccounts(accounts: StoredUserAccount[]): void {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
}

export async function ensureDemoAccountExists(): Promise<StoredUserAccount[]> {
    const accounts = readStoredAccounts();
    if (accounts.some((account) => account.username === DEMO_USERNAME)) {
        return accounts;
    }
    const saltHex = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
    const passwordHashHex = await computeSha256Hex(`${saltHex}:retirement`);
    const demoAccount: StoredUserAccount = {
        username: DEMO_USERNAME,
        displayName: "Demo Analyst",
        avatarUrl: null,
        saltHex,
        passwordHashHex,
        createdAt: new Date().toISOString(),
    };
    const updated = [demoAccount, ...accounts];
    writeStoredAccounts(updated);
    return updated;
}

export async function registerUserAccount(
    rawUsername: string,
    displayName: string,
    password: string,
): Promise<{ ok: true; account: StoredUserAccount } | { ok: false; error: string }> {
    const username = rawUsername.trim().toLowerCase();
    if (username.length < 3) return { ok: false, error: "Username must be at least 3 characters." };
    if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };

    const accounts = await ensureDemoAccountExists();
    if (accounts.some((account) => account.username === username)) {
        return { ok: false, error: "That username is already registered." };
    }

    const saltHex = generateSaltHex();
    const passwordHashHex = await computeSha256Hex(`${saltHex}:${password}`);
    const account: StoredUserAccount = {
        username,
        displayName: displayName.trim() || username,
        avatarUrl: null,
        saltHex,
        passwordHashHex,
        createdAt: new Date().toISOString(),
    };
    writeStoredAccounts([...accounts, account]);
    window.localStorage.setItem(SESSION_STORAGE_KEY, account.username);
    return { ok: true, account };
}

export async function verifyUserLogin(
    rawUsername: string,
    password: string,
): Promise<{ ok: true; account: StoredUserAccount } | { ok: false; error: string }> {
    const username = rawUsername.trim().toLowerCase();
    const accounts = await ensureDemoAccountExists();
    const matchedAccount = accounts.find((account) => account.username === username);
    if (!matchedAccount) {
        return { ok: false, error: "Invalid username or password." };
    }
    const candidateHash = await computeSha256Hex(`${matchedAccount.saltHex}:${password}`);
    if (candidateHash !== matchedAccount.passwordHashHex) {
        return { ok: false, error: "Invalid username or password." };
    }
    window.localStorage.setItem(SESSION_STORAGE_KEY, matchedAccount.username);
    return { ok: true, account: matchedAccount };
}

export function getActiveSessionUser(): StoredUserAccount | null {
    if (typeof window === "undefined") return null;
    const activeUsername = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!activeUsername) return null;
    return readStoredAccounts().find((account) => account.username === activeUsername) ?? null;
}

export function signOutSessionUser(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

export function updateUserAvatar(
    username: string,
    avatarUrl: string | null,
): { ok: true; account: StoredUserAccount } | { ok: false; error: string } {
    const accounts = readStoredAccounts();
    const target = accounts.find((acc) => acc.username === username);
    if (!target) return { ok: false, error: "Account not found." };

    const updatedAccount: StoredUserAccount = { ...target, avatarUrl };
    writeStoredAccounts(
        accounts.map((acc) => (acc.username === username ? updatedAccount : acc)),
    );
    return { ok: true, account: updatedAccount };
}

export function updateUserDisplayName(
    username: string,
    rawNextDisplayName: string,
): { ok: true; account: StoredUserAccount } | { ok: false; error: string } {
    const nextDisplayName = rawNextDisplayName.trim();
    if (nextDisplayName.length < 1) {
        return { ok: false, error: "Display name cannot be empty." };
    }
    if (nextDisplayName.length > 60) {
        return { ok: false, error: "Display name must be 60 characters or fewer." };
    }

    const accounts = readStoredAccounts();
    const target = accounts.find((acc) => acc.username === username);
    if (!target) return { ok: false, error: "Account not found." };

    const updatedAccount: StoredUserAccount = {
        ...target,
        displayName: nextDisplayName,
    };
    writeStoredAccounts(
        accounts.map((acc) => (acc.username === username ? updatedAccount : acc)),
    );
    return { ok: true, account: updatedAccount };
}

export function updateUsername(
    currentUsername: string,
    rawNextUsername: string,
): { ok: true; account: StoredUserAccount } | { ok: false; error: string } {
    const nextUsername = rawNextUsername.trim().toLowerCase();
    if (nextUsername.length < 3) {
        return { ok: false, error: "Username must be at least 3 characters." };
    }
    if (!/^[a-z0-9._-]+$/.test(nextUsername)) {
        return {
            ok: false,
            error: "Username may only contain letters, numbers, dots, hyphens, or underscores.",
        };
    }
    if (nextUsername === currentUsername) {
        const existing = readStoredAccounts().find((acc) => acc.username === currentUsername);
        return existing
            ? { ok: true, account: existing }
            : { ok: false, error: "Account not found." };
    }

    const accounts = readStoredAccounts();
    if (accounts.some((acc) => acc.username === nextUsername)) {
        return { ok: false, error: "That username is already taken." };
    }

    const target = accounts.find((acc) => acc.username === currentUsername);
    if (!target) return { ok: false, error: "Account not found." };

    const updatedAccount: StoredUserAccount = {
        ...target,
        username: nextUsername,
    };
    writeStoredAccounts(
        accounts.map((acc) => (acc.username === currentUsername ? updatedAccount : acc)),
    );
    window.localStorage.setItem(SESSION_STORAGE_KEY, nextUsername);
    return { ok: true, account: updatedAccount };
}

export async function updateUserPassword(
    username: string,
    currentPassword: string,
    newPassword: string,
): Promise<{ ok: true; account: StoredUserAccount } | { ok: false; error: string }> {
    if (newPassword.length < 6) {
        return { ok: false, error: "New password must be at least 6 characters." };
    }

    const accounts = readStoredAccounts();
    const target = accounts.find((acc) => acc.username === username);
    if (!target) return { ok: false, error: "Account not found." };

    const currentHash = await computeSha256Hex(`${target.saltHex}:${currentPassword}`);
    if (currentHash !== target.passwordHashHex) {
        return { ok: false, error: "Current password is incorrect." };
    }

    const nextSalt = generateSaltHex();
    const nextHash = await computeSha256Hex(`${nextSalt}:${newPassword}`);
    const updatedAccount: StoredUserAccount = {
        ...target,
        saltHex: nextSalt,
        passwordHashHex: nextHash,
    };
    writeStoredAccounts(
        accounts.map((acc) => (acc.username === username ? updatedAccount : acc)),
    );
    return { ok: true, account: updatedAccount };
}

export async function deleteUserAccount(
    username: string,
    currentPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
    const normalized = username.trim().toLowerCase();
    if (isDemoAccount(normalized)) {
        return { ok: false, error: "The demo account cannot be removed." };
    }

    const accounts = readStoredAccounts();
    const target = accounts.find((acc) => acc.username === normalized);
    if (!target) {
        return { ok: false, error: "Account not found." };
    }

    const candidateHash = await computeSha256Hex(`${target.saltHex}:${currentPassword}`);
    if (candidateHash !== target.passwordHashHex) {
        return { ok: false, error: "Password is incorrect." };
    }

    writeStoredAccounts(accounts.filter((acc) => acc.username !== normalized));
    if (window.localStorage.getItem(SESSION_STORAGE_KEY) === normalized) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    return { ok: true };
}