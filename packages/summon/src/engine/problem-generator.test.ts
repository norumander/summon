import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	type LearningStateSnapshot,
	OperationType,
	type StudentProgressState,
	Tier,
	type TierMasteryState,
} from "../shared/index.js";
import { generateProblem, makeProblemKey } from "./problem-generator.js";

/** Helper: create a minimal learning state snapshot for testing. */
function createSnapshot(overrides: Partial<LearningStateSnapshot> = {}): LearningStateSnapshot {
	const defaultProgress: StudentProgressState = {
		studentId: "test-student",
		tierMastery: {
			[Tier.ADDITION_BASIC]: {
				accuracyWindow: [],
				isMastered: false,
				masteredAt: null,
				regressionFlag: false,
			},
		},
		currentActiveTier: Tier.ADDITION_BASIC,
		totalProblemsAttempted: 0,
		totalSessions: 0,
		updatedAt: new Date().toISOString(),
	};

	return {
		progress: defaultProgress,
		errorCorrectionQueue: [],
		srsDueItems: [],
		sessionProblemCounts: new Map(),
		currentHand: [],
		massedPracticeActive: false,
		massedPracticeRemaining: 0,
		massedPracticeDrawCount: 0,
		recentDrawCount: 0,
		recentAnswers: [],
		enemyShapePattern: null,
		matchedShapes: [],
		...overrides,
	};
}

/** Helper: create a progress state with specific tiers mastered. */
function progressWithMasteredTiers(masteredTiers: Tier[], activeTier: Tier): StudentProgressState {
	const tierMastery: Partial<Record<Tier, TierMasteryState>> = {};
	for (const tier of masteredTiers) {
		tierMastery[tier] = {
			accuracyWindow: Array(20).fill(true),
			isMastered: true,
			masteredAt: new Date().toISOString(),
			regressionFlag: false,
		};
	}
	// Add active tier as not mastered
	if (!tierMastery[activeTier]) {
		tierMastery[activeTier] = {
			accuracyWindow: [],
			isMastered: false,
			masteredAt: null,
			regressionFlag: false,
		};
	}
	return {
		studentId: "test-student",
		tierMastery,
		currentActiveTier: activeTier,
		totalProblemsAttempted: 100,
		totalSessions: 5,
		updatedAt: new Date().toISOString(),
	};
}

