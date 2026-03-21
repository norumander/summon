/**
 * Game Flow Integration (TASK-031)
 *
 * Wires all engine modules together into a coherent game loop:
 * start run → map → encounter → card draw → play card → answer →
 * animation → damage → EC protocol → turn end → enemy attack →
 * encounter end → next node → boss → summary → mastery check
 */

import {
	type AnswerLogEntry,
	CARD_COST,
	type Card,
	ECStep,
	HAND_SIZE,
	type Problem,
	type RoomType,
	SHAPE_OPERATION_MAP,
	TIER_CONFIGS,
	type Tier,
} from "../shared/index.js";
import { calculateDamage, calculateStarAward } from "./combat.js";
import { classifyError } from "./error-classification.js";
import { type ErrorCorrectionState, getECCardsReadyToDraw } from "./error-correction.js";
import { generateProblem } from "./problem-generator.js";

/**
 * Process a card play answer — the core game loop step.
 *
 * Returns all computed results needed by the UI and persistence layers.
 */
export interface CardPlayResult {
	isCorrect: boolean;
	wasFirstAttempt: boolean;
	damage: number;
	starsAwarded: number;
	enemyDefeated: boolean;
	errorType: ReturnType<typeof classifyError>;
	answerLogEntry: Omit<AnswerLogEntry, "answerId" | "createdAt">;
}

export function processCardPlay(params: {
	problem: Problem;
	submittedAnswer: number | null;
	responseTimeMs: number;
	hadInputActivity: boolean;
	wasTimeout: boolean;
	studentId: string;
	sessionId: string;
	roomType: RoomType;
	tier: Tier;
	isErrorCorrection: boolean;
	isShapeMatched: boolean;
	shapeMatchingActive: boolean;
	ecState: ErrorCorrectionState;
	enemyHp: number;
}): CardPlayResult {
	const {
		problem,
		submittedAnswer,
		responseTimeMs,
		hadInputActivity,
		wasTimeout,
		studentId,
		sessionId,
		roomType,
		tier,
		isErrorCorrection,
		isShapeMatched,
		shapeMatchingActive,
		ecState,
		enemyHp,
	} = params;

	const isCorrect = submittedAnswer === problem.correctAnswer;
	const wasFirstAttempt = !isErrorCorrection;
	const tierConfig = TIER_CONFIGS[tier];

	const damage = calculateDamage({
		isCorrect,
		isFirstAttempt: wasFirstAttempt,
		isErrorCorrection,
		isShapeMatched,
		shapeMatchingActive,
		damageOnCorrect: tierConfig.damageOnCorrect,
	});

	const starsAwarded = calculateStarAward({
		roomType,
		isCorrect,
		isFirstAttempt: wasFirstAttempt,
	});

	const errorType = isCorrect
		? null
		: classifyError({
				correctAnswer: problem.correctAnswer,
				submittedAnswer,
				wasTimeout,
				hadInputActivity,
			});

	const ecStep = isErrorCorrection
		? (ecState.entries.find((e) => e.problemId === problem.problemId)?.ecStep ?? ECStep.NONE)
		: ECStep.NONE;

	const answerLogEntry: Omit<AnswerLogEntry, "answerId" | "createdAt"> = {
		studentId,
		sessionId,
		problemId: problem.problemId,
		problemText: problem.problemText,
		operationType: problem.operationType,
		tier: problem.tier,
		operandA: problem.operandA,
		operandB: problem.operandB,
		answerPosition: problem.answerPosition,
		correctAnswer: problem.correctAnswer,
		submittedAnswer,
		isCorrect,
		wasFirstAttempt,
		wasTimeout,
		hadInputActivity,
		responseTimeMs,
		errorTypeInferred: errorType,
		roomType,
		ecStep,
		ecStepUpdatedAt: new Date().toISOString(),
	};

	return {
		isCorrect,
		wasFirstAttempt,
		damage,
		starsAwarded,
		enemyDefeated: enemyHp - damage <= 0,
		errorType,
		answerLogEntry,
	};
}

/**
 * Fill a hand to HAND_SIZE using the draw priority system.
 */
export function fillHand(params: {
	currentHand: Card[];
	tier: Tier;
	ecState: ErrorCorrectionState;
	progress: Parameters<typeof generateProblem>[0];
}): Card[] {
	const { currentHand, ecState } = params;
	const hand = [...currentHand];

	// Get EC cards ready to draw
	const ecReady = getECCardsReadyToDraw(ecState);

	while (hand.length < HAND_SIZE) {
		let problem: Problem;
		let isEC = false;

		// Priority 1: Error correction cards
		const unusedEC = ecReady.find((ec) => !hand.some((c) => c.problem.problemId === ec.problemId));

		if (unusedEC) {
			problem = unusedEC.problem;
			isEC = true;
		} else {
			// Standard draw via problem generator
			problem = generateProblem(params.progress);
		}

		const card: Card = {
			problem,
			shape: SHAPE_OPERATION_MAP[problem.operationType],
			cost: CARD_COST,
			ecStep: isEC ? ECStep.MODEL_SHOWN : ECStep.NONE,
			isErrorCorrection: isEC,
			isMassedPractice: false,
		};

		hand.push(card);
	}

	return hand;
}
