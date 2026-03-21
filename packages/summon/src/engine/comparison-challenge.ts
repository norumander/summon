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

/** Generate a random comparison challenge appropriate for the answer range. */
export function generateComparison(minAnswer: number, maxAnswer: number): ComparisonChallenge {
	const operators: ComparisonOp[] = ["greater", "less", "equal"];
	const operator = operators[Math.floor(Math.random() * operators.length)];

	// Pick a target that makes the challenge achievable but not trivial
	let targetNumber: number;
	const range = maxAnswer - minAnswer;

	switch (operator) {
		case "greater":
			// Target in lower-mid range so some answers can be bigger
			targetNumber = minAnswer + Math.floor(Math.random() * Math.max(1, range * 0.6));
			break;
		case "less":
			// Target in upper-mid range so some answers can be smaller
			targetNumber = minAnswer + Math.ceil(range * 0.4 + Math.random() * (range * 0.6));
			break;
		case "equal":
			// Pick a specific achievable answer
			targetNumber = minAnswer + Math.floor(Math.random() * (range + 1));
			break;
	}

	const displayText = formatComparison(operator, targetNumber);

	return { targetNumber, operator, displayText };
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
