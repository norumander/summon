/**
 * Draw Priority Algorithm
 *
 * Determines which card to draw when filling hand slots.
 * Priority order (highest first):
 *   0. Shape satisfaction (Tiers 1–2 dormant, best-effort)
 *   1. Error correction queue
 *   2. High-mistake problems (>2 errors in last 50, recency-weighted)
 *   3. Distributed practice / SRS dues
 *   4. Massed practice with draw floor (≥2 of every 5 draws)
 *   5. Current tier standard
 *
 * EC items are deferred by at most 1 draw event when massed practice floor forces.
 */

import {
	type LearningStateSnapshot,
	MASSED_PRACTICE_DRAW_FLOOR,
	type Problem,
	type ShapeType,
} from "../shared/index.js";
import type { ErrorCorrectionEntry } from "./error-correction.js";
import { generateProblem } from "./problem-generator.js";

/** Draw source tag — indicates why a card was drawn. */
export type DrawSource =
	| "error_correction"
	| "high_mistake"
	| "distributed_practice"
	| "massed_practice"
	| "standard"
	| "shape_satisfaction";

/** Result of a draw operation. */
export interface DrawResult {
	problem: Problem;
	source: DrawSource;
	isErrorCorrection: boolean;
	isMassedPractice: boolean;
}

/** Context needed by the draw algorithm for a single draw. */
export interface DrawContext {
	/** EC entries ready to be drawn (from getECCardsReadyToDraw) */
	ecCardsReady: ErrorCorrectionEntry[];
	/** Problems with high mistake rates */
	highMistakeProblems: Problem[];
	/** SRS-due problems */
	srsDueProblems: Problem[];
	/** Whether a massed practice block is active */
	massedPracticeActive: boolean;
	/** Remaining problems in the massed practice block */
	massedPracticeRemaining: number;
	/** Massed practice draws in the current 5-draw window */
	massedPracticeDrawCount: number;
	/** Total draws in the current 5-draw window */
	recentDrawCount: number;
	/** Enemy shape pattern (null if dormant / Tiers 1–2) */
	enemyShapePattern: ShapeType[] | null;
	/** Shapes already matched this turn */
	matchedShapes: ShapeType[];
	/** Full learning state snapshot (for standard generation fallback) */
	snapshot: LearningStateSnapshot;
}

/**
 * Check if the massed practice draw floor requires a massed practice draw.
 * Floor: at least MASSED_PRACTICE_DRAW_FLOOR (2) of every 5 draws must be massed practice.
 */
function massedPracticeFloorForces(ctx: DrawContext): boolean {
	if (!ctx.massedPracticeActive || ctx.massedPracticeRemaining <= 0) return false;

	const windowSize = 5;
	const drawsInWindow = ctx.recentDrawCount % windowSize;
	const remainingInWindow = windowSize - drawsInWindow;
	const massedNeeded = MASSED_PRACTICE_DRAW_FLOOR - ctx.massedPracticeDrawCount;

	// If remaining slots in window ≤ massed still needed, force massed
	return massedNeeded > 0 && remainingInWindow <= massedNeeded;
}

/**
 * Draw a card according to the priority algorithm.
 *
 * This function is deterministic given the same context — the randomness
 * comes from the problem generator for standard draws.
 */
export function drawCard(ctx: DrawContext): DrawResult {
	// Check if massed practice floor is forcing a massed draw
	const floorForces = massedPracticeFloorForces(ctx);

	// Priority 1: Error correction queue (highest non-shape priority)
	// EC always wins over massed practice floor
	if (ctx.ecCardsReady.length > 0) {
		const ecEntry = ctx.ecCardsReady[0];
		return {
			problem: ecEntry.problem,
			source: "error_correction",
			isErrorCorrection: true,
			isMassedPractice: false,
		};
	}

	// Massed practice floor forces a draw (priority escalation)
	// This happens before high-mistake and SRS when the floor demands it
	if (floorForces) {
		const problem = generateProblem(ctx.snapshot);
		return {
			problem,
			source: "massed_practice",
			isErrorCorrection: false,
			isMassedPractice: true,
		};
	}

	// Priority 2: High-mistake problems
	if (ctx.highMistakeProblems.length > 0) {
		return {
			problem: ctx.highMistakeProblems[0],
			source: "high_mistake",
			isErrorCorrection: false,
			isMassedPractice: false,
		};
	}

	// Priority 3: Distributed practice (SRS dues)
	if (ctx.srsDueProblems.length > 0) {
		return {
			problem: ctx.srsDueProblems[0],
			source: "distributed_practice",
			isErrorCorrection: false,
			isMassedPractice: false,
		};
	}

	// Priority 4: Massed practice (voluntary, not floor-forced)
	if (ctx.massedPracticeActive && ctx.massedPracticeRemaining > 0) {
		const problem = generateProblem(ctx.snapshot);
		return {
			problem,
			source: "massed_practice",
			isErrorCorrection: false,
			isMassedPractice: true,
		};
	}

	// Priority 5: Current tier standard draw
	const problem = generateProblem(ctx.snapshot);
	return {
		problem,
		source: "standard",
		isErrorCorrection: false,
		isMassedPractice: false,
	};
}
