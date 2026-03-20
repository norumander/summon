/**
 * Error Correction State Machine (DI-3)
 *
 * Implements the three-step protocol: model → test → delayed test.
 * This sequence cannot be shortened, skipped, or reordered.
 *
 * Pure functions — takes state in, returns new state out.
 */

import { ECStep, EC_DELAYED_TEST_MIN_GAP, type Problem } from "../shared/index.js";

/** A single error correction entry tracking one problem through the protocol. */
export interface ErrorCorrectionEntry {
	/** The problem being corrected */
	problemId: string;
	/** The full problem for re-drawing */
	problem: Problem;
	/** Current step in the protocol */
	ecStep: ECStep;
	/** Total draw event count when the model was shown */
	drawEventAtModel: number;
	/** Total draw event count when the test step was passed (null if not yet passed) */
	drawEventAtTest: number | null;
	/** EC cards always deal full damage regardless of shape matching */
	fullDamage: true;
}

/** The full error correction queue state. */
export interface ErrorCorrectionState {
	/** All active EC entries */
	entries: ErrorCorrectionEntry[];
	/** Running count of card-draw events in the session */
	totalDrawEvents: number;
}

/** Create an empty error correction state. */
export function initErrorCorrection(): ErrorCorrectionState {
	return {
		entries: [],
		totalDrawEvents: 0,
	};
}

/**
 * Record a wrong answer — enters the problem into the EC queue at MODEL_SHOWN,
 * or resets an existing entry back to MODEL_SHOWN if it was already in the queue.
 */
export function recordWrongAnswer(
	state: ErrorCorrectionState,
	problem: Problem,
): ErrorCorrectionState {
	const existingIndex = state.entries.findIndex((e) => e.problemId === problem.problemId);

	const entry: ErrorCorrectionEntry = {
		problemId: problem.problemId,
		problem,
		ecStep: ECStep.MODEL_SHOWN,
		drawEventAtModel: state.totalDrawEvents,
		drawEventAtTest: null,
		fullDamage: true,
	};

	const newEntries = [...state.entries];

	if (existingIndex >= 0) {
		// Reset existing entry back to MODEL_SHOWN (wrong answer during test or delayed test)
		newEntries[existingIndex] = entry;
	} else {
		// New entry
		newEntries.push(entry);
	}

	return {
		...state,
		entries: newEntries,
	};
}

/**
 * Record a correct answer for a problem in the EC queue.
 * Advances the protocol: MODEL_SHOWN → TEST_PASSED → DELAYED_TEST_PASSED (removes entry).
 */
export function recordCorrectAnswer(
	state: ErrorCorrectionState,
	problemId: string,
): ErrorCorrectionState {
	const existingIndex = state.entries.findIndex((e) => e.problemId === problemId);

	if (existingIndex < 0) {
		// Problem not in EC queue — nothing to do
		return state;
	}

	const entry = state.entries[existingIndex];
	const newEntries = [...state.entries];

	switch (entry.ecStep) {
		case ECStep.MODEL_SHOWN: {
			// Correct during test step → advance to TEST_PASSED
			newEntries[existingIndex] = {
				...entry,
				ecStep: ECStep.TEST_PASSED,
				drawEventAtTest: state.totalDrawEvents,
			};
			break;
		}
		case ECStep.TEST_PASSED: {
			// Correct during delayed test → protocol complete, remove entry
			newEntries.splice(existingIndex, 1);
			break;
		}
		case ECStep.DELAYED_TEST_PASSED:
		case ECStep.NONE: {
			// Should not happen, but handle gracefully
			break;
		}
	}

	return {
		...state,
		entries: newEntries,
	};
}

/**
 * Advance the draw event counter.
 * Called each time a card is drawn to fill a hand slot.
 */
export function advanceDrawCount(state: ErrorCorrectionState, count = 1): ErrorCorrectionState {
	return {
		...state,
		totalDrawEvents: state.totalDrawEvents + count,
	};
}

/**
 * Get EC entries that are ready to be drawn (i.e., their next step is due).
 *
 * - MODEL_SHOWN entries are always ready (test card should appear within EC_TEST_WINDOW draws)
 * - TEST_PASSED entries are ready only after EC_DELAYED_TEST_MIN_GAP draws have passed since the test
 */
export function getECCardsReadyToDraw(state: ErrorCorrectionState): ErrorCorrectionEntry[] {
	return state.entries.filter((entry) => {
		switch (entry.ecStep) {
			case ECStep.MODEL_SHOWN:
				// Test card is always ready — the draw algorithm is responsible for
				// presenting it within EC_TEST_WINDOW draws
				return true;
			case ECStep.TEST_PASSED: {
				// Delayed test is ready only after the minimum gap
				if (entry.drawEventAtTest === null) return false;
				const drawsSinceTest = state.totalDrawEvents - entry.drawEventAtTest;
				return drawsSinceTest >= EC_DELAYED_TEST_MIN_GAP;
			}
			default:
				return false;
		}
	});
}
