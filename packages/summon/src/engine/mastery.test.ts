import { describe, expect, it } from "vitest";
import { MASTERY_WINDOW_SIZE, Tier, type TierMasteryState } from "../shared/index.js";
import {
	checkRegression,
	checkTierUnlock,
	computeRollingAccuracy,
	updateAccuracyWindow,
} from "./mastery.js";

function makeMasteryState(overrides: Partial<TierMasteryState> = {}): TierMasteryState {
	return {
		accuracyWindow: [],
		isMastered: false,
		masteredAt: null,
		regressionFlag: false,
		...overrides,
	};
}

describe("computeRollingAccuracy", () => {
	it("returns 0 for an empty window", () => {
		expect(computeRollingAccuracy([])).toBe(0);
	});

	it("returns 1.0 for all correct", () => {
		expect(computeRollingAccuracy(Array(20).fill(true))).toBe(1.0);
	});

	it("returns 0 for all incorrect", () => {
		expect(computeRollingAccuracy(Array(20).fill(false))).toBe(0);
	});

	it("computes accuracy on last 20 entries only", () => {
		// 25 entries: first 5 wrong, last 20 correct
		const window = [...Array(5).fill(false), ...Array(20).fill(true)];
		expect(computeRollingAccuracy(window)).toBe(1.0);
	});

	it("computes 85% accuracy correctly", () => {
		// 17 correct, 3 incorrect in 20
		const window = [...Array(17).fill(true), ...Array(3).fill(false)];
		expect(computeRollingAccuracy(window)).toBe(0.85);
	});

	it("handles fewer than 20 entries", () => {
		// 8 of 10 correct
		const window = [...Array(8).fill(true), ...Array(2).fill(false)];
		expect(computeRollingAccuracy(window)).toBe(0.8);
	});
});

describe("updateAccuracyWindow", () => {
	it("appends a result to the window", () => {
		const state = makeMasteryState();
		const updated = updateAccuracyWindow(state, true);
		expect(updated.accuracyWindow).toEqual([true]);
	});

	it("keeps the window at MASTERY_WINDOW_SIZE + buffer", () => {
		// Fill beyond window size
		const window = Array(30).fill(true);
		const state = makeMasteryState({ accuracyWindow: window });
		const updated = updateAccuracyWindow(state, false);
		// Should trim to keep a reasonable buffer but not grow unbounded
		expect(updated.accuracyWindow.length).toBeLessThanOrEqual(MASTERY_WINDOW_SIZE + 10);
	});
});

describe("checkTierUnlock (DI-4 compound gate)", () => {
	it("returns false when accuracy is below threshold", () => {
		// 16/20 = 80% < 85%
		const accuracyWindow = [...Array(16).fill(true), ...Array(4).fill(false)];
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 30,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(false);
		expect(result.reason).toContain("accuracy");
	});

	it("returns false when stars are below threshold", () => {
		// 17/20 = 85% accuracy — meets gate
		const accuracyWindow = [...Array(17).fill(true), ...Array(3).fill(false)];
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 20,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(false);
		expect(result.reason).toContain("star");
	});

	it("returns true when BOTH gates are met", () => {
		// 17/20 = 85% accuracy AND stars >= threshold
		const accuracyWindow = [...Array(17).fill(true), ...Array(3).fill(false)];
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 30,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(true);
	});

	it("returns false when accuracy exactly 85% but stars not met", () => {
		const accuracyWindow = [...Array(17).fill(true), ...Array(3).fill(false)];
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 24,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(false);
	});

	it("returns true when accuracy exactly 85% and stars exactly at threshold", () => {
		const accuracyWindow = [...Array(17).fill(true), ...Array(3).fill(false)];
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 25,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(true);
	});

	it("returns false when window has fewer than MASTERY_WINDOW_SIZE entries", () => {
		// Only 10 entries, all correct — not enough data
		const accuracyWindow = Array(10).fill(true);
		const state = makeMasteryState({ accuracyWindow });

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 30,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(false);
		expect(result.reason).toContain("insufficient");
	});

	it("does not unlock an already-mastered tier", () => {
		const accuracyWindow = Array(20).fill(true);
		const state = makeMasteryState({
			accuracyWindow,
			isMastered: true,
			masteredAt: new Date().toISOString(),
		});

		const result = checkTierUnlock(state, Tier.ADDITION_BASIC, {
			starsEarned: 30,
			starThreshold: 25,
		});

		expect(result.unlocked).toBe(false);
		expect(result.reason).toContain("already mastered");
	});
});

describe("checkRegression", () => {
	it("returns false when fewer than REGRESSION_PROBLEM_COUNT recent answers", () => {
		const recentCorrect = Array(5).fill(true);
		expect(checkRegression(recentCorrect)).toBe(false);
	});

	it("returns false when accuracy is above regression threshold", () => {
		// 8/10 = 80% > 70%
		const recent = [...Array(8).fill(true), ...Array(2).fill(false)];
		expect(checkRegression(recent)).toBe(false);
	});

	it("returns true when accuracy drops below 70% on 10 consecutive", () => {
		// 6/10 = 60% < 70%
		const recent = [...Array(6).fill(true), ...Array(4).fill(false)];
		expect(checkRegression(recent)).toBe(true);
	});

	it("returns true when all 10 are incorrect", () => {
		const recent = Array(10).fill(false);
		expect(checkRegression(recent)).toBe(true);
	});

	it("returns false when exactly 70% (threshold is below, not at)", () => {
		// 7/10 = 70% — at threshold, not below
		const recent = [...Array(7).fill(true), ...Array(3).fill(false)];
		expect(checkRegression(recent)).toBe(false);
	});

	it("uses only the last REGRESSION_PROBLEM_COUNT entries", () => {
		// 15 entries: first 5 wrong, last 10 all correct
		const recent = [...Array(5).fill(false), ...Array(10).fill(true)];
		expect(checkRegression(recent)).toBe(false);
	});
});
