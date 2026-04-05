// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ECStep, Tier } from "../../shared/enums.js";
import type {
	ErrorCorrectionEntry,
	StudentProgressState,
} from "../../shared/types.js";
import { createToolHandlers } from "../bridge-handlers.js";
import { useGameStore } from "../state/game-store.js";

describe("bridge tool handlers", () => {
	let navigate: ReturnType<typeof vi.fn>;
	let handlers: ReturnType<typeof createToolHandlers>;

	beforeEach(() => {
		useGameStore.getState().reset();
		navigate = vi.fn();
		handlers = createToolHandlers(navigate);
	});

	describe("start_game", () => {
		it("navigates to /home and returns status", async () => {
			const result = await handlers.start_game({});
			expect(navigate).toHaveBeenCalledWith("/home");
			expect(result).toEqual({
				status: "ok",
				message: "Game opened at home screen",
				currentTier: null,
				tierName: null,
			});
		});

		it("includes current tier when progress exists", async () => {
			useGameStore.setState({
				progress: {
					studentId: "s1",
					tierMastery: {},
					currentActiveTier: Tier.MISSING_ADDEND,
					totalProblemsAttempted: 10,
					totalSessions: 2,
					updatedAt: new Date().toISOString(),
				},
			});

			const result = await handlers.start_game({});
			expect(result).toMatchObject({
				status: "ok",
				currentTier: Tier.MISSING_ADDEND,
				tierName: "Missing Addend",
			});
		});
	});

	describe("get_progress", () => {
		it("returns no_progress when student has not started", async () => {
			const result = await handlers.get_progress({});
			expect(result).toEqual({
				status: "no_progress",
				message: "Student has not started playing yet",
			});
		});

		it("returns tier mastery and overall stats", async () => {
			const progress: StudentProgressState = {
				studentId: "s1",
				tierMastery: {
					[Tier.ADDITION_BASIC]: {
						accuracyWindow: [
							true,
							true,
							true,
							false,
							true,
							true,
							true,
							true,
							true,
							true,
						],
						isMastered: true,
						masteredAt: "2026-01-01T00:00:00Z",
						regressionFlag: false,
					},
				},
				currentActiveTier: Tier.ADDITION_ADVANCED,
				totalProblemsAttempted: 50,
				totalSessions: 5,
				updatedAt: new Date().toISOString(),
			};
			useGameStore.setState({ progress });

			const result = (await handlers.get_progress({})) as Record<
				string,
				unknown
			>;
			expect(result.status).toBe("ok");
			expect(result.currentTier).toBe(Tier.ADDITION_ADVANCED);
			expect(result.currentTierName).toBe("Addition (Advanced)");
			expect(result.totalProblems).toBe(50);
			expect(result.totalSessions).toBe(5);

			const mastery = result.tierMastery as Array<Record<string, unknown>>;
			expect(mastery).toHaveLength(1);
			expect(mastery[0].tier).toBe(Tier.ADDITION_BASIC);
			expect(mastery[0].mastered).toBe(true);
			expect(mastery[0].accuracy).toBe(90); // 9/10
			expect(mastery[0].recentAnswers).toBe(10);
		});
	});

	describe("get_stats", () => {
		it("returns no_progress when student has not started", async () => {
			const result = await handlers.get_stats({});
			expect(result).toEqual({
				status: "no_progress",
				message: "Student has not started playing yet",
			});
		});

		it("returns session and queue stats", async () => {
			useGameStore.setState({
				progress: {
					studentId: "s1",
					tierMastery: {},
					currentActiveTier: Tier.SUBTRACTION_BASIC,
					totalProblemsAttempted: 30,
					totalSessions: 3,
					updatedAt: new Date().toISOString(),
				},
				starsEarned: 8,
				starsPossible: 10,
				errorCorrectionQueue: [
					{
						problemId: "p1",
						problem: {} as ErrorCorrectionEntry["problem"],
						ecStep: ECStep.MODEL_SHOWN,
						drawEventsSinceModel: 0,
						drawEventsSinceTest: 0,
					},
				],
				srsQueue: [],
			});

			const result = (await handlers.get_stats({})) as Record<
				string,
				unknown
			>;
			expect(result.status).toBe("ok");
			expect(result.totalProblems).toBe(30);
			expect(result.errorCorrectionQueueSize).toBe(1);
			expect(result.srsQueueSize).toBe(0);
			expect(result.sessionStarsEarned).toBe(8);
			expect(result.sessionAccuracy).toBe(80);
		});
	});

	describe("get_recent_mistakes", () => {
		it("returns empty list when no mistakes", async () => {
			const result = (await handlers.get_recent_mistakes({})) as Record<
				string,
				unknown
			>;
			expect(result.status).toBe("ok");
			expect(result.count).toBe(0);
			expect(result.totalInQueue).toBe(0);
		});

		it("returns mistakes with correct fields", async () => {
			const entry: ErrorCorrectionEntry = {
				problemId: "p1",
				problem: {
					problemId: "p1",
					problemText: "3 + 5 = ?",
					operationType: "ADD_BASIC" as never,
					tier: Tier.ADDITION_BASIC,
					operandA: 3,
					operandB: 5,
					answerPosition: "RESULT" as never,
					correctAnswer: 8,
				},
				ecStep: ECStep.MODEL_SHOWN,
				drawEventsSinceModel: 1,
				drawEventsSinceTest: 0,
			};
			useGameStore.setState({ errorCorrectionQueue: [entry] });

			const result = (await handlers.get_recent_mistakes({})) as Record<
				string,
				unknown
			>;
			expect(result.count).toBe(1);
			const mistakes = result.mistakes as Array<Record<string, unknown>>;
			expect(mistakes[0].problemText).toBe("3 + 5 = ?");
			expect(mistakes[0].correctAnswer).toBe(8);
			expect(mistakes[0].tierName).toBe("Addition (Basic)");
			expect(mistakes[0].ecStep).toBe(ECStep.MODEL_SHOWN);
		});

		it("respects limit parameter", async () => {
			const entries: ErrorCorrectionEntry[] = Array.from(
				{ length: 5 },
				(_, i) => ({
					problemId: `p${i}`,
					problem: {
						problemId: `p${i}`,
						problemText: `${i} + 1 = ?`,
						operationType: "ADD_BASIC" as never,
						tier: Tier.ADDITION_BASIC,
						operandA: i,
						operandB: 1,
						answerPosition: "RESULT" as never,
						correctAnswer: i + 1,
					},
					ecStep: ECStep.MODEL_SHOWN,
					drawEventsSinceModel: 0,
					drawEventsSinceTest: 0,
				}),
			);
			useGameStore.setState({ errorCorrectionQueue: entries });

			const result = (await handlers.get_recent_mistakes({
				limit: 2,
			})) as Record<string, unknown>;
			expect(result.count).toBe(2);
			expect(result.totalInQueue).toBe(5);
		});
	});
});
