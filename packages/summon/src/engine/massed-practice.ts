/**
 * Massed Practice Block Management
 *
 * When a new tier unlocks, a concentrated block of minimum 8 problems triggers.
 * The draw floor guarantees at least 2 of every 5 draws are massed practice.
 * The block may span multiple encounters but must complete within the session.
 * Incomplete blocks carry over at highest priority to the next session.
 */

import { MASSED_PRACTICE_MIN_PROBLEMS } from "../shared/index.js";

/** State for the massed practice system. */
export interface MassedPracticeState {
	/** Whether a massed practice block is currently active */
	active: boolean;
	/** Remaining problems in the current block */
	remaining: number;
	/** Total massed practice draws in the current 5-draw window */
	drawCount: number;
	/** Total draws in the current 5-draw window (for floor enforcement) */
	recentDrawCount: number;
}

/** Create initial (inactive) massed practice state. */
export function initMassedPractice(): MassedPracticeState {
	return {
		active: false,
		remaining: 0,
		drawCount: 0,
		recentDrawCount: 0,
	};
}

/** Create a new massed practice block (triggered on tier unlock). */
export function createMassedPracticeBlock(
	count = MASSED_PRACTICE_MIN_PROBLEMS,
): MassedPracticeState {
	return {
		active: true,
		remaining: count,
		drawCount: 0,
		recentDrawCount: 0,
	};
}

/** Record that a massed practice problem was drawn. */
export function recordMassedPracticeDraw(state: MassedPracticeState): MassedPracticeState {
	const newRemaining = state.remaining - 1;
	const newDrawCount = state.drawCount + 1;
	const newRecentDrawCount = state.recentDrawCount + 1;

	// Reset 5-draw window
	const windowComplete = newRecentDrawCount >= 5;

	return {
		active: newRemaining > 0,
		remaining: Math.max(0, newRemaining),
		drawCount: windowComplete ? 0 : newDrawCount,
		recentDrawCount: windowComplete ? 0 : newRecentDrawCount,
	};
}

/**
 * Check if an incomplete massed practice block should carry over to the next session.
 * Returns true if the block is active and has remaining problems.
 */
export function shouldCarryOver(state: MassedPracticeState): boolean {
	return state.active && state.remaining > 0;
}
