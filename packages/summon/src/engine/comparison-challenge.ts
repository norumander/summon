/**
 * Comparison Challenge System (ADR-007)
 *
 * Enemy displays a comparison condition each card play.
 * After solving the math problem, if the answer satisfies
 * the comparison → bonus damage. If not → normal damage, no penalty.
 */

/** Comparison operator types. */
export type ComparisonOp = "greater" | "less" | "equal";

/** A comparison challenge displayed by the enemy. */
export interface ComparisonChallenge {
	/** The target number to compare against */
	targetNumber: number;
	/** The comparison operator */
	operator: ComparisonOp;
	/** Kid-friendly display text */
	displayText: string;
}

/**
 * Generate a random comparison challenge guaranteed to be satisfiable
 * by at least one answer in the hand.
 *
 * @param handAnswers - The correct answers of cards currently in hand.
 *   If empty, falls back to range-based generation.
 * @param minAnswer - Minimum possible answer for the tier.
 * @param maxAnswer - Maximum possible answer for the tier.
 */
export function generateComparison(
	minAnswer: number,
	maxAnswer: number,
	handAnswers: number[] = [],
): ComparisonChallenge {
	const operators: ComparisonOp[] = ["greater", "less", "equal"];

	if (handAnswers.length > 0) {
		const handMin = Math.min(...handAnswers);
		const handMax = Math.max(...handAnswers);

		// Pick a pivot answer that at least one card satisfies
		const pivotAnswer = handAnswers[Math.floor(Math.random() * handAnswers.length)];

		// Build candidate comparisons bounded by the hand's actual range
		// so the target feels relevant and doesn't trivially match everything
		const candidates: ComparisonChallenge[] = [];

		// "Equal to X" — always works with the pivot
		candidates.push({
			targetNumber: pivotAnswer,
			operator: "equal",
			displayText: formatComparison("equal", pivotAnswer),
		});

		// "Bigger than X" where X is between handMin and pivotAnswer-1
		// This creates a real split: some cards match, some don't
		if (pivotAnswer > handMin) {
			// Target between handMin and pivotAnswer-1 (inclusive)
			const target = handMin + Math.floor(Math.random() * (pivotAnswer - handMin));
			candidates.push({
				targetNumber: target,
				operator: "greater",
				displayText: formatComparison("greater", target),
			});
		}

		// "Smaller than X" where X is between pivotAnswer+1 and handMax
		if (pivotAnswer < handMax) {
			const target = pivotAnswer + 1 + Math.floor(Math.random() * (handMax - pivotAnswer));
			candidates.push({
				targetNumber: target,
				operator: "less",
				displayText: formatComparison("less", target),
			});
		}

		return candidates[Math.floor(Math.random() * candidates.length)];
	}

	// Fallback: range-based generation (no hand data)
	const operator = operators[Math.floor(Math.random() * operators.length)];
	let targetNumber: number;
	const range = maxAnswer - minAnswer;

	switch (operator) {
		case "greater":
			targetNumber = minAnswer + Math.floor(Math.random() * Math.max(1, range * 0.6));
			break;
		case "less":
			targetNumber = minAnswer + Math.ceil(range * 0.4 + Math.random() * (range * 0.6));
			break;
		case "equal":
			targetNumber = minAnswer + Math.floor(Math.random() * (range + 1));
			break;
	}

	return { targetNumber, operator, displayText: formatComparison(operator, targetNumber) };
}

/** Format comparison as kid-friendly text. */
function formatComparison(operator: ComparisonOp, target: number): string {
	switch (operator) {
		case "greater":
			return `Bigger than ${target}`;
		case "less":
			return `Smaller than ${target}`;
		case "equal":
			return `Equal to ${target}`;
	}
}

/** Check if an answer satisfies a comparison challenge. */
export function checkComparison(answer: number, challenge: ComparisonChallenge): boolean {
	switch (challenge.operator) {
		case "greater":
			return answer > challenge.targetNumber;
		case "less":
			return answer < challenge.targetNumber;
		case "equal":
			return answer === challenge.targetNumber;
	}
}

// ─── Adaptive Hint System (ADR-008) ──────────────────────

/** Difficulty levels — invisible to the student. */
export type HintDifficulty = "easy" | "medium" | "hard";

/** Delay before hints appear (ms). */
export const HINT_DELAYS: Record<HintDifficulty, number | null> = {
	easy: 3000,
	medium: 10000,
	hard: null, // no hints
};

/** Thresholds for match rate → difficulty. */
export const DIFFICULTY_THRESHOLDS = {
	easyBelow: 0.4,
	hardAbove: 0.7,
	windowSize: 10,
};

/** Determine difficulty from recent comparison match history. */
export function computeDifficulty(recentMatches: boolean[]): HintDifficulty {
	if (recentMatches.length < 3) return "easy"; // Not enough data, start easy

	const recent = recentMatches.slice(-DIFFICULTY_THRESHOLDS.windowSize);
	const matchRate = recent.filter(Boolean).length / recent.length;

	if (matchRate < DIFFICULTY_THRESHOLDS.easyBelow) return "easy";
	if (matchRate > DIFFICULTY_THRESHOLDS.hardAbove) return "hard";
	return "medium";
}

/** Check which cards in a hand satisfy a comparison challenge. */
export function getMatchingCardIndices(
	cardAnswers: number[],
	challenge: ComparisonChallenge,
): number[] {
	return cardAnswers
		.map((answer, index) => (checkComparison(answer, challenge) ? index : -1))
		.filter((i) => i >= 0);
}
