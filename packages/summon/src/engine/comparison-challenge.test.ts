import { describe, expect, it } from "vitest";
import {
	type ComparisonChallenge,
	checkComparison,
	computeDifficulty,
	generateComparison,
	getMatchingCardIndices,
} from "./comparison-challenge.js";

describe("generateComparison", () => {
	it("generates a comparison within the answer range", () => {
		for (let i = 0; i < 50; i++) {
			const challenge = generateComparison(0, 10);
			expect(challenge.targetNumber).toBeGreaterThanOrEqual(0);
			expect(challenge.targetNumber).toBeLessThanOrEqual(10);
			expect(["greater", "less", "equal"]).toContain(challenge.operator);
			expect(challenge.displayText).toBeDefined();
		}
	});

	it("produces kid-friendly display text", () => {
		const challenge = generateComparison(0, 10);
		expect(challenge.displayText).toMatch(/^(Bigger than|Smaller than|Equal to) \d+$/);
	});

	it("guarantees at least one hand answer satisfies the challenge", () => {
		const handAnswers = [3, 8, 5, 10, 2];
		for (let i = 0; i < 100; i++) {
			const challenge = generateComparison(0, 18, handAnswers);
			const matching = handAnswers.filter((a) => checkComparison(a, challenge));
			expect(matching.length).toBeGreaterThanOrEqual(1);
		}
	});

	it("works with a single-answer hand", () => {
		for (let i = 0; i < 50; i++) {
			const challenge = generateComparison(0, 10, [5]);
			expect(checkComparison(5, challenge)).toBe(true);
		}
	});
});

describe("checkComparison", () => {
	it("greater: returns true when answer > target", () => {
		const challenge: ComparisonChallenge = {
			targetNumber: 5,
			operator: "greater",
			displayText: "Bigger than 5",
		};
		expect(checkComparison(6, challenge)).toBe(true);
		expect(checkComparison(5, challenge)).toBe(false);
		expect(checkComparison(4, challenge)).toBe(false);
	});

	it("less: returns true when answer < target", () => {
		const challenge: ComparisonChallenge = {
			targetNumber: 5,
			operator: "less",
			displayText: "Smaller than 5",
		};
		expect(checkComparison(4, challenge)).toBe(true);
		expect(checkComparison(5, challenge)).toBe(false);
		expect(checkComparison(6, challenge)).toBe(false);
	});

	it("equal: returns true when answer === target", () => {
		const challenge: ComparisonChallenge = {
			targetNumber: 5,
			operator: "equal",
			displayText: "Equal to 5",
		};
		expect(checkComparison(5, challenge)).toBe(true);
		expect(checkComparison(4, challenge)).toBe(false);
	});
});

describe("computeDifficulty", () => {
	it("returns easy with fewer than 3 data points", () => {
		expect(computeDifficulty([])).toBe("easy");
		expect(computeDifficulty([true])).toBe("easy");
		expect(computeDifficulty([true, false])).toBe("easy");
	});

	it("returns easy when match rate < 40%", () => {
		// 2/10 = 20%
		const matches = [true, true, false, false, false, false, false, false, false, false];
		expect(computeDifficulty(matches)).toBe("easy");
	});

	it("returns medium when match rate 40-70%", () => {
		// 5/10 = 50%
		const matches = [true, true, true, true, true, false, false, false, false, false];
		expect(computeDifficulty(matches)).toBe("medium");
	});

	it("returns hard when match rate > 70%", () => {
		// 8/10 = 80%
		const matches = [true, true, true, true, true, true, true, true, false, false];
		expect(computeDifficulty(matches)).toBe("hard");
	});

	it("uses last N entries only", () => {
		// Old data is bad, recent is great
		const matches = [
			false,
			false,
			false,
			false,
			false,
			true,
			true,
			true,
			true,
			true,
			true,
			true,
			true,
		];
		expect(computeDifficulty(matches)).toBe("hard");
	});
});

describe("getMatchingCardIndices", () => {
	it("returns indices of cards that satisfy the comparison", () => {
		const challenge: ComparisonChallenge = {
			targetNumber: 5,
			operator: "greater",
			displayText: "Bigger than 5",
		};
		const answers = [3, 8, 5, 10, 2];
		expect(getMatchingCardIndices(answers, challenge)).toEqual([1, 3]);
	});

	it("returns empty array when no cards match", () => {
		const challenge: ComparisonChallenge = {
			targetNumber: 20,
			operator: "greater",
			displayText: "Bigger than 20",
		};
		const answers = [3, 8, 5, 10, 2];
		expect(getMatchingCardIndices(answers, challenge)).toEqual([]);
	});
});