describe("generateProblem", () => {
	describe("basic generation", () => {
		it("returns a problem for Tier 1 students", () => {
			const snapshot = createSnapshot();
			const problem = generateProblem(snapshot);

			expect(problem).toBeDefined();
			expect(problem.operationType).toBe(OperationType.ADD_BASIC);
			expect(problem.tier).toBe(Tier.ADDITION_BASIC);
		});

		it("generates problems with valid operands for Tier 1", () => {
			const snapshot = createSnapshot();

			for (let i = 0; i < 50; i++) {
				const problem = generateProblem(snapshot);
				expect(problem.operandA).toBeGreaterThanOrEqual(0);
				expect(problem.operandA).toBeLessThanOrEqual(10);
				expect(problem.operandB).toBeGreaterThanOrEqual(0);
				expect(problem.operandB).toBeLessThanOrEqual(10);
				// Sum must be within 10 for Tier 1
				expect(problem.operandA + problem.operandB).toBeLessThanOrEqual(10);
			}
		});

		it("generates correct answer for addition", () => {
			const snapshot = createSnapshot();
			const problem = generateProblem(snapshot);

			expect(problem.correctAnswer).toBe(problem.operandA + problem.operandB);
		});

		it("generates a valid problem text", () => {
			const snapshot = createSnapshot();
			const problem = generateProblem(snapshot);

			expect(problem.problemText).toMatch(/^\d+ \+ \d+ = \?$/);
		});

		it("assigns a unique problemId (UUID format)", () => {
			const snapshot = createSnapshot();
			const p1 = generateProblem(snapshot);
			const p2 = generateProblem(snapshot);

			expect(p1.problemId).toBeDefined();
			expect(p1.problemId).not.toBe(p2.problemId);
		});

		it("sets answerPosition to RESULT for basic addition", () => {
			const snapshot = createSnapshot();
			const problem = generateProblem(snapshot);

			expect(problem.answerPosition).toBe(AnswerPosition.RESULT);
		});
	});

	describe("preskill gating (DI-5)", () => {
		it("only generates Tier 1 problems when no tiers are mastered", () => {
			const snapshot = createSnapshot();

			for (let i = 0; i < 100; i++) {
				const problem = generateProblem(snapshot);
				expect(problem.tier).toBe(Tier.ADDITION_BASIC);
				expect(problem.operationType).toBe(OperationType.ADD_BASIC);
			}
		});

		it("generates Tier 2 problems when Tier 1 is mastered", () => {
			const progress = progressWithMasteredTiers([Tier.ADDITION_BASIC], Tier.ADDITION_ADVANCED);
			const snapshot = createSnapshot({ progress });

			let sawTier2 = false;
			for (let i = 0; i < 100; i++) {
				const problem = generateProblem(snapshot);
				if (problem.tier === Tier.ADDITION_ADVANCED) sawTier2 = true;
				// Should only see Tier 1 or Tier 2
				expect([Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED]).toContain(problem.tier);
			}
			expect(sawTier2).toBe(true);
		});

		it("never generates Tier 3 when Tier 2 is not mastered", () => {
			const progress = progressWithMasteredTiers([Tier.ADDITION_BASIC], Tier.ADDITION_ADVANCED);
			const snapshot = createSnapshot({ progress });

			for (let i = 0; i < 200; i++) {
				const problem = generateProblem(snapshot);
				expect(problem.tier).not.toBe(Tier.MISSING_ADDEND);
			}
		});

		it("generates missing addend problems when Tiers 1+2 mastered", () => {
			const progress = progressWithMasteredTiers(
				[Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED],
				Tier.MISSING_ADDEND,
			);
			const snapshot = createSnapshot({ progress });

			let sawMissingAddend = false;
			for (let i = 0; i < 100; i++) {
				const problem = generateProblem(snapshot);
				if (problem.tier === Tier.MISSING_ADDEND) sawMissingAddend = true;
			}
			expect(sawMissingAddend).toBe(true);
		});

		it("never generates subtraction before addition tiers mastered", () => {
			const progress = progressWithMasteredTiers([Tier.ADDITION_BASIC], Tier.ADDITION_ADVANCED);
			const snapshot = createSnapshot({ progress });

			for (let i = 0; i < 200; i++) {
				const problem = generateProblem(snapshot);
				expect(problem.operationType).not.toBe(OperationType.SUB_BASIC);
				expect(problem.operationType).not.toBe(OperationType.SUB_ADVANCED);
			}
		});

		it("never generates Tier 6 (mixed) before all Tiers 1–5 mastered", () => {
			const progress = progressWithMasteredTiers(
				[Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND],
				Tier.SUBTRACTION_BASIC,
			);
			const snapshot = createSnapshot({ progress });

			for (let i = 0; i < 200; i++) {
				const problem = generateProblem(snapshot);
				expect(problem.tier).not.toBe(Tier.MIXED);
			}
		});
	});

	describe("no duplicates in hand", () => {
		it("does not generate a problem already in the current hand", () => {
			const snapshot = createSnapshot();
			// Fill hand with some problems
			const existingProblems = [];
			for (let i = 0; i < 4; i++) {
				existingProblems.push(generateProblem(snapshot));
			}

			const snapshotWithHand = createSnapshot({ currentHand: existingProblems });

			for (let i = 0; i < 50; i++) {
				const newProblem = generateProblem(snapshotWithHand);
				for (const existing of existingProblems) {
					const sameKey = makeProblemKey(newProblem) === makeProblemKey(existing);
					expect(sameKey).toBe(false);
				}
			}
		});
	});

	describe("session repeat limiting", () => {
		it("respects max 4 repeats per session for a problem", () => {
			const problemCounts = new Map<string, number>();
			// Simulate a problem at max count
			problemCounts.set("ADD_BASIC:3:5:RESULT", 4);

			const snapshot = createSnapshot({ sessionProblemCounts: problemCounts });

			for (let i = 0; i < 100; i++) {
				const problem = generateProblem(snapshot);
				const key = makeProblemKey(problem);
				// Should not generate the problem that's at max count
				expect(key).not.toBe("ADD_BASIC:3:5:RESULT");
			}
		});
	});

	describe("operand ordering within tier", () => {
		it("Tier 1 smaller operands should appear with reasonable frequency", () => {
			const snapshot = createSnapshot();
			let smallOperandCount = 0;
			const total = 200;

			for (let i = 0; i < total; i++) {
				const problem = generateProblem(snapshot);
				if (problem.operandA + problem.operandB <= 5) {
					smallOperandCount++;
				}
			}

			// Smaller operands should appear — at least some of the time
			expect(smallOperandCount).toBeGreaterThan(0);
		});
	});

	describe("missing addend problems", () => {
		it("generates missing addend with LEFT answer position", () => {
			const progress = progressWithMasteredTiers(
				[Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED],
				Tier.MISSING_ADDEND,
			);
			const snapshot = createSnapshot({ progress });

			// Generate until we get a missing addend
			let found = false;
			for (let i = 0; i < 200; i++) {
				const problem = generateProblem(snapshot);
				if (problem.tier === Tier.MISSING_ADDEND) {
					expect(problem.answerPosition).toBe(AnswerPosition.LEFT);
					expect(problem.problemText).toMatch(/^\? \+ \d+ = \d+$/);
					// Verify correct answer: ? + operandB = operandA (where operandA is the sum)
					expect(problem.correctAnswer).toBe(problem.operandA - problem.operandB);
					found = true;
					break;
				}
			}
			expect(found).toBe(true);
		});
	});

	describe("subtraction problems", () => {
		it("generates basic subtraction with non-negative results", () => {
			const progress = progressWithMasteredTiers(
				[Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND],
				Tier.SUBTRACTION_BASIC,
			);
			const snapshot = createSnapshot({ progress });

			for (let i = 0; i < 100; i++) {
				const problem = generateProblem(snapshot);
				if (problem.operationType === OperationType.SUB_BASIC) {
					expect(problem.operandA).toBeGreaterThanOrEqual(problem.operandB);
					expect(problem.correctAnswer).toBeGreaterThanOrEqual(0);
					expect(problem.correctAnswer).toBe(problem.operandA - problem.operandB);
					expect(problem.problemText).toMatch(/^\d+ - \d+ = \?$/);
				}
			}
		});
	});
});

describe("makeProblemKey", () => {
	it("creates a consistent key from problem properties", () => {
		const key = makeProblemKey({
			problemId: "any",
			problemText: "3 + 5 = ?",
			operationType: OperationType.ADD_BASIC,
			tier: Tier.ADDITION_BASIC,
			operandA: 3,
			operandB: 5,
			answerPosition: AnswerPosition.RESULT,
			correctAnswer: 8,
		});
		expect(key).toBe("ADD_BASIC:3:5:RESULT");
	});

	it("produces different keys for different problems", () => {
		const key1 = makeProblemKey({
			problemId: "1",
			problemText: "3 + 5 = ?",
			operationType: OperationType.ADD_BASIC,
			tier: Tier.ADDITION_BASIC,
			operandA: 3,
			operandB: 5,
			answerPosition: AnswerPosition.RESULT,
			correctAnswer: 8,
		});
		const key2 = makeProblemKey({
			problemId: "2",
			problemText: "4 + 5 = ?",
			operationType: OperationType.ADD_BASIC,
			tier: Tier.ADDITION_BASIC,
			operandA: 4,
			operandB: 5,
			answerPosition: AnswerPosition.RESULT,
			correctAnswer: 9,
		});
		expect(key1).not.toBe(key2);
	});
});
