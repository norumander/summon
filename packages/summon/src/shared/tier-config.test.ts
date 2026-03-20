import { describe, expect, it } from "vitest";
import { AnswerPosition, OperationType, ShapeType, Tier } from "./enums.js";
import {
	MASSED_PRACTICE_MIN_PROBLEMS,
	MASTERY_ACCURACY_THRESHOLD,
	MASTERY_WINDOW_SIZE,
	SHAPE_OPERATION_MAP,
	TIER_CONFIGS,
} from "./tier-config.js";

describe("TIER_CONFIGS", () => {
	it("defines exactly 6 tiers", () => {
		const tiers = Object.keys(TIER_CONFIGS);
		expect(tiers).toHaveLength(6);
	});

	it("has all tier numbers 1 through 6", () => {
		for (let i = 1; i <= 6; i++) {
			expect(TIER_CONFIGS[i as Tier]).toBeDefined();
			expect(TIER_CONFIGS[i as Tier].tier).toBe(i);
		}
	});

	it("tier 1 has no preskill requirements", () => {
		expect(TIER_CONFIGS[Tier.ADDITION_BASIC].preskillTiers).toEqual([]);
	});

	it("tier 2 requires tier 1", () => {
		expect(TIER_CONFIGS[Tier.ADDITION_ADVANCED].preskillTiers).toEqual([Tier.ADDITION_BASIC]);
	});

	it("tier 3 (missing addend) requires tiers 1 and 2 (DI-5)", () => {
		expect(TIER_CONFIGS[Tier.MISSING_ADDEND].preskillTiers).toContain(Tier.ADDITION_BASIC);
		expect(TIER_CONFIGS[Tier.MISSING_ADDEND].preskillTiers).toContain(Tier.ADDITION_ADVANCED);
	});

	it("tier 6 (mixed) requires all tiers 1–5 (DI-5)", () => {
		const mixedPreskills = TIER_CONFIGS[Tier.MIXED].preskillTiers;
		expect(mixedPreskills).toContain(Tier.ADDITION_BASIC);
		expect(mixedPreskills).toContain(Tier.ADDITION_ADVANCED);
		expect(mixedPreskills).toContain(Tier.MISSING_ADDEND);
		expect(mixedPreskills).toContain(Tier.SUBTRACTION_BASIC);
		expect(mixedPreskills).toContain(Tier.SUBTRACTION_ADVANCED);
		expect(mixedPreskills).toHaveLength(5);
	});

	it("tiers 1–2 have shape matching dormant", () => {
		expect(TIER_CONFIGS[Tier.ADDITION_BASIC].shapeMatchingActive).toBe(false);
		expect(TIER_CONFIGS[Tier.ADDITION_ADVANCED].shapeMatchingActive).toBe(false);
	});

	it("tiers 3–6 have shape matching active", () => {
		expect(TIER_CONFIGS[Tier.MISSING_ADDEND].shapeMatchingActive).toBe(true);
		expect(TIER_CONFIGS[Tier.SUBTRACTION_BASIC].shapeMatchingActive).toBe(true);
		expect(TIER_CONFIGS[Tier.SUBTRACTION_ADVANCED].shapeMatchingActive).toBe(true);
		expect(TIER_CONFIGS[Tier.MIXED].shapeMatchingActive).toBe(true);
	});

	it("tier 3 has a longer timeout (60s) per PRD", () => {
		expect(TIER_CONFIGS[Tier.MISSING_ADDEND].timeoutSeconds).toBe(60);
	});

	it("all other tiers have 45s timeout", () => {
		const nonTier3 = [
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
			Tier.SUBTRACTION_BASIC,
			Tier.SUBTRACTION_ADVANCED,
			Tier.MIXED,
		];
		for (const tier of nonTier3) {
			expect(TIER_CONFIGS[tier].timeoutSeconds).toBe(45);
		}
	});

	it("addition tiers have operand ranges that produce sums within 20", () => {
		const additionTiers = [Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED];
		for (const tier of additionTiers) {
			const config = TIER_CONFIGS[tier];
			const maxSum = config.maxOperandA + config.maxOperandB;
			expect(maxSum).toBeLessThanOrEqual(20);
		}
	});

	it("subtraction tiers have operand ranges that produce valid differences", () => {
		// Subtraction: operandA - operandB, result >= 0
		// SUB_BASIC: max minuend 10, SUB_ADVANCED: max minuend 18
		expect(TIER_CONFIGS[Tier.SUBTRACTION_BASIC].maxOperandA).toBeLessThanOrEqual(10);
		expect(TIER_CONFIGS[Tier.SUBTRACTION_ADVANCED].maxOperandA).toBeLessThanOrEqual(18);
	});

	it("mixed tier covers the full within-20 range", () => {
		const mixed = TIER_CONFIGS[Tier.MIXED];
		// Mixed draws from all operation types — the generator enforces within-20
		expect(mixed.maxOperandA).toBeLessThanOrEqual(18);
		expect(mixed.maxOperandB).toBeLessThanOrEqual(18);
	});

	it("standard enemy HP ranges target 3–5 turns", () => {
		for (const config of Object.values(TIER_CONFIGS)) {
			const [minHp, maxHp] = config.standardEnemyHp;
			const minTurns = Math.ceil(minHp / config.damageOnCorrect);
			const maxTurns = Math.ceil(maxHp / config.damageOnCorrect);
			expect(minTurns).toBeGreaterThanOrEqual(3);
			expect(maxTurns).toBeLessThanOrEqual(5);
		}
	});

	it("boss enemy HP ranges target 5–8 turns", () => {
		for (const config of Object.values(TIER_CONFIGS)) {
			const [minHp, maxHp] = config.bossEnemyHp;
			const minTurns = Math.ceil(minHp / config.damageOnCorrect);
			const maxTurns = Math.ceil(maxHp / config.damageOnCorrect);
			expect(minTurns).toBeGreaterThanOrEqual(5);
			expect(maxTurns).toBeLessThanOrEqual(8);
		}
	});

	it("each tier has a valid operation type", () => {
		const validOps = Object.values(OperationType);
		for (const config of Object.values(TIER_CONFIGS)) {
			expect(validOps).toContain(config.operationType);
		}
	});

	it("each tier has a valid answer position", () => {
		const validPositions = Object.values(AnswerPosition);
		for (const config of Object.values(TIER_CONFIGS)) {
			expect(validPositions).toContain(config.answerPosition);
		}
	});

	it("missing addend tier uses LEFT answer position", () => {
		expect(TIER_CONFIGS[Tier.MISSING_ADDEND].answerPosition).toBe(AnswerPosition.LEFT);
	});

	it("positive damage values for all tiers", () => {
		for (const config of Object.values(TIER_CONFIGS)) {
			expect(config.damageOnCorrect).toBeGreaterThan(0);
		}
	});

	it("positive star thresholds for all tiers", () => {
		for (const config of Object.values(TIER_CONFIGS)) {
			expect(config.starThreshold).toBeGreaterThan(0);
		}
	});
});

