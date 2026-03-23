import { describe, expect, it } from "vitest";
import { TIER_CONFIGS, Tier } from "../shared/index.js";
import {
	computeTutorialDepth,
	generateTutorialProblems,
	getTutorialConfig,
} from "./tutorial-system.js";

describe("computeTutorialDepth", () => {
	it("returns 'first' when window is empty", () => {
		expect(computeTutorialDepth([])).toBe("first");
	});

	it("returns 'first' when window has <20 entries", () => {
		expect(computeTutorialDepth(Array(15).fill(true))).toBe("first");
	});

	it("returns 'confident' when >80% on 20+ entries", () => {
		// 17/20 = 85%
		expect(computeTutorialDepth([...Array(17).fill(true), ...Array(3).fill(false)])).toBe(
			"confident",
		);
	});

	it("returns 'learning' when 50-80%", () => {
		// 14/20 = 70%
		expect(computeTutorialDepth([...Array(14).fill(true), ...Array(6).fill(false)])).toBe(
			"learning",
		);
	});

	it("returns 'struggling' when <50%", () => {
		// 8/20 = 40%
		expect(computeTutorialDepth([...Array(8).fill(true), ...Array(12).fill(false)])).toBe(
			"struggling",
		);
	});

	it("uses last 20 entries when window is longer", () => {
		// 30 entries: first 10 wrong, last 20 all correct → confident
		const window = [...Array(10).fill(false), ...Array(20).fill(true)];
		expect(computeTutorialDepth(window)).toBe("confident");
	});
});

describe("getTutorialConfig", () => {
	it("confident: 1 model, 0 lead, 1 test", () => {
		const c = getTutorialConfig("confident", Tier.ADDITION_BASIC);
		expect(c.modelCount).toBe(1);
		expect(c.leadCount).toBe(0);
		expect(c.testCount).toBe(1);
	});

	it("learning: 1 model, 2 lead, 2 test", () => {
		const c = getTutorialConfig("learning", Tier.ADDITION_BASIC);
		expect(c.modelCount).toBe(1);
		expect(c.leadCount).toBe(2);
		expect(c.testCount).toBe(2);
	});

	it("struggling: 2 model, 3 lead, 2 test", () => {
		const c = getTutorialConfig("struggling", Tier.ADDITION_BASIC);
		expect(c.modelCount).toBe(2);
		expect(c.leadCount).toBe(3);
		expect(c.testCount).toBe(2);
	});

	it("first: 2 model, 2 lead, 2 test", () => {
		const c = getTutorialConfig("first", Tier.ADDITION_BASIC);
		expect(c.modelCount).toBe(2);
		expect(c.leadCount).toBe(2);
		expect(c.testCount).toBe(2);
	});

	it("HP = total problems * damageOnCorrect", () => {
		const c = getTutorialConfig("learning", Tier.ADDITION_BASIC);
		const total = c.modelCount + c.leadCount + c.testCount;
		expect(c.enemyHp).toBe(total * TIER_CONFIGS[Tier.ADDITION_BASIC].damageOnCorrect);
	});

	it("star-count for addition tiers", () => {
		expect(getTutorialConfig("first", Tier.ADDITION_BASIC).vizType).toBe("star-count");
		expect(getTutorialConfig("first", Tier.ADDITION_ADVANCED).vizType).toBe("star-count");
	});

	it("hp-subtract for subtraction tiers", () => {
		expect(getTutorialConfig("first", Tier.SUBTRACTION_BASIC).vizType).toBe("hp-subtract");
		expect(getTutorialConfig("first", Tier.SUBTRACTION_ADVANCED).vizType).toBe("hp-subtract");
	});

	it("hp-gap for missing addend", () => {
		expect(getTutorialConfig("first", Tier.MISSING_ADDEND).vizType).toBe("hp-gap");
	});

	it("includes tier in config", () => {
		const c = getTutorialConfig("first", Tier.SUBTRACTION_BASIC);
		expect(c.tier).toBe(Tier.SUBTRACTION_BASIC);
	});
});

describe("generateTutorialProblems", () => {
	it("generates the requested number of problems", () => {
		const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 5);
		expect(problems).toHaveLength(5);
	});

	it("all problems match the requested tier", () => {
		const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 3);
		for (const p of problems) {
			expect(p.tier).toBe(Tier.ADDITION_BASIC);
		}
	});

	it("produces valid answers within range", () => {
		const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 10);
		for (const p of problems) {
			expect(p.correctAnswer).toBeGreaterThanOrEqual(0);
			expect(p.correctAnswer).toBeLessThanOrEqual(20);
		}
	});

	it("generates no duplicate problems in a batch", () => {
		const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 5);
		const ids = problems.map((p) => p.problemId);
		expect(new Set(ids).size).toBe(5);
	});

	it("works for subtraction tier", () => {
		const problems = generateTutorialProblems(Tier.SUBTRACTION_BASIC, 3);
		for (const p of problems) {
			expect(p.tier).toBe(Tier.SUBTRACTION_BASIC);
			expect(p.correctAnswer).toBeGreaterThanOrEqual(0);
		}
	});
});
