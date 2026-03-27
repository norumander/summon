/**
 * Combat Logic
 *
 * Heart-based combat system:
 * - 3 energy per turn, 1 cost per card (V1)
 * - 5-card hand limit, unplayed cards persist
 * - Damage: full heart (intent matched), half heart (intent missed), full heart (EC override)
 * - Stars: sole consequence model. No hero HP. No lose state. (DI-7)
 *
 * Hearts stored as half-heart units internally (integer math, no floats).
 * 3 hearts = 6 units. Full heart hit = -2 units. Half heart hit = -1 unit.
 */

import {
	CARD_COST,
	ENERGY_PER_TURN,
	type Problem,
	RoomType,
	STAR_AWARDS,
	type Tier,
} from "../shared/index.js";

/** Damage for a full heart hit (2 half-heart units). */
export const FULL_HEART = 2;

/** Damage for a half heart hit (1 half-heart unit). */
export const HALF_HEART = 1;

/** Combat state for a single encounter. */
export interface CombatState {
	/** Current enemy hearts (half-heart units) */
	enemyHearts: number;
	/** Max enemy hearts (half-heart units, for display) */
	enemyMaxHearts: number;
	/** Current energy available */
	energy: number;
	/** Cards in hand (managed externally, tracked here for count) */
	hand: Problem[];
	/** Room type for star calculation */
	roomType: RoomType;
	/** Current tier for config */
	tier: Tier;
	/** Stars earned this encounter */
	starsEarned: number;
	/** Max possible stars this encounter */
	starsPossible: number;
	/** Current turn number */
	turnNumber: number;
}

/** Input for calculateDamage. */
export interface DamageInput {
	isCorrect: boolean;
	intentMatched: boolean;
	isErrorCorrection: boolean;
}

/** Input for calculateStarAward. */
export interface StarInput {
	roomType: RoomType;
	isCorrect: boolean;
	isFirstAttempt: boolean;
}

/** Input for playing a card. */
export interface PlayCardInput {
	problem: Problem;
	isCorrect: boolean;
	isFirstAttempt: boolean;
	isErrorCorrection: boolean;
	submittedAnswer: number | null;
	intentMatched: boolean;
}

/** Result of playing a card. */
export interface PlayCardResult {
	state: CombatState;
	damage: number;
	starsAwarded: number;
	enemyDefeated: boolean;
}

/** Create initial combat state for an encounter. */
export function createCombatState(
	enemyHearts: number,
	roomType: RoomType,
	tier: Tier,
): CombatState {
	return {
		enemyHearts,
		enemyMaxHearts: enemyHearts,
		energy: ENERGY_PER_TURN,
		hand: [],
		roomType,
		tier,
		starsEarned: 0,
		starsPossible: 0,
		turnNumber: 1,
	};
}

/** Check if a card can be played (enough energy and enemy alive). */
export function canPlayCard(state: CombatState): boolean {
	return state.energy >= CARD_COST && state.enemyHearts > 0;
}

/**
 * Calculate damage for a card play (in half-heart units).
 *
 * - Incorrect: 0
 * - EC card + correct: FULL_HEART (intent is hidden during EC)
 * - Correct + intent matched: FULL_HEART
 * - Correct + intent missed: HALF_HEART
 */
export function calculateDamage(input: DamageInput): number {
	if (!input.isCorrect) return 0;
	if (input.isErrorCorrection) return FULL_HEART;
	return input.intentMatched ? FULL_HEART : HALF_HEART;
}

/**
 * Calculate star award for an answer.
 */
export function calculateStarAward(input: StarInput): number {
	if (!input.isCorrect) return 0;

	if (input.isFirstAttempt) {
		return input.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;
	}

	return input.roomType === RoomType.MYSTERY
		? STAR_AWARDS.MYSTERY_AFTER_EC
		: STAR_AWARDS.ENCOUNTER_AFTER_EC;
}

/**
 * Play a card — apply damage, award stars, update state.
 */
export function playCard(state: CombatState, input: PlayCardInput): PlayCardResult {
	const damage = calculateDamage({
		isCorrect: input.isCorrect,
		intentMatched: input.intentMatched,
		isErrorCorrection: input.isErrorCorrection,
	});

	const starsAwarded = calculateStarAward({
		roomType: state.roomType,
		isCorrect: input.isCorrect,
		isFirstAttempt: input.isFirstAttempt,
	});

	const maxStars =
		state.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;

	const newHearts = Math.max(0, state.enemyHearts - damage);

	const newState: CombatState = {
		...state,
		enemyHearts: newHearts,
		energy: state.energy - CARD_COST,
		starsEarned: state.starsEarned + starsAwarded,
		starsPossible: state.starsPossible + maxStars,
	};

	return {
		state: newState,
		damage,
		starsAwarded,
		enemyDefeated: newHearts <= 0,
	};
}

/** End the current turn — reset energy, increment turn number. */
export function endTurn(state: CombatState): CombatState {
	return {
		...state,
		energy: ENERGY_PER_TURN,
		turnNumber: state.turnNumber + 1,
	};
}
