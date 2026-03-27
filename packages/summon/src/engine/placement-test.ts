/**
 * Placement Test Engine — adaptive staircase through Tiers 1-6.
 *
 * Pure TypeScript, no React. State in, state out.
 * 4 problems per tier, 3 correct to pass (75%).
 * Stops at first failed tier.
 */

import {
	type AnswerPosition,
	type OperationType,
	type Problem,
	TIER_CONFIGS,
	Tier,
} from "../shared/index.js";

export const PROBLEMS_PER_TIER = 4;
export const PASS_THRESHOLD = 3;

const TIER_ORDER: Tier[] = [
	Tier.ADDITION_BASIC,
	Tier.ADDITION_ADVANCED,
	Tier.MISSING_ADDEND,
	Tier.SUBTRACTION_BASIC,
	Tier.SUBTRACTION_ADVANCED,
	Tier.MIXED,
];

export interface PlacementTestState {
	currentTier: Tier;
	problemIndex: number;
	correctCount: number;
	results: Map<Tier, boolean>;
	isComplete: boolean;
	usedProblemIds: Set<string>;
}

export interface PlacementResults {
	passedTiers: Tier[];
	highestTierPassed: Tier | null;
}

export function createPlacementTest(): PlacementTestState {
	return {
		currentTier: Tier.ADDITION_BASIC,
		problemIndex: 0,
		correctCount: 0,
		results: new Map(),
		isComplete: false,
		usedProblemIds: new Set(),
	};
}

/**
 * Generate a problem for the current placement tier.
 * Simplified — no EC, no SRS, no draw priority.
 */
export function generatePlacementProblem(state: PlacementTestState): Problem {
	const config = TIER_CONFIGS[state.currentTier];
	let operandA: number;
	let operandB: number;
	let correctAnswer: number;
	let problemText: string;
	let problemId: string;

	let attempts = 0;
	do {
		operandA = randInt(config.minOperandA, config.maxOperandA);
		operandB = randInt(config.minOperandB, config.maxOperandB);

		switch (state.currentTier) {
			case Tier.ADDITION_BASIC:
				if (operandA + operandB > 10) {
					operandB = randInt(
						config.minOperandB,
						Math.max(config.minOperandB, 10 - operandA),
					);
				}
				correctAnswer = operandA + operandB;
				problemText = `${operandA} + ${operandB}`;
				break;

			case Tier.ADDITION_ADVANCED:
				if (operandA + operandB < 11) {
					operandB = randInt(
						Math.max(config.minOperandB, 11 - operandA),
						config.maxOperandB,
					);
				}
				if (operandA + operandB > 18) {
					operandB = randInt(
						config.minOperandB,
						Math.max(config.minOperandB, 18 - operandA),
					);
				}
				correctAnswer = operandA + operandB;
				problemText = `${operandA} + ${operandB}`;
				break;

			case Tier.MISSING_ADDEND:
				if (operandA + operandB > 20) {
					operandB = randInt(
						config.minOperandB,
						Math.max(config.minOperandB, 20 - operandA),
					);
				}
				correctAnswer = operandA;
				problemText = `? + ${operandB} = ${operandA + operandB}`;
				break;

			case Tier.SUBTRACTION_BASIC:
				if (operandA < operandB)
					[operandA, operandB] = [operandB, operandA];
				if (operandA - operandB > 10)
					operandB = operandA - randInt(1, 10);
				correctAnswer = operandA - operandB;
				problemText = `${operandA} - ${operandB}`;
				break;

			case Tier.SUBTRACTION_ADVANCED:
				operandA = randInt(11, 18);
				operandB = randInt(
					config.minOperandB,
					Math.min(config.maxOperandB, operandA - 2),
				);
				correctAnswer = operandA - operandB;
				problemText = `${operandA} - ${operandB}`;
				break;

			case Tier.MIXED: {
				const isAdd = Math.random() < 0.5;
				if (isAdd) {
					correctAnswer = operandA + operandB;
					problemText = `${operandA} + ${operandB}`;
				} else {
					if (operandA < operandB)
						[operandA, operandB] = [operandB, operandA];
					correctAnswer = operandA - operandB;
					problemText = `${operandA} - ${operandB}`;
				}
				break;
			}

			default:
				correctAnswer = operandA + operandB;
				problemText = `${operandA} + ${operandB}`;
		}

		problemId = `placement-${state.currentTier}-${operandA}-${operandB}`;
		attempts++;
	} while (state.usedProblemIds.has(problemId) && attempts < 50);

	return {
		problemId,
		problemText,
		operationType: config.operationType as OperationType,
		tier: state.currentTier,
		operandA,
		operandB,
		answerPosition: config.answerPosition as AnswerPosition,
		correctAnswer,
	};
}

/**
 * Submit an answer and advance the placement test state.
 */
export function submitPlacementAnswer(
	state: PlacementTestState,
	problem: Problem,
	answer: number | null,
): PlacementTestState {
	if (state.isComplete) return state;

	const isCorrect = answer === problem.correctAnswer;
	const newCorrectCount = state.correctCount + (isCorrect ? 1 : 0);
	const newProblemIndex = state.problemIndex + 1;
	const newUsedIds = new Set(state.usedProblemIds);
	newUsedIds.add(problem.problemId);

	// Tier not yet complete
	if (newProblemIndex < PROBLEMS_PER_TIER) {
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			usedProblemIds: newUsedIds,
		};
	}

	// Tier complete — evaluate
	const passed = newCorrectCount >= PASS_THRESHOLD;
	const newResults = new Map(state.results);
	newResults.set(state.currentTier, passed);

	if (!passed) {
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			results: newResults,
			isComplete: true,
			usedProblemIds: newUsedIds,
		};
	}

	// Passed — advance to next tier or complete
	const currentIndex = TIER_ORDER.indexOf(state.currentTier);
	if (currentIndex >= TIER_ORDER.length - 1) {
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			results: newResults,
			isComplete: true,
			usedProblemIds: newUsedIds,
		};
	}

	return {
		currentTier: TIER_ORDER[currentIndex + 1],
		problemIndex: 0,
		correctCount: 0,
		results: newResults,
		isComplete: false,
		usedProblemIds: new Set(),
	};
}

/**
 * Get the final placement results.
 */
export function getPlacementResults(
	state: PlacementTestState,
): PlacementResults {
	const passedTiers: Tier[] = [];
	for (const tier of TIER_ORDER) {
		if (state.results.get(tier) === true) {
			passedTiers.push(tier);
		} else {
			break;
		}
	}

	return {
		passedTiers,
		highestTierPassed:
			passedTiers.length > 0 ? passedTiers[passedTiers.length - 1] : null,
	};
}

function randInt(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}
