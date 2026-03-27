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
	FULL_HEART,
	HALF_HEART,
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

describe("heart damage constants", () => {
	it("FULL_HEART equals 2 half-heart units", () => {
		expect(FULL_HEART).toBe(2);
	});

	it("HALF_HEART equals 1 half-heart unit", () => {
		expect(HALF_HEART).toBe(1);
	});
});

describe("createCombatState", () => {
	it("creates initial combat state with enemy hearts", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);

		expect(state.enemyHearts).toBe(6);
		expect(state.enemyMaxHearts).toBe(6);
		expect(state.energy).toBe(ENERGY_PER_TURN);
		expect(state.hand).toEqual([]);
		expect(state.roomType).toBe(RoomType.ENCOUNTER);
		expect(state.starsEarned).toBe(0);
		expect(state.starsPossible).toBe(0);
		expect(state.turnNumber).toBe(1);
	});

	it("has no hero HP (DI-7)", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);

		expect(state).not.toHaveProperty("heroHp");
		expect(state).not.toHaveProperty("heroMaxHp");
	});
});

describe("canPlayCard", () => {
	it("returns true when enough energy and enemy is alive", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		expect(canPlayCard(state)).toBe(true);
	});

	it("returns false when energy is 0", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.energy = 0;
		expect(canPlayCard(state)).toBe(false);
	});

	it("returns false when enemy hearts is 0", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.enemyHearts = 0;
		expect(canPlayCard(state)).toBe(false);
	});
});

describe("calculateDamage", () => {
	it("deals 0 damage for incorrect answer", () => {
		const damage = calculateDamage({
			isCorrect: false,
			intentMatched: true,
			isErrorCorrection: false,
		});
		expect(damage).toBe(0);
	});

	it("deals FULL_HEART for correct answer with intent matched", () => {
		const damage = calculateDamage({
			isCorrect: true,
			intentMatched: true,
			isErrorCorrection: false,
		});
		expect(damage).toBe(FULL_HEART);
	});

	it("deals HALF_HEART for correct answer with intent missed", () => {
		const damage = calculateDamage({
			isCorrect: true,
			intentMatched: false,
			isErrorCorrection: false,
		});
		expect(damage).toBe(HALF_HEART);
	});

	it("deals FULL_HEART for EC card regardless of intent", () => {
		const damage = calculateDamage({
			isCorrect: true,
			intentMatched: false,
			isErrorCorrection: true,
		});
		expect(damage).toBe(FULL_HEART);
	});

	it("deals 0 damage for incorrect EC card", () => {
		const damage = calculateDamage({
			isCorrect: false,
			intentMatched: false,
			isErrorCorrection: true,
		});
		expect(damage).toBe(0);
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
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});

		expect(result.state.energy).toBe(ENERGY_PER_TURN - CARD_COST);
	});

	it("reduces enemy hearts by FULL_HEART on intent match", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});

		expect(result.state.enemyHearts).toBe(6 - FULL_HEART);
		expect(result.damage).toBe(FULL_HEART);
	});

	it("reduces enemy hearts by HALF_HEART on intent miss", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: false,
		});

		expect(result.state.enemyHearts).toBe(6 - HALF_HEART);
		expect(result.damage).toBe(HALF_HEART);
	});

	it("does not reduce enemy hearts on incorrect answer", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 7,
			intentMatched: false,
		});

		expect(result.state.enemyHearts).toBe(6);
		expect(result.damage).toBe(0);
	});

	it("does not let enemy hearts go below 0", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});

		expect(result.state.enemyHearts).toBe(0);
	});

	it("detects enemy defeat", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});

		expect(result.enemyDefeated).toBe(true);
	});

	it("awards stars on correct first attempt", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});

		expect(result.state.starsEarned).toBe(1);
		expect(result.starsAwarded).toBe(1);
	});

	it("increments starsPossible for every card play", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 7,
			intentMatched: false,
		});

		expect(result.state.starsPossible).toBe(STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT);
	});
});

describe("endTurn", () => {
	it("resets energy to ENERGY_PER_TURN", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.energy = 1;
		const newState = endTurn(state);

		expect(newState.energy).toBe(ENERGY_PER_TURN);
	});

	it("increments turn number", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const newState = endTurn(state);

		expect(newState.turnNumber).toBe(2);
	});
});