describe("SHAPE_OPERATION_MAP", () => {
	it("maps all operation types to shapes", () => {
		for (const op of Object.values(OperationType)) {
			expect(SHAPE_OPERATION_MAP[op]).toBeDefined();
		}
	});

	it("maps addition types to TRIANGLE_RIGHT", () => {
		expect(SHAPE_OPERATION_MAP[OperationType.ADD_BASIC]).toBe(ShapeType.TRIANGLE_RIGHT);
		expect(SHAPE_OPERATION_MAP[OperationType.ADD_ADVANCED]).toBe(ShapeType.TRIANGLE_RIGHT);
	});

	it("maps subtraction types to TRIANGLE_LEFT", () => {
		expect(SHAPE_OPERATION_MAP[OperationType.SUB_BASIC]).toBe(ShapeType.TRIANGLE_LEFT);
		expect(SHAPE_OPERATION_MAP[OperationType.SUB_ADVANCED]).toBe(ShapeType.TRIANGLE_LEFT);
	});

	it("maps missing addend to SPLIT_CIRCLE", () => {
		expect(SHAPE_OPERATION_MAP[OperationType.MISSING_ADDEND]).toBe(ShapeType.SPLIT_CIRCLE);
	});

	it("maps mixed to DOUBLE_TRIANGLE", () => {
		expect(SHAPE_OPERATION_MAP[OperationType.MIXED]).toBe(ShapeType.DOUBLE_TRIANGLE);
	});
});

describe("pedagogical constants", () => {
	it("mastery window is 20 problems (DI-4)", () => {
		expect(MASTERY_WINDOW_SIZE).toBe(20);
	});

	it("mastery threshold is 85% (DI-4)", () => {
		expect(MASTERY_ACCURACY_THRESHOLD).toBe(0.85);
	});

	it("massed practice minimum is 8 problems", () => {
		expect(MASSED_PRACTICE_MIN_PROBLEMS).toBe(8);
	});
});
