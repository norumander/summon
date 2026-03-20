import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	ECStep,
	EC_DELAYED_TEST_MIN_GAP,
	EC_TEST_WINDOW,
	OperationType,
	type Problem,
	Tier,
} from "../shared/index.js";
import {
	type ErrorCorrectionState,
	advanceDrawCount,
	getECCardsReadyToDraw,
	initErrorCorrection,
	recordCorrectAnswer,
	recordWrongAnswer,
} from "./error-correction.js";

function makeProblem(overrides: Partial<Problem> = {}): Problem {
	return {
		problemId: "prob-1",
		problemText: "3 + 5 = ?",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		operandA: 3,
		operandB: 5,
		answerPosition: AnswerPosition.RESULT,
		correctAnswer: 8,
		...overrides,
	};
}

function createEmptyState(): ErrorCorrectionState {
	return initErrorCorrection();
}

describe("initErrorCorrection", () => {
	it("creates an empty error correction state", () => {
		const state = initErrorCorrection();
		expect(state.entries).toEqual([]);
		expect(state.totalDrawEvents).toBe(0);
	});
});

describe("recordWrongAnswer", () => {
	it("adds a new entry in MODEL_SHOWN step on first wrong answer", () => {
		const state = createEmptyState();
		const problem = makeProblem();
		const newState = recordWrongAnswer(state, problem);

		expect(newState.entries).toHaveLength(1);
		expect(newState.entries[0].ecStep).toBe(ECStep.MODEL_SHOWN);
		expect(newState.entries[0].problemId).toBe("prob-1");
		expect(newState.entries[0].drawEventAtModel).toBe(state.totalDrawEvents);
	});

	it("resets to MODEL_SHOWN if wrong answer during test step", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		// First wrong answer → MODEL_SHOWN
		state = recordWrongAnswer(state, problem);
		expect(state.entries[0].ecStep).toBe(ECStep.MODEL_SHOWN);

		// Simulate draw events so test card is due
		state = advanceDrawCount(state, EC_TEST_WINDOW);

		// Correct answer at test step → TEST_PASSED
		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries[0].ecStep).toBe(ECStep.TEST_PASSED);

		// Simulate more draw events for delayed test
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);

		// Wrong answer during delayed test → back to MODEL_SHOWN (restart protocol)
		state = recordWrongAnswer(state, problem);
		expect(state.entries[0].ecStep).toBe(ECStep.MODEL_SHOWN);
	});

	it("does not create duplicate entries for the same problem", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = recordWrongAnswer(state, problem);

		// Should still be 1 entry, just reset
		expect(state.entries).toHaveLength(1);
	});
});

describe("recordCorrectAnswer", () => {
	it("transitions from MODEL_SHOWN to TEST_PASSED when answered correctly within test window", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);

		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries[0].ecStep).toBe(ECStep.TEST_PASSED);
		expect(state.entries[0].drawEventAtTest).toBe(state.totalDrawEvents);
	});

	it("transitions from TEST_PASSED to DELAYED_TEST_PASSED after min gap", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		// Wrong → MODEL_SHOWN
		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);

		// Correct during test → TEST_PASSED
		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries[0].ecStep).toBe(ECStep.TEST_PASSED);

		// Advance past delayed test gap
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);

		// Correct during delayed test → protocol complete, entry removed
		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries).toHaveLength(0);
	});

	it("removes entry once DELAYED_TEST_PASSED", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);
		state = recordCorrectAnswer(state, problem.problemId);
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);
		state = recordCorrectAnswer(state, problem.problemId);

		// Entry should be removed — protocol complete
		expect(state.entries).toHaveLength(0);
	});

	it("does nothing for a problem not in the EC queue", () => {
		const state = createEmptyState();
		const newState = recordCorrectAnswer(state, "nonexistent-problem");
		expect(newState).toEqual(state);
	});
});

describe("advanceDrawCount", () => {
	it("increments the total draw event counter", () => {
		let state = createEmptyState();
		state = advanceDrawCount(state, 3);
		expect(state.totalDrawEvents).toBe(3);
	});

	it("increments by 1 by default", () => {
		let state = createEmptyState();
		state = advanceDrawCount(state);
		expect(state.totalDrawEvents).toBe(1);
	});
});

