/**
 * Error Classification (TASK-030)
 *
 * Heuristics for classifying incorrect answers:
 * - FACT: wrong answer within ±2 of correct
 * - COMPONENT: systematic wrong answer pattern (placeholder — needs history)
 * - STRATEGY: wrong answer not close and not systematic
 * - WONT_DO: timeout with no input activity
 * - STRUGGLE_TIMEOUT: timeout with keypress activity
 */

import { ErrorType } from "../shared/index.js";

export interface ClassificationInput {
	correctAnswer: number;
	submittedAnswer: number | null;
	wasTimeout: boolean;
	hadInputActivity: boolean;
}

/**
 * Classify an incorrect answer.
 * Returns null for correct answers.
 */
export function classifyError(input: ClassificationInput): ErrorType | null {
	// Timeouts
	if (input.wasTimeout) {
		return input.hadInputActivity ? ErrorType.STRUGGLE_TIMEOUT : ErrorType.WONT_DO;
	}

	// No submitted answer (shouldn't happen if not timeout, but handle gracefully)
	if (input.submittedAnswer === null) {
		return ErrorType.WONT_DO;
	}

	// Fact error: within ±2 of correct
	const diff = Math.abs(input.submittedAnswer - input.correctAnswer);
	if (diff <= 2) {
		return ErrorType.FACT;
	}

	// Strategy error: not close (component detection needs historical data)
	return ErrorType.STRATEGY;
}
