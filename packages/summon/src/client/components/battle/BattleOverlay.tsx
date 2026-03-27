/**
 * Battle Overlay — React DOM layer on top of battle scene.
 * Single-card flow (ADR-006): tap card → solve → result → next card auto-drawn.
 * Comparison challenge (ADR-007): enemy shows condition, bonus if met.
 * Adaptive hints (ADR-008): cards glow when they match the comparison.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { calculateDamage, calculateStarAward } from "../../../engine/combat.js";
import {
	type ComparisonChallenge,
	HINT_DELAYS,
	checkComparison,
	computeDifficulty,
	generateComparison,
	getMatchingCardIndices,
} from "../../../engine/comparison-challenge.js";
import { generateProblem } from "../../../engine/problem-generator.js";
import { DEMO_SKIP_FIGHT } from "../../../shared/feature-flags.js";
import {
	CARD_COST,
	type Card,
	ECStep,
	HAND_SIZE,
	TIER_CONFIGS,
	type Tier,
} from "../../../shared/index.js";
import { getAudioManager } from "../../audio/audio-manager.js";
import { useNarration } from "../../hooks/use-narration.js";
import { type AnswerResult, useGameStore } from "../../state/game-store.js";
import { AnswerOverlay } from "./AnswerOverlay.js";
import { triggerBattleAnim } from "./BattleScene.js";
import { CardHand } from "./CardHand.js";
import {
	type FeedbackItem,
	FeedbackToast,
	pickCorrectFeedback,
	pickWrongFeedback,
} from "./FeedbackToast.js";
import { StarCounter } from "./StarCounter.js";

/** Build the clip path for a problem's read-aloud. */
function problemClipPath(problem: {
	operationType: string;
	operandA: number;
	operandB: number;
}): string {
	const isSub = problem.operationType?.includes("SUB");
	const isMissing = problem.operationType === "MISSING_ADDEND";
	const op = isSub ? "minus" : "plus";
	if (isMissing) {
		return `/audio/problems/what_${op}_${problem.operandB}_equals_${problem.operandA + problem.operandB}.mp3`;
	}
	return `/audio/problems/${problem.operandA}_${op}_${problem.operandB}.mp3`;
}

