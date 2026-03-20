import { describe, expect, it } from "vitest";
import { MASSED_PRACTICE_MIN_PROBLEMS } from "../shared/index.js";
import {
	type MassedPracticeState,
	createMassedPracticeBlock,
	initMassedPractice,
	recordMassedPracticeDraw,
	shouldCarryOver,
} from "./massed-practice.js";

describe("initMassedPractice", () => {
	it("creates inactive massed practice state", () => {
		const state = initMassedPractice();
		expect(state.active).toBe(false);
		expect(state.remaining).toBe(0);
		expect(state.drawCount).toBe(0);
		expect(state.recentDrawCount).toBe(0);
	});
});

describe("createMassedPracticeBlock", () => {
	it("activates a massed practice block with min problems", () => {
		const state = createMassedPracticeBlock();
		expect(state.active).toBe(true);
		expect(state.remaining).toBe(MASSED_PRACTICE_MIN_PROBLEMS);
		expect(state.drawCount).toBe(0);
		expect(state.recentDrawCount).toBe(0);
	});

	it("accepts custom problem count", () => {
		const state = createMassedPracticeBlock(12);
		expect(state.remaining).toBe(12);
	});
});

describe("recordMassedPracticeDraw", () => {
	it("decrements remaining count", () => {
		const state = createMassedPracticeBlock();
		const updated = recordMassedPracticeDraw(state);
		expect(updated.remaining).toBe(MASSED_PRACTICE_MIN_PROBLEMS - 1);
	});

	it("increments draw count", () => {
		const state = createMassedPracticeBlock();
		const updated = recordMassedPracticeDraw(state);
		expect(updated.drawCount).toBe(1);
	});

	it("deactivates when remaining reaches 0", () => {
		let state = createMassedPracticeBlock(2);
		state = recordMassedPracticeDraw(state);
		expect(state.active).toBe(true);
		expect(state.remaining).toBe(1);

		state = recordMassedPracticeDraw(state);
		expect(state.active).toBe(false);
		expect(state.remaining).toBe(0);
	});

	it("resets 5-draw window tracking after 5 draws", () => {
		let state = createMassedPracticeBlock(10);
		for (let i = 0; i < 5; i++) {
			state = recordMassedPracticeDraw(state);
		}
		// After 5 draws, recentDrawCount should have reset
		expect(state.recentDrawCount).toBe(0);
	});
});

describe("shouldCarryOver", () => {
	it("returns true if block is active and has remaining problems", () => {
		const state = createMassedPracticeBlock();
		expect(shouldCarryOver(state)).toBe(true);
	});

	it("returns false if block is inactive", () => {
		const state = initMassedPractice();
		expect(shouldCarryOver(state)).toBe(false);
	});

	it("returns false if remaining is 0", () => {
		const state: MassedPracticeState = {
			active: true,
			remaining: 0,
			drawCount: 8,
			recentDrawCount: 0,
		};
		expect(shouldCarryOver(state)).toBe(false);
	});
});
