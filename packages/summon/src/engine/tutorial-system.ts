/**
 * Tutorial System Engine
 *
 * Computes tutorial depth from accuracy window, generates tutorial config
 * (problem counts per phase, enemy hearts), and produces tutorial problems.
 *
 * DI-1 exception: The Model phase auto-plays cards without student input.
 * This is a controlled exception implementing DI's own "Model" instructional
 * step — the student watches, not solves. Limited to 1-2 problems per tutorial.
 */

import {
	type LearningStateSnapshot,
	MASTERY_WINDOW_SIZE,
	type Problem,
	type StudentProgressState,
	TIER_CONFIGS,
	Tier,
} from "../shared/index.js";
import { FULL_HEART } from "./combat.js";
import { generateProblem } from "./problem-generator.js";

// ─── Tutorial Depth ─────────────────────────────────────

export type TutorialDepth = "confident" | "learning" | "struggling" | "first";

const TUTORIAL_CONFIDENT_THRESHOLD = 0.8;
const TUTORIAL_STRUGGLING_THRESHOLD = 0.5;

/**
 * Compute tutorial depth from the student's accuracy window for a tier.
 * - Empty or <20 entries → "first" (new concept, full teaching)
 * - >80% → "confident" (quick warm-up)
 * - 50-80% → "learning" (standard teaching)
 * - <50% → "struggling" (deep teaching with extra modeling)
 */
export function computeTutorialDepth(accuracyWindow: boolean[]): TutorialDepth {
	if (accuracyWindow.length < MASTERY_WINDOW_SIZE) return "first";

	const recent = accuracyWindow.slice(-MASTERY_WINDOW_SIZE);
	const accuracy = recent.filter(Boolean).length / recent.length;

	if (accuracy > TUTORIAL_CONFIDENT_THRESHOLD) return "confident";
	if (accuracy < TUTORIAL_STRUGGLING_THRESHOLD) return "struggling";
	return "learning";
}

// ─── Tutorial Config ────────────────────────────────────

export type VizType = "star-count" | "hp-subtract" | "hp-gap";

export interface TutorialConfig {
	depth: TutorialDepth;
	modelCount: number;
	leadCount: number;
	testCount: number;
	/** Enemy hearts in half-heart units (2 per problem in the tutorial). */
	enemyHearts: number;
	vizType: VizType;
	tier: Tier;
}

/** Problem counts per depth level. */
const DEPTH_PARAMS: Record<TutorialDepth, { model: number; lead: number; test: number }> = {
	confident: { model: 1, lead: 0, test: 1 },
	learning: { model: 1, lead: 2, test: 2 },
	struggling: { model: 2, lead: 3, test: 2 },
	first: { model: 2, lead: 2, test: 2 },
};

/** Visualization type per tier. MIXED uses star-count as default, overridden per-problem at render. */
const TIER_VIZ: Record<Tier, VizType> = {
	[Tier.ADDITION_BASIC]: "star-count",
	[Tier.ADDITION_ADVANCED]: "star-count",
	[Tier.MISSING_ADDEND]: "hp-gap",
	[Tier.SUBTRACTION_BASIC]: "hp-subtract",
	[Tier.SUBTRACTION_ADVANCED]: "hp-subtract",
	[Tier.MIXED]: "star-count",
};

/**
 * Generate a tutorial config for a given depth and tier.
 * Includes problem counts per phase, enemy hearts, and visualization type.
 */
export function getTutorialConfig(depth: TutorialDepth, tier: Tier): TutorialConfig {
	const params = DEPTH_PARAMS[depth];
	const total = params.model + params.lead + params.test;

	return {
		depth,
		tier,
		vizType: TIER_VIZ[tier],
		modelCount: params.model,
		leadCount: params.lead,
		testCount: params.test,
		enemyHearts: total * FULL_HEART,
	};
}

// ─── Tutorial Problem Generation ────────────────────────

/**
 * Generate tutorial problems for a specific tier.
 * Uses the existing problem generator with a minimal learning state snapshot.
 */
export function generateTutorialProblems(tier: Tier, count: number): Problem[] {
	const problems: Problem[] = [];

	const progress: StudentProgressState = {
		studentId: "tutorial",
		tierMastery: {
			[tier]: {
				accuracyWindow: [],
				isMastered: false,
				masteredAt: null,
				regressionFlag: false,
			},
		},
		currentActiveTier: tier,
		totalProblemsAttempted: 0,
		totalSessions: 0,
		updatedAt: new Date().toISOString(),
	};

	// For subtraction tiers, we need to mark prerequisite tiers as mastered
	// so the problem generator will produce problems for this tier
	const preskills = TIER_CONFIGS[tier].preskillTiers;
	for (const preskill of preskills) {
		progress.tierMastery[preskill] = {
			accuracyWindow: Array(20).fill(true),
			isMastered: true,
			masteredAt: new Date().toISOString(),
			regressionFlag: false,
		};
	}

	const maxAttempts = count * 20;
	let attempts = 0;

	while (problems.length < count && attempts < maxAttempts) {
		attempts++;
		const snapshot: LearningStateSnapshot = {
			progress,
			errorCorrectionQueue: [],
			srsDueItems: [],
			sessionProblemCounts: new Map(),
			currentHand: problems,
			massedPracticeActive: false,
			massedPracticeRemaining: 0,
			massedPracticeDrawCount: 0,
			recentDrawCount: 0,
			recentAnswers: [],
		};

		const problem = generateProblem(snapshot);
		// Only keep problems that match the target tier
		if (problem.tier === tier) {
			problems.push(problem);
		}
	}

	return problems;
}
