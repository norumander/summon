/**
 * Mastery Computation and Tier Advancement (DI-4)
 *
 * Implements the compound mastery gate:
 * 1. Rolling accuracy gate: ≥85% on last 20 problems of current tier (cross-session)
 * 2. Run star threshold: star count ≥ configured threshold in a single completed run
 *
 * Both conditions must be met. The rolling window is the source of truth.
 *
 * Also implements regression detection:
 * - Accuracy < 70% on 10 consecutive problems of a mastered tier triggers a flag.
 */

import {
	MASTERY_ACCURACY_THRESHOLD,
	MASTERY_WINDOW_SIZE,
	REGRESSION_ACCURACY_THRESHOLD,
	REGRESSION_PROBLEM_COUNT,
	type Tier,
	type TierMasteryState,
} from "../shared/index.js";

/** Result of a tier unlock check. */
export interface TierUnlockResult {
	unlocked: boolean;
	reason: string;
	accuracy: number;
	starsEarned: number;
	starThreshold: number;
}

/** Star gate input. */
export interface StarGateInput {
	starsEarned: number;
	starThreshold: number;
}

/**
 * Compute the rolling accuracy on the last MASTERY_WINDOW_SIZE entries.
 * Returns a value between 0 and 1.
 */
export function computeRollingAccuracy(window: boolean[]): number {
	if (window.length === 0) return 0;

	const relevantEntries = window.slice(-MASTERY_WINDOW_SIZE);
	const correct = relevantEntries.filter(Boolean).length;
	return correct / relevantEntries.length;
}

/**
 * Append a result to the accuracy window.
 * Trims the window to prevent unbounded growth.
 */
export function updateAccuracyWindow(
	state: TierMasteryState,
	isCorrect: boolean,
): TierMasteryState {
	const maxBuffer = MASTERY_WINDOW_SIZE + 10;
	const newWindow = [...state.accuracyWindow, isCorrect];

	// Trim if exceeding buffer
	const trimmed = newWindow.length > maxBuffer ? newWindow.slice(-maxBuffer) : newWindow;

	return {
		...state,
		accuracyWindow: trimmed,
	};
}

/**
 * Check if a tier should unlock (DI-4 compound mastery gate).
 *
 * Both conditions must be met:
 * 1. Rolling accuracy ≥ 85% on last 20 problems of the tier
 * 2. Stars earned ≥ star threshold in the current run
 *
 * Additionally:
 * - Window must have at least MASTERY_WINDOW_SIZE entries
 * - Tier must not already be mastered
 */
export function checkTierUnlock(
	state: TierMasteryState,
	_tier: Tier,
	starGate: StarGateInput,
): TierUnlockResult {
	const { starsEarned, starThreshold } = starGate;

	// Already mastered — no re-unlock
	if (state.isMastered) {
		return {
			unlocked: false,
			reason: "already mastered",
			accuracy: computeRollingAccuracy(state.accuracyWindow),
			starsEarned,
			starThreshold,
		};
	}

	// Insufficient data
	if (state.accuracyWindow.length < MASTERY_WINDOW_SIZE) {
		return {
			unlocked: false,
			reason: `insufficient data (${state.accuracyWindow.length}/${MASTERY_WINDOW_SIZE} problems)`,
			accuracy: computeRollingAccuracy(state.accuracyWindow),
			starsEarned,
			starThreshold,
		};
	}

	const accuracy = computeRollingAccuracy(state.accuracyWindow);

	// Gate 1: Rolling accuracy
	if (accuracy < MASTERY_ACCURACY_THRESHOLD) {
		return {
			unlocked: false,
			reason: `accuracy below threshold (${(accuracy * 100).toFixed(0)}% < ${MASTERY_ACCURACY_THRESHOLD * 100}%)`,
			accuracy,
			starsEarned,
			starThreshold,
		};
	}

	// Gate 2: Star threshold
	if (starsEarned < starThreshold) {
		return {
			unlocked: false,
			reason: `star threshold not met (${starsEarned} < ${starThreshold})`,
			accuracy,
			starsEarned,
			starThreshold,
		};
	}

	// Both gates met
	return {
		unlocked: true,
		reason: "both gates met",
		accuracy,
		starsEarned,
		starThreshold,
	};
}

/**
 * Check if a mastered tier is regressing.
 *
 * Regression is detected when accuracy on the last REGRESSION_PROBLEM_COUNT
 * consecutive problems drops below REGRESSION_ACCURACY_THRESHOLD.
 *
 * @param recentResults - The most recent results for this tier (true = correct)
 */
export function checkRegression(recentResults: boolean[]): boolean {
	if (recentResults.length < REGRESSION_PROBLEM_COUNT) return false;

	const lastN = recentResults.slice(-REGRESSION_PROBLEM_COUNT);
	const correct = lastN.filter(Boolean).length;
	const accuracy = correct / REGRESSION_PROBLEM_COUNT;

	return accuracy < REGRESSION_ACCURACY_THRESHOLD;
}