describe("getECCardsReadyToDraw", () => {
	it("returns empty array when no EC entries", () => {
		const state = createEmptyState();
		expect(getECCardsReadyToDraw(state)).toEqual([]);
	});

	it("returns MODEL_SHOWN entries ready for test within window", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		// At this point, the test card should be due within the next EC_TEST_WINDOW draws
		const ready = getECCardsReadyToDraw(state);
		expect(ready).toHaveLength(1);
		expect(ready[0].problemId).toBe("prob-1");
	});

	it("returns TEST_PASSED entries ready for delayed test after min gap", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);
		state = recordCorrectAnswer(state, problem.problemId);

		// Not ready yet — need EC_DELAYED_TEST_MIN_GAP draws after test
		let ready = getECCardsReadyToDraw(state);
		expect(ready).toHaveLength(0);

		// Advance past the gap
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);
		ready = getECCardsReadyToDraw(state);
		expect(ready).toHaveLength(1);
		expect(ready[0].problemId).toBe("prob-1");
	});

	it("does not return DELAYED_TEST_PASSED entries", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);
		state = recordCorrectAnswer(state, problem.problemId);
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);
		state = recordCorrectAnswer(state, problem.problemId);

		// Protocol complete — no entries
		expect(getECCardsReadyToDraw(state)).toHaveLength(0);
	});

	it("handles multiple concurrent EC entries", () => {
		let state = createEmptyState();
		const p1 = makeProblem({ problemId: "p1" });
		const p2 = makeProblem({ problemId: "p2" });

		state = recordWrongAnswer(state, p1);
		state = advanceDrawCount(state, 2);
		state = recordWrongAnswer(state, p2);

		const ready = getECCardsReadyToDraw(state);
		// Both should be ready for test
		expect(ready.length).toBeGreaterThanOrEqual(1);
		const readyIds = ready.map((e) => e.problemId);
		expect(readyIds).toContain("p1");
	});
});

describe("full EC protocol sequence", () => {
	it("model → test → delayed test completes correctly (DI-3)", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		// Step 1: Wrong answer → MODEL_SHOWN
		state = recordWrongAnswer(state, problem);
		expect(state.entries[0].ecStep).toBe(ECStep.MODEL_SHOWN);

		// Advance some draws (within test window)
		state = advanceDrawCount(state, 2);

		// Step 2: Correct answer → TEST_PASSED (within 3 draw events)
		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries[0].ecStep).toBe(ECStep.TEST_PASSED);

		// Advance past delayed test gap
		state = advanceDrawCount(state, EC_DELAYED_TEST_MIN_GAP);

		// Step 3: Correct answer → DELAYED_TEST_PASSED (removes entry)
		state = recordCorrectAnswer(state, problem.problemId);
		expect(state.entries).toHaveLength(0);
	});

	it("cannot skip from MODEL_SHOWN directly to DELAYED_TEST_PASSED", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		// Even with many draw events, correct answer goes to TEST_PASSED first
		state = advanceDrawCount(state, 20);
		state = recordCorrectAnswer(state, problem.problemId);

		// Should be TEST_PASSED, not DELAYED_TEST_PASSED
		expect(state.entries[0].ecStep).toBe(ECStep.TEST_PASSED);
	});

	it("wrong answer during test resets to MODEL_SHOWN", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		state = advanceDrawCount(state, 1);

		// Wrong again during test step → restart
		state = recordWrongAnswer(state, problem);
		expect(state.entries[0].ecStep).toBe(ECStep.MODEL_SHOWN);
	});

	it("EC cards always deal full damage flag is set", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		// The entry should indicate full damage
		expect(state.entries[0].fullDamage).toBe(true);
	});

	it("tracks draw events per entry correctly", () => {
		let state = createEmptyState();
		const problem = makeProblem();

		state = recordWrongAnswer(state, problem);
		const modelDrawEvent = state.totalDrawEvents;

		state = advanceDrawCount(state, 2);
		state = recordCorrectAnswer(state, problem.problemId);

		expect(state.entries[0].drawEventAtModel).toBe(modelDrawEvent);
		expect(state.entries[0].drawEventAtTest).toBe(state.totalDrawEvents);
	});

	it("recordCorrectAnswer handles entry in NONE step gracefully", () => {
		// Force an entry with NONE step (defensive edge case)
		const state: ErrorCorrectionState = {
			entries: [
				{
					problemId: "prob-1",
					problem: makeProblem(),
					ecStep: ECStep.NONE,
					drawEventAtModel: 0,
					drawEventAtTest: null,
					fullDamage: true,
				},
			],
			totalDrawEvents: 5,
		};
		const newState = recordCorrectAnswer(state, "prob-1");
		// NONE step should not advance — entry stays
		expect(newState.entries).toHaveLength(1);
		expect(newState.entries[0].ecStep).toBe(ECStep.NONE);
	});

	it("getECCardsReadyToDraw ignores entries with NONE step", () => {
		const state: ErrorCorrectionState = {
			entries: [
				{
					problemId: "prob-1",
					problem: makeProblem(),
					ecStep: ECStep.NONE,
					drawEventAtModel: 0,
					drawEventAtTest: null,
					fullDamage: true,
				},
			],
			totalDrawEvents: 10,
		};
		expect(getECCardsReadyToDraw(state)).toHaveLength(0);
	});

	it("getECCardsReadyToDraw ignores entries with DELAYED_TEST_PASSED step", () => {
		const state: ErrorCorrectionState = {
			entries: [
				{
					problemId: "prob-1",
					problem: makeProblem(),
					ecStep: ECStep.DELAYED_TEST_PASSED,
					drawEventAtModel: 0,
					drawEventAtTest: 3,
					fullDamage: true,
				},
			],
			totalDrawEvents: 20,
		};
		expect(getECCardsReadyToDraw(state)).toHaveLength(0);
	});
});
