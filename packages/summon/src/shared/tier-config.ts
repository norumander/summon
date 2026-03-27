import { AnswerPosition, OperationType, Tier } from "./enums.js";

/**
 * Configuration for a single pedagogical tier.
 * All operation types are defined as configuration objects — no hardcoded logic.
 */
export interface TierConfig {
	/** Tier number (1–6) */
	tier: Tier;
	/** The operation type for this tier */
	operationType: OperationType;
	/** Minimum value for operand A */
	minOperandA: number;
	/** Maximum value for operand A */
	maxOperandA: number;
	/** Minimum value for operand B */
	minOperandB: number;
	/** Maximum value for operand B */
	maxOperandB: number;
	/** Which position the student solves for */
	answerPosition: AnswerPosition;
	/** Tiers that must be mastered before this tier can appear (DI-5) */
	preskillTiers: Tier[];
	/** Timeout in seconds for this tier */
	timeoutSeconds: number;
	/** Star threshold for run completion (tier unlock gate) */
	starThreshold: number;
}

/**
 * All 6 tier configurations.
 */
export const TIER_CONFIGS: Record<Tier, TierConfig> = {
	[Tier.ADDITION_BASIC]: {
		tier: Tier.ADDITION_BASIC,
		operationType: OperationType.ADD_BASIC,
		minOperandA: 1,
		maxOperandA: 10,
		minOperandB: 1,
		maxOperandB: 10,
		answerPosition: AnswerPosition.RESULT,
		preskillTiers: [],
		timeoutSeconds: 45,
		starThreshold: 25,
	},
	[Tier.ADDITION_ADVANCED]: {
		tier: Tier.ADDITION_ADVANCED,
		operationType: OperationType.ADD_ADVANCED,
		minOperandA: 2,
		maxOperandA: 9,
		minOperandB: 2,
		maxOperandB: 9,
		answerPosition: AnswerPosition.RESULT,
		preskillTiers: [Tier.ADDITION_BASIC],
		timeoutSeconds: 45,
		starThreshold: 27,
	},
	[Tier.MISSING_ADDEND]: {
		tier: Tier.MISSING_ADDEND,
		operationType: OperationType.MISSING_ADDEND,
		minOperandA: 1,
		maxOperandA: 10,
		minOperandB: 1,
		maxOperandB: 10,
		answerPosition: AnswerPosition.LEFT,
		preskillTiers: [Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED],
		timeoutSeconds: 60,
		starThreshold: 28,
	},
	[Tier.SUBTRACTION_BASIC]: {
		tier: Tier.SUBTRACTION_BASIC,
		operationType: OperationType.SUB_BASIC,
		minOperandA: 2,
		maxOperandA: 10,
		minOperandB: 1,
		maxOperandB: 9,
		answerPosition: AnswerPosition.RESULT,
		preskillTiers: [Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND],
		timeoutSeconds: 45,
		starThreshold: 28,
	},
	[Tier.SUBTRACTION_ADVANCED]: {
		tier: Tier.SUBTRACTION_ADVANCED,
		operationType: OperationType.SUB_ADVANCED,
		minOperandA: 11,
		maxOperandA: 18,
		minOperandB: 2,
		maxOperandB: 9,
		answerPosition: AnswerPosition.RESULT,
		preskillTiers: [
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
			Tier.MISSING_ADDEND,
			Tier.SUBTRACTION_BASIC,
		],
		timeoutSeconds: 45,
		starThreshold: 30,
	},
	[Tier.MIXED]: {
		tier: Tier.MIXED,
		operationType: OperationType.MIXED,
		minOperandA: 1,
		maxOperandA: 18,
		minOperandB: 1,
		maxOperandB: 18,
		answerPosition: AnswerPosition.RESULT,
		preskillTiers: [
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
			Tier.MISSING_ADDEND,
			Tier.SUBTRACTION_BASIC,
			Tier.SUBTRACTION_ADVANCED,
		],
		timeoutSeconds: 45,
		starThreshold: 32,
	},
};

/** Rolling accuracy window size for mastery gate (DI-4). */
export const MASTERY_WINDOW_SIZE = 20;

/** Rolling accuracy threshold for tier unlock (DI-4). */
export const MASTERY_ACCURACY_THRESHOLD = 0.85;

/** Regression detection: accuracy threshold on mastered tier. */
export const REGRESSION_ACCURACY_THRESHOLD = 0.7;

/** Regression detection: consecutive problem count. */
export const REGRESSION_PROBLEM_COUNT = 10;

/** Massed practice: minimum problems in a block. */
export const MASSED_PRACTICE_MIN_PROBLEMS = 8;

/** Massed practice: draw floor — at least N of every 5 draws. */
export const MASSED_PRACTICE_DRAW_FLOOR = 2;

/** Max error correction deferral during massed practice (draw events). */
export const EC_MAX_DEFERRAL = 1;

/** Error correction: test step must appear within N card-draw events. */
export const EC_TEST_WINDOW = 3;

/** Error correction: delayed test minimum gap in card-draw events. */
export const EC_DELAYED_TEST_MIN_GAP = 5;

/** Max problems of the same type per session (unless EC-forced). */
export const MAX_PROBLEM_REPEATS_PER_SESSION = 4;

/** Hand size limit. */
export const HAND_SIZE = 5;

/** Energy per turn. */
export const ENERGY_PER_TURN = 3;

/** Card cost in V1 (all cards cost 1). */
export const CARD_COST = 1;

/** SRS: default starting interval in days. */
export const SRS_DEFAULT_INTERVAL = 1;

/** SRS: default ease factor. */
export const SRS_DEFAULT_EASE_FACTOR = 2.5;

/** SRS: max overdue items promoted per session. */
export const SRS_MAX_CATCHUP = 8;

/** SRS: days after which overdue items reset. */
export const SRS_RESET_AFTER_DAYS = 14;

/** SRS: approximate maintenance rate (1 in N problems). */
export const SRS_MAINTENANCE_RATE = 8;

/** High-mistake threshold: errors in last N problems. */
export const HIGH_MISTAKE_WINDOW = 50;

/** High-mistake threshold: error count. */
export const HIGH_MISTAKE_THRESHOLD = 2;

/** Error correction model step display duration in ms. */
export const EC_MODEL_DISPLAY_MS = 2000;

/** Run map structure. */
export const RUN_MAP_NODES = 6;
export const RUN_MAP_FIGHTS = 4;
export const RUN_MAP_MYSTERY_ROOMS = 2;
export const RUN_MAP_BRANCH_POINTS = 2;

/** Star awards by room type. */
export const STAR_AWARDS = {
	ENCOUNTER_FIRST_ATTEMPT: 1,
	MYSTERY_FIRST_ATTEMPT: 2,
	BOSS_FIRST_ATTEMPT: 2,
	ENCOUNTER_AFTER_EC: 0,
	MYSTERY_AFTER_EC: 1,
} as const;

/** Display heart counts by room type. Callers compute half-hearts as hearts * 2. */
export const ENEMY_HEARTS = {
	fight: 3,
	mystery: 4,
	boss: 5,
	tutorial: 0,
} as const;
