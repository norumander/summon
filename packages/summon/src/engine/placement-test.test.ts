import { describe, expect, it } from "vitest";
import { Tier } from "../shared/index.js";
import {
	PASS_THRESHOLD,
	PROBLEMS_PER_TIER,
	createPlacementTest,
	generatePlacementProblem,
	getPlacementResults,
	submitPlacementAnswer,
} from "./placement-test.js";

describe("placement-test", () => {
	it("initializes at Tier 1 with clean state", () => {
		const state = createPlacementTest();
		expect(state.currentTier).toBe(Tier.ADDITION_BASIC);
		expect(state.problemIndex).toBe(0);
		expect(state.correctCount).toBe(0);
		expect(state.isComplete).toBe(false);
		expect(state.results.size).toBe(0);
	});

	it("generates a problem for the current tier", () => {
		const state = createPlacementTest();
		const problem = generatePlacementProblem(state);
		expect(problem.tier).toBe(Tier.ADDITION_BASIC);
		expect(problem.correctAnswer).toBeGreaterThanOrEqual(0);
	});

	it("does not repeat problems within a tier", () => {
		let state = createPlacementTest();
		const ids = new Set<string>();
		for (let i = 0; i < PROBLEMS_PER_TIER; i++) {
			const problem = generatePlacementProblem(state);
			expect(ids.has(problem.problemId)).toBe(false);
			ids.add(problem.problemId);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer);
		}
	});

	it("advances to next tier when passing (3/4 correct)", () => {
		let state = createPlacementTest();
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			const answer = i < 3 ? problem.correctAnswer : problem.correctAnswer + 1;
			state = submitPlacementAnswer(state, problem, answer);
		}

		expect(state.results.get(Tier.ADDITION_BASIC)).toBe(true);
		expect(state.currentTier).toBe(Tier.ADDITION_ADVANCED);
		expect(state.problemIndex).toBe(0);
		expect(state.correctCount).toBe(0);
		expect(state.isComplete).toBe(false);
	});

	it("stops when failing a tier (2/4 correct)", () => {
		let state = createPlacementTest();
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			const answer = i < 2 ? problem.correctAnswer : problem.correctAnswer + 1;
			state = submitPlacementAnswer(state, problem, answer);
		}

		expect(state.results.get(Tier.ADDITION_BASIC)).toBe(false);
		expect(state.isComplete).toBe(true);
	});

	it("completes after passing all 6 tiers", () => {
		let state = createPlacementTest();
		for (let tier = 1; tier <= 6; tier++) {
			for (let i = 0; i < PROBLEMS_PER_TIER; i++) {
				const problem = generatePlacementProblem(state);
				state = submitPlacementAnswer(state, problem, problem.correctAnswer);
			}
		}

		expect(state.isComplete).toBe(true);
		expect(state.results.size).toBe(6);
		for (const passed of state.results.values()) {
			expect(passed).toBe(true);
		}
	});

	it("getPlacementResults returns correct passed tiers", () => {
		let state = createPlacementTest();
		// Pass Tier 1
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer);
		}
		// Fail Tier 2
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer + 1);
		}

		const results = getPlacementResults(state);
		expect(results.passedTiers).toEqual([Tier.ADDITION_BASIC]);
		expect(results.highestTierPassed).toBe(Tier.ADDITION_BASIC);
	});

	it("getPlacementResults returns empty when failing Tier 1", () => {
		let state = createPlacementTest();
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer + 1);
		}

		const results = getPlacementResults(state);
		expect(results.passedTiers).toEqual([]);
		expect(results.highestTierPassed).toBeNull();
	});

	it("constants are correct", () => {
		expect(PROBLEMS_PER_TIER).toBe(4);
		expect(PASS_THRESHOLD).toBe(3);
	});
});
