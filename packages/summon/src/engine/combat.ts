/**
 * Combat Logic
 *
 * Turn-based card combat system:
 * - 3 energy per turn, 1 cost per card (V1)
 * - 5-card hand limit, unplayed cards persist
 * - Damage: full (matched/dormant), half (unmatched Tier 3+), full (EC override)
 * - Stars: sole consequence model. No hero HP. No lose state. (DI-7)
 */

import {
	CARD_COST,
	ENERGY_PER_TURN,
	type Problem,
	RoomType,
	STAR_AWARDS,
	type ShapeType,
	TIER_CONFIGS,
	type Tier,
} from "../shared/index.js";

/** Combat state for a single encounter. */
export interface CombatState {
	/** Current enemy HP */
	enemyHp: number;
	/** Max enemy HP (for display) */
	enemyMaxHp: number;
	/** Current energy available */
	energy: number;
	/** Cards in hand (managed externally, tracked here for count) */
	hand: Problem[];
	/** Room type for star calculation */
	roomType: RoomType;
	/** Current tier for damage/shape config */
	tier: Tier;
	/** Stars earned this encounter */
	starsEarned: number;
	/** Max possible stars this encounter */
	starsPossible: number;
	/** Current turn number */
	turnNumber: number;
	/** Enemy shape pattern (null for dormant tiers) */
	shapePattern: ShapeType[] | null;
	/** Shapes matched this turn */
	matchedShapes: ShapeType[];
}

/** Input for calculateDamage. */
export interface DamageInput {
	isCorrect: boolean;
	isFirstAttempt: boolean;
	isErrorCorrection: boolean;
	isShapeMatched: boolean;
	shapeMatchingActive: boolean;
	damageOnCorrect: number;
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
	enemyHp: number,
	roomType: RoomType,
	tier: Tier,
	shapePattern: ShapeType[] | null,
): CombatState {
	return {
		enemyHp,
		enemyMaxHp: enemyHp,
		energy: ENERGY_PER_TURN,
		hand: [],
		roomType,
		tier,
		starsEarned: 0,
		starsPossible: 0,
		turnNumber: 1,
		shapePattern,
		matchedShapes: [],
	};
}

/** Check if a card can be played (enough energy and enemy alive). */
export function canPlayCard(state: CombatState): boolean {
	return state.energy >= CARD_COST && state.enemyHp > 0;
}

/**
 * Calculate damage for a card play.
 *
 * - Incorrect: 0 damage
 * - Dormant tiers (1-2): full damage always
 * - EC cards: full damage always (DI override)
 * - Matched at Tier 3+: full damage
 * - Unmatched at Tier 3+: half damage (rounded down, min 1)
 */
export function calculateDamage(input: DamageInput): number {
	if (!input.isCorrect) return 0;

	// EC cards always deal full damage (DI override)
	if (input.isErrorCorrection) return input.damageOnCorrect;

	// Dormant tiers — full damage
	if (!input.shapeMatchingActive) return input.damageOnCorrect;

	// Active shape matching
	if (input.isShapeMatched) return input.damageOnCorrect;

	// Unmatched: half damage, rounded down, minimum 1
	return Math.max(1, Math.floor(input.damageOnCorrect / 2));
}

/**
 * Calculate star award for an answer.
 *
 * Stars are the sole player-side consequence model:
 * - Standard encounter, first attempt: 1 star
 * - Mystery room, first attempt: 2 stars
 * - Boss, first attempt: 2 stars (boss uses MYSTERY room type)
 * - EC-corrected, standard: 0 stars
 * - EC-corrected, mystery: 1 star
 * - Incorrect: 0 stars
 */
export function calculateStarAward(input: StarInput): number {
	if (!input.isCorrect) return 0;

	if (input.isFirstAttempt) {
		return input.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;
	}

	// Correct after error correction
	return input.roomType === RoomType.MYSTERY
		? STAR_AWARDS.MYSTERY_AFTER_EC
		: STAR_AWARDS.ENCOUNTER_AFTER_EC;
}

/**
 * Play a card — apply damage, award stars, update state.
 */
export function playCard(state: CombatState, input: PlayCardInput): PlayCardResult {
	const tierConfig = TIER_CONFIGS[state.tier];
	const shapeMatchingActive = tierConfig.shapeMatchingActive;

	// Determine if shape matched (simplified — full logic in UI layer)
	const isShapeMatched = !shapeMatchingActive; // Dormant = always "matched"

	const damage = calculateDamage({
		isCorrect: input.isCorrect,
		isFirstAttempt: input.isFirstAttempt,
		isErrorCorrection: input.isErrorCorrection,
		isShapeMatched,
		shapeMatchingActive,
		damageOnCorrect: tierConfig.damageOnCorrect,
	});

	const starsAwarded = calculateStarAward({
		roomType: state.roomType,
		isCorrect: input.isCorrect,
		isFirstAttempt: input.isFirstAttempt,
	});

	// Max possible stars for this problem (first attempt value)
	const maxStars =
		state.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;

	const newHp = Math.max(0, state.enemyHp - damage);

	const newState: CombatState = {
		...state,
		enemyHp: newHp,
		energy: state.energy - CARD_COST,
		starsEarned: state.starsEarned + starsAwarded,
		starsPossible: state.starsPossible + maxStars,
	};

	return {
		state: newState,
		damage,
		starsAwarded,
		enemyDefeated: newHp <= 0,
	};
}

/** End the current turn — reset energy, increment turn number. */
export function endTurn(state: CombatState): CombatState {
	return {
		...state,
		energy: ENERGY_PER_TURN,
		turnNumber: state.turnNumber + 1,
		matchedShapes: [],
	};
}
