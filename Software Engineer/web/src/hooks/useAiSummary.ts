"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchAiSummary, type AiSummaryResponse } from "@/lib/api";
import type { ExploreResponse, HouseholdPlan } from "@/lib/types";

const summaryCache = new Map<string, AiSummaryResponse>();

function buildCacheKey(plan: HouseholdPlan, exploration: ExploreResponse): string {
    const topIds = exploration.results.slice(0, 3).map((item) => item.option.id).join(",");
    return JSON.stringify({
        plan,
        num: exploration.num_scenarios,
        sr: Math.round(exploration.base_metrics.success_rate * 10_000),
        med: Math.round(exploration.base_metrics.median_ending_balance),
        topIds,
    });
}

export function useAiSummary(
    plan: HouseholdPlan,
    explorationData: ExploreResponse | null,
) {
    const [summary, setSummary] = useState<AiSummaryResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [refreshNonce, setRefreshNonce] = useState(0);
    const forceRefreshRef = useRef(false);

    const cacheKey = useMemo(
        () => (explorationData ? buildCacheKey(plan, explorationData) : null),
        [plan, explorationData],
    );

    const regenerate = useCallback(() => {
        forceRefreshRef.current = true;
        setRefreshNonce((prev) => prev + 1);
    }, []);

    useEffect(() => {
        if (!explorationData || !cacheKey) return;

        const shouldBypassCache = forceRefreshRef.current;
        forceRefreshRef.current = false;

        if (!shouldBypassCache) {
            const cached = summaryCache.get(cacheKey);
            if (cached) {
                setSummary(cached);
                setErrorMessage(null);
                setIsLoading(false);
                return;
            }
        }

        const controller = new AbortController();
        const timer = setTimeout(() => {
            setIsLoading(true);
            setErrorMessage(null);

            fetchAiSummary(plan, explorationData, controller.signal)
                .then((data) => {
                    summaryCache.set(cacheKey, data);
                    setSummary(data);
                })
                .catch((err: unknown) => {
                    if (err instanceof DOMException && err.name === "AbortError") return;
                    setErrorMessage(err instanceof Error ? err.message : "Failed to generate summary.");
                })
                .finally(() => {
                    setIsLoading(false);
                });
        }, shouldBypassCache ? 0 : 600);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [cacheKey, explorationData, plan, refreshNonce]);

    return { summary, isLoading, errorMessage, regenerate };
}