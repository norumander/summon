import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	CARD_COST,
	ENERGY_PER_TURN,
	OperationType,
	type Problem,
	RoomType,
	STAR_AWARDS,
	Tier,
} from "../shared/index.js";
import {
	calculateDamage,
	calculateStarAward,
	canPlayCard,
	createCombatState,
	endTurn,
	playCard,
} from "./combat.js";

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

describe("createCombatState", () => {
	it("creates initial combat state", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);

		expect(state.enemyHp).toBe(15);
		expect(state.enemyMaxHp).toBe(15);
		expect(state.energy).toBe(ENERGY_PER_TURN);
		expect(state.hand).toEqual([]);
		expect(state.roomType).toBe(RoomType.ENCOUNTER);
		expect(state.starsEarned).toBe(0);
		expect(state.starsPossible).toBe(0);
		expect(state.turnNumber).toBe(1);
	});

	it("has no hero HP (DI-7)", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);

		// There should be no heroHp, heroMaxHp, or similar field
		expect(state).not.toHaveProperty("heroHp");
		expect(state).not.toHaveProperty("heroMaxHp");
	});
});

describe("canPlayCard", () => {
	it("returns true when enough energy and enemy is alive", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		expect(canPlayCard(state)).toBe(true);
	});

	it("returns false when energy is 0", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		state.energy = 0;
		expect(canPlayCard(state)).toBe(false);
	});

	it("returns false when enemy HP is 0", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		state.enemyHp = 0;
		expect(canPlayCard(state)).toBe(false);
	});
});

describe("calculateDamage", () => {
	it("deals full damage for correct answer in dormant tiers (1-2)", () => {
		const damage = calculateDamage({
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			isShapeMatched: false,
			shapeMatchingActive: false,
			damageOnCorrect: 3,
		});
		expect(damage).toBe(3);
	});

	it("deals zero damage for incorrect answer", () => {
		const damage = calculateDamage({
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			isShapeMatched: false,
			shapeMatchingActive: false,
			damageOnCorrect: 3,
		});
		expect(damage).toBe(0);
	});

	it("deals full damage for matched card at Tier 3+", () => {
		const damage = calculateDamage({
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			isShapeMatched: true,
			shapeMatchingActive: true,
			damageOnCorrect: 4,
		});
		expect(damage).toBe(4);
	});

	it("deals half damage for unmatched card at Tier 3+", () => {
		const damage = calculateDamage({
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			isShapeMatched: false,
			shapeMatchingActive: true,
			damageOnCorrect: 4,
		});
		expect(damage).toBe(2); // 4 / 2 = 2
	});

	it("rounds down half damage with minimum 1", () => {
		const damage = calculateDamage({
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			isShapeMatched: false,
			shapeMatchingActive: true,
			damageOnCorrect: 3,
		});
		expect(damage).toBe(1); // floor(3/2) = 1
	});

	it("EC cards always deal full damage regardless of shape (DI override)", () => {
		const damage = calculateDamage({
			isCorrect: true,
			isFirstAttempt: false,
			isErrorCorrection: true,
			isShapeMatched: false,
			shapeMatchingActive: true,
			damageOnCorrect: 4,
		});
		expect(damage).toBe(4);
	});
});

describe("calculateStarAward", () => {
	it("awards 1 star for correct first attempt in standard encounter", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: true, isFirstAttempt: true }),
		).toBe(STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT);
	});

	it("awards 2 stars for correct first attempt in mystery room", () => {
		expect(
			calculateStarAward({ roomType: RoomType.MYSTERY, isCorrect: true, isFirstAttempt: true }),
		).toBe(STAR_AWARDS.MYSTERY_FIRST_ATTEMPT);
	});

	it("awards 0 stars for EC-corrected answer in standard encounter", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: true, isFirstAttempt: false }),
		).toBe(STAR_AWARDS.ENCOUNTER_AFTER_EC);
	});

	it("awards 1 star for EC-corrected answer in mystery room", () => {
		expect(
			calculateStarAward({ roomType: RoomType.MYSTERY, isCorrect: true, isFirstAttempt: false }),
		).toBe(STAR_AWARDS.MYSTERY_AFTER_EC);
	});

	it("awards 0 stars for incorrect answer", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: false, isFirstAttempt: true }),
		).toBe(0);
	});
});

describe("playCard", () => {
	it("reduces energy by CARD_COST", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
		});

		expect(result.state.energy).toBe(ENERGY_PER_TURN - CARD_COST);
	});

	it("reduces enemy HP on correct answer", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
		});

		expect(result.state.enemyHp).toBeLessThan(15);
		expect(result.damage).toBeGreaterThan(0);
	});

	it("does not reduce enemy HP on incorrect answer", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 7,
		});

		expect(result.state.enemyHp).toBe(15);
		expect(result.damage).toBe(0);
	});

	it("awards stars on correct first attempt", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
		});

		expect(result.state.starsEarned).toBe(1);
		expect(result.starsAwarded).toBe(1);
	});

	it("increments starsPossible for every card play", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 7,
		});

		expect(result.state.starsPossible).toBe(STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT);
	});

	it("does not let enemy HP go below 0", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
		});

		expect(result.state.enemyHp).toBe(0);
	});

	it("detects enemy defeat", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
		});

		expect(result.enemyDefeated).toBe(true);
	});
});

describe("endTurn", () => {
	it("resets energy to ENERGY_PER_TURN", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		state.energy = 1;
		const newState = endTurn(state);

		expect(newState.energy).toBe(ENERGY_PER_TURN);
	});

	it("increments turn number", () => {
		const state = createCombatState(15, RoomType.ENCOUNTER, Tier.ADDITION_BASIC, null);
		const newState = endTurn(state);

		expect(newState.turnNumber).toBe(2);
	});
});