export function BattleOverlay() {
	const store = useGameStore;
	const narration = useNarration();
	const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const [feedback, setFeedback] = useState<FeedbackItem | null>(null);
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const currentProblem = useGameStore((s) => s.currentProblem);
	const comparisonChallenge = useGameStore((s) => s.comparisonChallenge);
	const lastComparisonRef = useRef<string>("");

	// Narrate problem when overlay opens (centralized — not in AnswerOverlay)
	useEffect(() => {
		if (answerOverlayOpen && currentProblem) {
			narration.play(problemClipPath(currentProblem)).catch(() => {});
		}
	}, [answerOverlayOpen, currentProblem, narration]);

	// Narrate comparison challenge when it changes (single source of truth)
	useEffect(() => {
		if (!comparisonChallenge) return;
		const key = `${comparisonChallenge.operator}-${comparisonChallenge.targetNumber}`;
		if (lastComparisonRef.current === key) return;
		lastComparisonRef.current = key;

		const opKey =
			comparisonChallenge.operator === "greater"
				? "bigger_than"
				: comparisonChallenge.operator === "less"
					? "smaller_than"
					: "equal_to";
		// Delay so feedback ("You got it!") finishes before the intent is read
		const timer = setTimeout(() => {
			narration
				.play(`/audio/comparison/${opKey}_${comparisonChallenge.targetNumber}.mp3`)
				.catch(() => {});
		}, 1200);
		return () => clearTimeout(timer);
	}, [comparisonChallenge, narration]);

	// ─── Fill hand to HAND_SIZE ─────────────────────────
	const fillHand = useCallback(() => {
		const state = store.getState();
		const hand = [...state.hand];
		const progress = state.progress;
		if (!progress) return;

		while (hand.length < HAND_SIZE) {
			const snapshot = {
				progress,
				errorCorrectionQueue: state.errorCorrectionQueue.map((ec) => ({
					...ec,
					drawEventsSinceModel: 0,
					drawEventsSinceTest: 0,
				})),
				srsDueItems: state.srsQueue,
				sessionProblemCounts: new Map<string, number>(),
				currentHand: hand.map((c) => c.problem),
				massedPracticeActive: state.massedPracticeActive,
				massedPracticeRemaining: state.massedPracticeRemaining,
				massedPracticeDrawCount: 0,
				recentDrawCount: 0,
				recentAnswers: [],
			};

			const problem = generateProblem(snapshot);

			const card: Card = {
				problem,
				cost: CARD_COST,
				ecStep: ECStep.NONE,
				isErrorCorrection: false,
				isMassedPractice: false,
			};

			hand.push(card);
		}

		store.getState().setHand(hand);
	}, [store]);

	// ─── Generate new comparison challenge ──────────────
	const newComparison = useCallback(() => {
		const state = store.getState();
		const tierConfig = TIER_CONFIGS[state.currentTier as Tier];
		const maxAnswer = tierConfig.maxOperandA + tierConfig.maxOperandB;
		// Pass hand answers so the comparison is guaranteed satisfiable
		const handAnswers = state.hand.map((c) => c.problem.correctAnswer);
		const challenge = generateComparison(0, maxAnswer, handAnswers);
		store.getState().setComparisonChallenge(challenge);

		// Schedule hints based on adaptive difficulty
		const difficulty = computeDifficulty(state.comparisonMatchHistory);
		const delay = HINT_DELAYS[difficulty];

		if (hintTimerRef.current) clearTimeout(hintTimerRef.current);

		if (delay !== null) {
			hintTimerRef.current = setTimeout(() => {
				const currentState = store.getState();
				if (!currentState.comparisonChallenge) return;
				const answers = currentState.hand.map((c) => c.problem.correctAnswer);
				const matching = getMatchingCardIndices(
					answers,
					currentState.comparisonChallenge as ComparisonChallenge,
				);
				store.getState().setHintedCards(matching);
			}, delay);
		}
	}, [store]);

	// ─── Handle answer submission ───────────────────────
	// biome-ignore lint/correctness/useExhaustiveDependencies: narration is a module-level singleton, play is stable
	const handleAnswerSubmit = useCallback(
		(
			answer: number | null,
			_responseTimeMs: number,
			_hadInputActivity: boolean,
			_wasTimeout: boolean,
		) => {
			getAudioManager().stop();
			const state = store.getState();
			const problem = state.currentProblem;
			if (!problem) return;

			const isCorrect = answer === problem.correctAnswer;

			// Find the card being played (need isErrorCorrection for damage calc)
			const playedCard = state.hand.find((c) => c.problem.problemId === problem.problemId);

			// Check comparison challenge match
			let comparisonMatched = false;
			if (isCorrect && state.comparisonChallenge && answer !== null) {
				comparisonMatched = checkComparison(
					answer,
					state.comparisonChallenge as ComparisonChallenge,
				);
				store.getState().recordComparisonMatch(comparisonMatched);
			}

			// Heart-based damage: full heart (intent matched or EC), half heart (intent missed)
			const damage = calculateDamage({
				isCorrect,
				intentMatched: comparisonMatched,
				isErrorCorrection: playedCard?.isErrorCorrection ?? false,
			});

			const starsAwarded = calculateStarAward({
				roomType: state.roomType,
				isCorrect,
				isFirstAttempt: true,
			});

			const result: AnswerResult = {
				isCorrect,
				wasFirstAttempt: true,
				damage,
				starsAwarded,
				enemyDefeated: state.enemyHearts - damage <= 0,
			};

			// Apply result
			state.applyAnswerResult(result);

			// Remove played card
			const cardIndex = playedCard ? state.hand.indexOf(playedCard) : -1;
			if (cardIndex >= 0) {
				store.getState().removeCardFromHand(cardIndex);
			}

			// Show floating damage
			if (isCorrect && damage > 0) {
				const showDamage = (window as unknown as Record<string, unknown>).__showDamage as
					| ((v: number) => void)
					| undefined;
				showDamage?.(damage);
			}

			// Show + narrate feedback
			const fb = isCorrect ? pickCorrectFeedback() : pickWrongFeedback();
			setFeedback(fb);
			narration.play(fb.clipPath).catch(() => {});

			// Play animations, then refill hand + new comparison
			(async () => {
				if (isCorrect) {
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");
					if (result.enemyDefeated) {
						await triggerBattleAnim("enemy-defeat");
						narration.play("/audio/ui/enemy_defeated.mp3").catch(() => {});
						store.getState().completeCurrentNode();
						return;
					}
				} else {
					await triggerBattleAnim("hero-ouch");
				}

				// Auto-draw next card and new comparison (single-card flow)
				setTimeout(() => {
					fillHand();

					// Don't show comparison during error correction —
					// EC cards always deal full heart damage, intent is irrelevant
					const nextState = store.getState();
					const nextCard = nextState.hand[0];
					if (nextCard?.isErrorCorrection) {
						store.getState().setComparisonChallenge(null);
					} else {
						newComparison();
					}
				}, 200);
			})();
		},
		[store, fillHand, newComparison],
	);

	// ─── Initial setup when encounter starts ────────────
	const enemyHearts = useGameStore((s) => s.enemyHearts);
	const handLength = useGameStore((s) => s.hand.length);
	const hasProgress = useGameStore((s) => s.progress !== null);
	const runPhase = useGameStore((s) => s.runPhase);
	const hintedCardIndices = useGameStore((s) => s.hintedCardIndices);
	const _inTutorialLead = useGameStore((s) => s.inTutorialLead);
	// When _inTutorialLead is true, suppress EC protocol and accuracy window updates.
	// Guard with: if (!_inTutorialLead) { ... } when EC/mastery are wired to UI.

	useEffect(() => {
		if (hasProgress && enemyHearts > 0 && handLength === 0 && runPhase === "fight") {
			fillHand();
			newComparison();
		}
	}, [hasProgress, enemyHearts, handLength, runPhase, fillHand, newComparison]);

	// Cleanup hint timer
	useEffect(() => {
		return () => {
			if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
		};
	}, []);

	const handleSkipFight = useCallback(() => {
		getAudioManager().stop();
		const state = store.getState();
		// Award max stars for the skipped encounter (demo only)
		const maxStarsPerFight = state.roomType === "MYSTERY" ? 10 : 5;
		store.getState().applyAnswerResult({
			isCorrect: true,
			wasFirstAttempt: true,
			damage: state.enemyHearts, // Kill instantly
			starsAwarded: maxStarsPerFight,
			enemyDefeated: true,
		});
		// Also fill accuracy window so tier unlock works in demo
		const progress = store.getState().progress;
		if (progress) {
			const tier = progress.currentActiveTier;
			const mastery = progress.tierMastery[tier as Tier] ?? {
				accuracyWindow: [],
				isMastered: false,
				masteredAt: null,
				regressionFlag: false,
			};
			store.getState().updateTierMastery(tier as Tier, {
				...mastery,
				accuracyWindow: [...mastery.accuracyWindow, true, true, true, true, true],
			});
		}
		store.getState().completeCurrentNode();
	}, [store]);

	return (
		<>
			<StarCounter />
			<CardHand hintedIndices={hintedCardIndices} />
			<AnswerOverlay onSubmit={handleAnswerSubmit} />
			<FeedbackToast feedback={feedback} onDone={() => setFeedback(null)} />

			{DEMO_SKIP_FIGHT && (
				<button
					type="button"
					onClick={handleSkipFight}
					style={{
						position: "absolute",
						top: "var(--space-md)",
						right: "var(--space-md)",
						padding: "var(--space-xs) var(--space-sm)",
						fontSize: "var(--font-size-small)",
						background: "rgba(255, 255, 255, 0.1)",
						color: "var(--color-text-muted)",
						borderRadius: "var(--radius-sm)",
						border: "1px solid var(--color-text-muted)",
						opacity: 0.5,
						zIndex: 10,
					}}
				>
					Skip (demo)
				</button>
			)}
		</>
	);
}
