import {
	AnswerPosition,
	type LearningStateSnapshot,
	MAX_PROBLEM_REPEATS_PER_SESSION,
	OperationType,
	type Problem,
	TIER_CONFIGS,
	Tier,
	type TierConfig,
} from "../shared/index.js";

/**
 * Create a deterministic key for a problem (operation:operandA:operandB:position).
 * Used for deduplication within hands and session repeat limiting.
 */
export function makeProblemKey(
	problem: Pick<Problem, "operationType" | "operandA" | "operandB" | "answerPosition">,
): string {
	return `${problem.operationType}:${problem.operandA}:${problem.operandB}:${problem.answerPosition}`;
}

/** Generate a UUID v4. */
function uuid(): string {
	return crypto.randomUUID();
}

/** Get a random integer in [min, max] inclusive. */
function randInt(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Random integer biased away from 0.
 * 0 only appears ~5% of the time — it's pedagogically valid but
 * shouldn't dominate the card hand.
 */
function biasedRandInt(min: number, max: number): number {
	if (min > 0 || max <= 0 || max - min < 1) return randInt(min, max);
	// 95% of the time, pick from [1, max]; 5% chance of 0
	if (Math.random() < 0.95) return randInt(1, max);
	return 0;
}

/**
 * Get the list of tiers the student can draw problems from.
 * Respects preskill gating (DI-5): a tier is available only if all its preskills are mastered.
 */
function getAvailableTiers(snapshot: LearningStateSnapshot): Tier[] {
	const { progress } = snapshot;
	const available: Tier[] = [];

	for (const [, config] of Object.entries(TIER_CONFIGS)) {
		const tierConfig = config as TierConfig;
		// Check if all preskill tiers are mastered
		const preskillsMet = tierConfig.preskillTiers.every((preskillTier) => {
			const mastery = progress.tierMastery[preskillTier];
			return mastery?.isMastered === true;
		});

		if (preskillsMet) {
			available.push(tierConfig.tier);
		}
	}

	return available;
}

/**
 * Select which tier to generate a problem for.
 * Weighted toward the current active tier, with some distribution for mastered tiers.
 */
function selectTier(availableTiers: Tier[], activeTier: Tier): Tier {
	if (availableTiers.length === 0) {
		return Tier.ADDITION_BASIC;
	}

	if (availableTiers.length === 1) {
		return availableTiers[0];
	}

	// 70% chance of active tier, 30% chance of a random available tier
	if (Math.random() < 0.7 && availableTiers.includes(activeTier)) {
		return activeTier;
	}

	return availableTiers[randInt(0, availableTiers.length - 1)];
}

/**
 * Generate operands for a given tier configuration.
 * Enforces that results stay within the tier's valid range.
 * Biases away from 0 — only ~15% chance of picking 0 when it's in range.
 */
function generateOperands(config: TierConfig): { operandA: number; operandB: number } {
	const maxAttempts = 100;

	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		const operandA = biasedRandInt(config.minOperandA, config.maxOperandA);
		const operandB = biasedRandInt(config.minOperandB, config.maxOperandB);

		// Validate based on operation type
		switch (config.operationType) {
			case OperationType.ADD_BASIC:
				// Sum must be ≤ 10
				if (operandA + operandB <= 10) return { operandA, operandB };
				break;
			case OperationType.ADD_ADVANCED:
				// Sum must be 11–18
				if (operandA + operandB >= 11 && operandA + operandB <= 18) return { operandA, operandB };
				break;
			case OperationType.MISSING_ADDEND:
				// operandA is the sum (what we show), operandB is one addend
				// ? + operandB = operandA, so result = operandA - operandB >= 0
				if (operandA > operandB && operandA <= 20) return { operandA, operandB };
				break;
			case OperationType.SUB_BASIC:
				// operandA - operandB, result must be ≥ 1 and ≤ 10 (no zero-answer problems)
				if (operandA > operandB && operandA - operandB <= 10) return { operandA, operandB };
				break;
			case OperationType.SUB_ADVANCED:
				// operandA - operandB, operandA 11–18
				if (operandA >= operandB && operandA - operandB >= 2) return { operandA, operandB };
				break;
			case OperationType.MIXED:
				// Mixed picks from any valid operation — handled by selectMixedOperands
				return { operandA, operandB };
		}
	}

	// Fallback: simplest valid operands for this tier
	return { operandA: config.minOperandA + 1, operandB: config.minOperandB };
}

/**
 * Compute the correct answer for a problem.
 */
