import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	ECStep,
	type LearningStateSnapshot,
	OperationType,
	type Problem,
	type SRSEntry,
	ShapeType,
	type StudentProgressState,
	Tier,
} from "../shared/index.js";
import { type DrawContext, drawCard } from "./draw-priority.js";
import type { ErrorCorrectionEntry as ECEntry } from "./error-correction.js";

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

function makeECEntry(overrides: Partial<ECEntry> = {}): ECEntry {
	return {
		problemId: "ec-prob-1",
		problem: makeProblem({ problemId: "ec-prob-1", operandA: 7, operandB: 2 }),
		ecStep: ECStep.MODEL_SHOWN,
		drawEventAtModel: 0,
		drawEventAtTest: null,
		fullDamage: true,
		...overrides,
	};
}

function _makeSRSEntry(overrides: Partial<SRSEntry> = {}): SRSEntry {
	return {
		srsId: "srs-1",
		studentId: "test-student",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		intervalDays: 1,
		easeFactor: 2.5,
		nextDueAt: new Date(Date.now() - 86400000).toISOString(), // overdue
		lastReviewedAt: new Date(Date.now() - 172800000).toISOString(),
		consecutiveCorrect: 3,
		...overrides,
	};
}

function defaultProgress(): StudentProgressState {
	return {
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
}

function defaultSnapshot(overrides: Partial<LearningStateSnapshot> = {}): LearningStateSnapshot {
	return {
		progress: defaultProgress(),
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

function defaultContext(overrides: Partial<DrawContext> = {}): DrawContext {
	return {
		ecCardsReady: [],
		highMistakeProblems: [],
		srsDueProblems: [],
		massedPracticeActive: false,
		massedPracticeRemaining: 0,
		massedPracticeDrawCount: 0,
		recentDrawCount: 0,
		enemyShapePattern: null,
		matchedShapes: [],
		snapshot: defaultSnapshot(),
		...overrides,
	};
}

describe("drawCard", () => {
	describe("priority 1: error correction queue", () => {
		it("draws an EC card when one is ready", () => {
			const ecEntry = makeECEntry();
			const ctx = defaultContext({ ecCardsReady: [ecEntry] });
			const result = drawCard(ctx);

			expect(result.source).toBe("error_correction");
			expect(result.problem.problemId).toBe("ec-prob-1");
		});

		it("prioritizes EC over standard draws", () => {
			const ecEntry = makeECEntry();
			const ctx = defaultContext({ ecCardsReady: [ecEntry] });
			const result = drawCard(ctx);

			expect(result.source).toBe("error_correction");
		});
	});

	describe("priority 4: massed practice with draw floor", () => {
		it("draws massed practice when block is active", () => {
			const ctx = defaultContext({
				massedPracticeActive: true,
				massedPracticeRemaining: 5,
				massedPracticeDrawCount: 0,
				recentDrawCount: 0,
			});
			const result = drawCard(ctx);

			expect(result.source).toBe("massed_practice");
		});

		it("enforces draw floor: at least 2 of every 5 draws are massed practice", () => {
			// 3 non-massed draws already happened, floor should force massed
			const ctx = defaultContext({
				massedPracticeActive: true,
				massedPracticeRemaining: 5,
				massedPracticeDrawCount: 0,
				recentDrawCount: 3,
			});
			const result = drawCard(ctx);

			expect(result.source).toBe("massed_practice");
		});

		it("defers EC by at most 1 draw when massed practice floor forces", () => {
			const ecEntry = makeECEntry();
			// Massed practice floor is forcing, but EC exists
			// EC should still win (priority 1 > priority 4)
			const ctx = defaultContext({
				ecCardsReady: [ecEntry],
				massedPracticeActive: true,
				massedPracticeRemaining: 5,
				massedPracticeDrawCount: 0,
				recentDrawCount: 3,
			});
			const result = drawCard(ctx);

			// EC takes priority — massed practice defers
			expect(result.source).toBe("error_correction");
		});
	});

	describe("priority 3: distributed practice (SRS)", () => {
		it("draws an SRS due problem when available", () => {
			const srsProblem = makeProblem({ problemId: "srs-prob", operandA: 1, operandB: 2 });
			const ctx = defaultContext({ srsDueProblems: [srsProblem] });
			const result = drawCard(ctx);

			expect(result.source).toBe("distributed_practice");
		});

		it("EC takes priority over SRS", () => {
			const ecEntry = makeECEntry();
			const srsProblem = makeProblem({ problemId: "srs-prob" });
			const ctx = defaultContext({
				ecCardsReady: [ecEntry],
				srsDueProblems: [srsProblem],
			});
			const result = drawCard(ctx);

			expect(result.source).toBe("error_correction");
		});
	});

	describe("priority 2: high-mistake problems", () => {
		it("draws a high-mistake problem when available", () => {
			const highMistake = makeProblem({ problemId: "hm-prob", operandA: 6, operandB: 7 });
			const ctx = defaultContext({ highMistakeProblems: [highMistake] });
			const result = drawCard(ctx);

			expect(result.source).toBe("high_mistake");
		});

		it("EC takes priority over high-mistake", () => {
			const ecEntry = makeECEntry();
			const highMistake = makeProblem({ problemId: "hm-prob" });
			const ctx = defaultContext({
				ecCardsReady: [ecEntry],
				highMistakeProblems: [highMistake],
			});
			const result = drawCard(ctx);

			expect(result.source).toBe("error_correction");
		});
	});

	describe("priority 5: current tier standard", () => {
		it("falls back to standard generation when no special draws needed", () => {
			const ctx = defaultContext();
			const result = drawCard(ctx);

			expect(result.source).toBe("standard");
			expect(result.problem).toBeDefined();
		});
	});

	describe("priority 0: shape satisfaction (dormant Tiers 1-2)", () => {
		it("attempts shape matching when enemy pattern exists", () => {
			const progress: StudentProgressState = {
				...defaultProgress(),
				currentActiveTier: Tier.MISSING_ADDEND,
				tierMastery: {
					[Tier.ADDITION_BASIC]: {
						accuracyWindow: Array(20).fill(true),
						isMastered: true,
						masteredAt: new Date().toISOString(),
						regressionFlag: false,
					},
					[Tier.ADDITION_ADVANCED]: {
						accuracyWindow: Array(20).fill(true),
						isMastered: true,
						masteredAt: new Date().toISOString(),
						regressionFlag: false,
					},
					[Tier.MISSING_ADDEND]: {
						accuracyWindow: [],
						isMastered: false,
						masteredAt: null,
						regressionFlag: false,
					},
				},
			};
			const snapshot = defaultSnapshot({
				progress,
				enemyShapePattern: [
					ShapeType.SPLIT_CIRCLE,
					ShapeType.TRIANGLE_RIGHT,
					ShapeType.SPLIT_CIRCLE,
				],
				matchedShapes: [],
			});
			const ctx = defaultContext({
				enemyShapePattern: [
					ShapeType.SPLIT_CIRCLE,
					ShapeType.TRIANGLE_RIGHT,
					ShapeType.SPLIT_CIRCLE,
				],
				matchedShapes: [],
				snapshot,
			});
			const result = drawCard(ctx);

			// Should produce a valid card — shape satisfaction is best-effort
			expect(result.problem).toBeDefined();
		});
	});
});
