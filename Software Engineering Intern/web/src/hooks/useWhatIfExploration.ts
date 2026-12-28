"use client";

import { useEffect, useRef, useState } from "react";
import { runExplore } from "@/lib/api";
import type { ExploreResponse, HouseholdPlan } from "@/lib/types";

const SLIDER_DEBOUNCE_MILLISECONDS = 50;

export interface ExplorationState {
    explorationData: ExploreResponse | null;
    isRefreshing: boolean;
    errorMessage: string | null;
    roundTripMilliseconds: number | null;
}

export function useWhatIfExploration(
    plan: HouseholdPlan | null,
    scenarioCount: number,
    randomSeed: number,
    debounceMilliseconds = SLIDER_DEBOUNCE_MILLISECONDS,
): ExplorationState {
    const [state, setState] = useState<ExplorationState>({
        explorationData: null,
        isRefreshing: false,
        errorMessage: null,
        roundTripMilliseconds: null,
    });

    const latestRequestNumber = useRef(0);
    const activeAbortController = useRef<AbortController | null>(null);
    const hasCompletedInitialLoad = useRef(false);

    useEffect(() => {
        if (!plan) return;

        const waitBeforeSending = hasCompletedInitialLoad.current ? debounceMilliseconds : 0;
        const debounceTimer = window.setTimeout(async () => {
            activeAbortController.current?.abort();
            const abortController = new AbortController();
            activeAbortController.current = abortController;

            const currentRequestNumber = ++latestRequestNumber.current;
            setState((previousState) => ({
                ...previousState,
                isRefreshing: true,
                errorMessage: null,
            }));

            const requestStartTime = performance.now();
            try {
                const response = await runExplore(
                    {
                        plan,
                        num_scenarios: scenarioCount,
                        seed: randomSeed,
                    },
                    abortController.signal,
                );

                if (abortController.signal.aborted || currentRequestNumber !== latestRequestNumber.current) {
                    return;
                }
                hasCompletedInitialLoad.current = true;

                setState({
                    explorationData: response,
                    isRefreshing: false,
                    errorMessage: null,
                    roundTripMilliseconds: Math.round(performance.now() - requestStartTime),
                });
            } catch (errorObject) {
                if (abortController.signal.aborted || currentRequestNumber !== latestRequestNumber.current) {
                    return;
                }
                setState((previousState) => ({
                    ...previousState,
                    isRefreshing: false,
                    errorMessage: errorObject instanceof Error ? errorObject.message : String(errorObject),
                }));
            }
        }, waitBeforeSending);

        return () => {
            window.clearTimeout(debounceTimer);
        };
    }, [plan, scenarioCount, randomSeed, debounceMilliseconds]);

    useEffect(() => {
        return () => {
            activeAbortController.current?.abort();
        };
    }, []);

    return state;
}