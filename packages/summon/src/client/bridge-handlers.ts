/**
 * Bridge Tool Handlers
 *
 * Implementations for ChatBridge tool invocations.
 * Reads from the Zustand game store and triggers navigation.
 *
 * Tools: start_game, get_progress, get_stats, get_recent_mistakes
 */

import { Tier } from "../shared/enums.js";
import { useGameStore } from "./state/game-store.js";

const TIER_NAMES: Record<number, string> = {
	[Tier.ADDITION_BASIC]: "Addition (Basic)",
	[Tier.ADDITION_ADVANCED]: "Addition (Advanced)",
	[Tier.MISSING_ADDEND]: "Missing Addend",
	[Tier.SUBTRACTION_BASIC]: "Subtraction (Basic)",
	[Tier.SUBTRACTION_ADVANCED]: "Subtraction (Advanced)",
	[Tier.MIXED]: "Mixed Operations",
};

export function createToolHandlers(navigate: (path: string) => void) {
	return {
		start_game: async () => {
			const { progress } = useGameStore.getState();
			navigate("/home");
			return {
				status: "ok",
				message: "Game opened at home screen",
				currentTier: progress?.currentActiveTier ?? null,
				tierName: progress
					? (TIER_NAMES[progress.currentActiveTier] ?? null)
					: null,
			};
		},

		get_progress: async () => {
			const { progress } = useGameStore.getState();
			if (!progress) {
				return {
					status: "no_progress",
					message: "Student has not started playing yet",
				};
			}

			const tierMastery = Object.entries(progress.tierMastery).map(
				([tier, state]) => {
					const tierNum = Number(tier);
					if (!state) {
						return {
							tier: tierNum,
							name: TIER_NAMES[tierNum] ?? `Tier ${tierNum}`,
							mastered: false,
							accuracy: 0,
							recentAnswers: 0,
							regressionFlag: false,
						};
					}
					const window = state.accuracyWindow;
					const accuracy =
						window.length > 0
							? Math.round(
									(window.filter(Boolean).length /
										window.length) *
										100,
								)
							: 0;
					return {
						tier: tierNum,
						name: TIER_NAMES[tierNum] ?? `Tier ${tierNum}`,
						mastered: state.isMastered,
						accuracy,
						recentAnswers: window.length,
						regressionFlag: state.regressionFlag,
					};
				},
			);

			return {
				status: "ok",
				currentTier: progress.currentActiveTier,
				currentTierName: TIER_NAMES[progress.currentActiveTier],
				tierMastery,
				totalProblems: progress.totalProblemsAttempted,
				totalSessions: progress.totalSessions,
			};
		},

		get_stats: async () => {
			const { progress, errorCorrectionQueue, srsQueue, starsEarned, starsPossible } =
				useGameStore.getState();
			if (!progress) {
				return {
					status: "no_progress",
					message: "Student has not started playing yet",
				};
			}

			return {
				status: "ok",
				totalProblems: progress.totalProblemsAttempted,
				totalSessions: progress.totalSessions,
				errorCorrectionQueueSize: errorCorrectionQueue.length,
				srsQueueSize: srsQueue.length,
				currentTier: progress.currentActiveTier,
				currentTierName: TIER_NAMES[progress.currentActiveTier],
				sessionStarsEarned: starsEarned,
				sessionStarsPossible: starsPossible,
				sessionAccuracy:
					starsPossible > 0
						? Math.round((starsEarned / starsPossible) * 100)
						: 0,
			};
		},

		get_recent_mistakes: async (params: Record<string, unknown>) => {
			const { errorCorrectionQueue } = useGameStore.getState();
			const limit =
				typeof params.limit === "number" ? params.limit : 10;

			const mistakes = errorCorrectionQueue
				.slice(0, limit)
				.map((entry) => ({
					problemId: entry.problemId,
					problemText: entry.problem.problemText,
					operationType: entry.problem.operationType,
					tier: entry.problem.tier,
					tierName:
						TIER_NAMES[entry.problem.tier] ??
						`Tier ${entry.problem.tier}`,
					correctAnswer: entry.problem.correctAnswer,
					ecStep: entry.ecStep,
				}));

			return {
				status: "ok",
				count: mistakes.length,
				totalInQueue: errorCorrectionQueue.length,
				mistakes,
			};
		},
	};
}