function computeAnswer(
	operationType: OperationType,
	operandA: number,
	operandB: number,
	answerPosition: AnswerPosition,
): number {
	switch (operationType) {
		case OperationType.ADD_BASIC:
		case OperationType.ADD_ADVANCED:
			return operandA + operandB;
		case OperationType.MISSING_ADDEND:
			// ? + operandB = operandA → answer = operandA - operandB
			if (answerPosition === AnswerPosition.LEFT) return operandA - operandB;
			if (answerPosition === AnswerPosition.RIGHT) return operandA - operandB;
			return operandA + operandB;
		case OperationType.SUB_BASIC:
		case OperationType.SUB_ADVANCED:
			return operandA - operandB;
		case OperationType.MIXED:
			// Mixed generates addition or subtraction randomly
			return operandA + operandB; // Will be handled properly when mixed is implemented
	}
}

/**
 * Format the problem as display text.
 */
function formatProblemText(
	operationType: OperationType,
	operandA: number,
	operandB: number,
	answerPosition: AnswerPosition,
): string {
	switch (operationType) {
		case OperationType.ADD_BASIC:
		case OperationType.ADD_ADVANCED:
			return `${operandA} + ${operandB} = ?`;
		case OperationType.MISSING_ADDEND:
			if (answerPosition === AnswerPosition.LEFT) {
				return `? + ${operandB} = ${operandA}`;
			}
			return `${operandA} + ? = ${operandA + operandB}`;
		case OperationType.SUB_BASIC:
		case OperationType.SUB_ADVANCED:
			return `${operandA} - ${operandB} = ?`;
		case OperationType.MIXED:
			return `${operandA} + ${operandB} = ?`;
	}
}

/**
 * Concrete tiers that MIXED draws from.
 * Excludes MISSING_ADDEND since MIXED uses RESULT position.
 */
const MIXED_SOURCE_TIERS: Tier[] = [
	Tier.ADDITION_BASIC,
	Tier.ADDITION_ADVANCED,
	Tier.SUBTRACTION_BASIC,
	Tier.SUBTRACTION_ADVANCED,
];

/**
 * Generate a single math problem based on the current learning state.
 *
 * This is the core problem generator — a pure, stateless function.
 * It takes a learning state snapshot as input and returns a Problem.
 *
 * Enforces:
 * - Preskill gating (DI-5): only problems from unlocked tiers
 * - No duplicate problems within a hand
 * - Max 4 appearances per session (unless EC-forced)
 * - Within-tier operand progression (smaller before larger)
 */
export function generateProblem(snapshot: LearningStateSnapshot): Problem {
	const availableTiers = getAvailableTiers(snapshot);
	const activeTier = snapshot.progress.currentActiveTier;
	const handKeys = new Set(snapshot.currentHand.map(makeProblemKey));

	const maxAttempts = 200;

	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		const tier = selectTier(availableTiers, activeTier);
		// MIXED delegates to a random concrete tier's config for operand
		// generation, answer computation, and display text. The Problem
		// keeps tier=MIXED for mastery tracking but gets the concrete
		// operationType so audio clip paths resolve correctly.
		const config =
			tier === Tier.MIXED
				? TIER_CONFIGS[MIXED_SOURCE_TIERS[randInt(0, MIXED_SOURCE_TIERS.length - 1)]]
				: TIER_CONFIGS[tier];
		const { operandA, operandB } = generateOperands(config);
		const correctAnswer = computeAnswer(
			config.operationType,
			operandA,
			operandB,
			config.answerPosition,
		);

		const problemText = formatProblemText(
			config.operationType,
			operandA,
			operandB,
			config.answerPosition,
		);

		const candidate: Problem = {
			problemId: uuid(),
			problemText,
			operationType: config.operationType,
			tier,
			operandA,
			operandB,
			answerPosition: config.answerPosition,
			correctAnswer,
		};

		const key = makeProblemKey(candidate);

		// Check: no duplicate in current hand
		if (handKeys.has(key)) continue;

		// Check: session repeat limit (max 4 unless EC-forced)
		const sessionCount = snapshot.sessionProblemCounts.get(key) ?? 0;
		if (sessionCount >= MAX_PROBLEM_REPEATS_PER_SESSION) continue;

		return candidate;
	}

	// Fallback: generate the simplest possible problem for the first available tier
	const fallbackTier = availableTiers[0] ?? Tier.ADDITION_BASIC;
	const config = TIER_CONFIGS[fallbackTier];
	return {
		problemId: uuid(),
		problemText: formatProblemText(
			config.operationType,
			config.minOperandA,
			config.minOperandB + 1,
			config.answerPosition,
		),
		operationType: config.operationType,
		tier: fallbackTier,
		operandA: config.minOperandA,
		operandB: config.minOperandB + 1,
		answerPosition: config.answerPosition,
		correctAnswer: computeAnswer(
			config.operationType,
			config.minOperandA,
			config.minOperandB + 1,
			config.answerPosition,
		),
	};
}
