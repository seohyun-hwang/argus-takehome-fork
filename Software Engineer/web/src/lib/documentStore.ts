import {
    DEFAULT_APPEARANCE_SETTINGS,
    type AppearanceAndGraphSettings,
} from "./appearanceSettings";
import type { HouseholdPlan } from "./types";

export interface PlanDocument {
    id: string;
    ownerUsername: string;
    title: string;
    subtitle: string;
    createdAt: string;
    updatedAt: string;
    plan: HouseholdPlan;
    settings: AppearanceAndGraphSettings;
}

const DOCUMENTS_KEY_PREFIX = "retirement_explorer_docs_v1_";

function storageKeyForUser(username: string): string {
    return `${DOCUMENTS_KEY_PREFIX}${username.toLowerCase()}`;
}

export function loadUserDocuments(username: string): PlanDocument[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = window.localStorage.getItem(storageKeyForUser(username));
        if (!raw) return [];
        const parsed = JSON.parse(raw) as Array<Partial<PlanDocument> & Omit<PlanDocument, "createdAt">>;
        return parsed.map((doc) => ({
            ...doc,
            createdAt: doc.createdAt ?? doc.updatedAt,
        }));
    } catch {
        return [];
    }
}

export function saveUserDocuments(username: string, documents: PlanDocument[]): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(storageKeyForUser(username), JSON.stringify(documents));
}

export function createPlanDocument(
    ownerUsername: string,
    title: string,
    subtitle: string,
    basePlan: HouseholdPlan,
    baseSettings: AppearanceAndGraphSettings = DEFAULT_APPEARANCE_SETTINGS,
): PlanDocument {
    const uniqueId =
        typeof window !== "undefined" && window.crypto?.randomUUID
            ? window.crypto.randomUUID()
            : `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const nowIso = new Date().toISOString();

    return {
        id: uniqueId,
        ownerUsername,
        title: title.trim() || "Untitled Retirement Plan",
        subtitle:
            subtitle.trim() ||
            "Monte Carlo sensitivity analysis across spending steps, allocation shifts, and equity glidepaths",
        createdAt: nowIso,
        updatedAt: nowIso,
        plan: { ...basePlan },
        settings: {
            ...baseSettings,
            graphColors: { ...baseSettings.graphColors },
            graphVisibility: { ...baseSettings.graphVisibility },
            graphAxisWindow: { ...baseSettings.graphAxisWindow },
        },
    };
}

export function upsertUserDocument(document: PlanDocument): PlanDocument[] {
    const existing = loadUserDocuments(document.ownerUsername);
    const previous = existing.find((item) => item.id === document.id);
    const nowIso = new Date().toISOString();
    const stampedDocument: PlanDocument = {
        ...document,
        createdAt: previous?.createdAt ?? document.createdAt ?? nowIso,
        updatedAt: nowIso,
    };
    const nextList = previous
        ? existing.map((item) => (item.id === document.id ? stampedDocument : item))
        : [stampedDocument, ...existing];
    saveUserDocuments(document.ownerUsername, nextList);
    return nextList;
}

export function deleteUserDocument(username: string, documentId: string): PlanDocument[] {
    const nextList = loadUserDocuments(username).filter((item) => item.id !== documentId);
    saveUserDocuments(username, nextList);
    return nextList;
}

export function migrateUserDocuments(oldUsername: string, newUsername: string): PlanDocument[] {
    if (typeof window === "undefined") return [];
    const oldKey = storageKeyForUser(oldUsername);
    const newKey = storageKeyForUser(newUsername);
    const docs = loadUserDocuments(oldUsername).map((doc) => ({
        ...doc,
        ownerUsername: newUsername,
    }));
    saveUserDocuments(newUsername, docs);
    if (oldKey !== newKey) {
        window.localStorage.removeItem(oldKey);
    }
    return docs;
}

export function deleteAllUserDocuments(username: string): string[] {
    if (typeof window === "undefined") return [];
    const existingIds = loadUserDocuments(username).map((doc) => doc.id);
    window.localStorage.removeItem(storageKeyForUser(username));
    return existingIds;
}