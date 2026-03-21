/**
 * Battle Overlay — React DOM layer on top of Pixi canvas.
 * Composes all battle UI: cards, energy, stars, answer input, end turn.
 * Wires game engine to UI actions.
 */

import { useCallback, useEffect } from "react";
import { calculateDamage, calculateStarAward } from "../../../engine/combat.js";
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
import { type AnswerResult, useGameStore } from "../../state/game-store.js";
import { AnswerOverlay } from "./AnswerOverlay.js";
import { triggerBattleAnim } from "./BattleScene.js";
import { CardHand } from "./CardHand.js";
import { EndTurnButton } from "./EndTurnButton.js";
import { EnergyPips } from "./EnergyPips.js";
import { StarCounter } from "./StarCounter.js";

export function BattleOverlay() {
	const store = useGameStore;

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
				enemyShapePattern: state.shapePattern,
				matchedShapes: state.matchedShapes,
			};

			const problem = generateProblem(snapshot);
			const tierConfig = TIER_CONFIGS[problem.tier as Tier];

			const card: Card = {
				problem,
				shape: tierConfig.shape,
				cost: CARD_COST,
				ecStep: ECStep.NONE,
				isErrorCorrection: false,
				isMassedPractice: false,
			};

			hand.push(card);
		}

		store.getState().setHand(hand);
	}, [store]);

	const handleAnswerSubmit = useCallback(
		(
			answer: number | null,
			_responseTimeMs: number,
			_hadInputActivity: boolean,
			_wasTimeout: boolean,
		) => {
			const state = store.getState();
			const problem = state.currentProblem;
			if (!problem) return;

			const isCorrect = answer === problem.correctAnswer;
			const tierConfig = TIER_CONFIGS[state.currentTier as Tier];
			const shapeMatchingActive = tierConfig.shapeMatchingActive;

			const damage = calculateDamage({
				isCorrect,
				isFirstAttempt: true, // Simplified — full EC tracking in integration
				isErrorCorrection: false,
				isShapeMatched: !shapeMatchingActive, // Dormant = always matched
				shapeMatchingActive,
				damageOnCorrect: tierConfig.damageOnCorrect,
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
				enemyDefeated: state.enemyHp - damage <= 0,
			};

			// Apply result to store
			state.applyAnswerResult(result);

			// Remove played card from hand
			const cardIndex = state.hand.findIndex((c) => c.problem.problemId === problem.problemId);
			if (cardIndex >= 0) {
				store.getState().removeCardFromHand(cardIndex);
			}

			// Show floating damage number
			if (isCorrect && damage > 0) {
				const showDamage = (window as Record<string, unknown>).__showDamage as
					| ((v: number) => void)
					| undefined;
				showDamage?.(damage);
			}

			// Play animations
			(async () => {
				if (isCorrect) {
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");
					if (result.enemyDefeated) {
						await triggerBattleAnim("enemy-defeat");
						store.getState().completeCurrentNode();
					}
				} else {
					await triggerBattleAnim("hero-ouch");
				}
			})();
		},
		[store],
	);

	const handleEndTurn = useCallback(() => {
		store.getState().endTurn();
		// Fill hand at start of new turn
		setTimeout(fillHand, 100);
	}, [store, fillHand]);

	// Fill initial hand when encounter starts
	const enemyHp = useGameStore((s) => s.enemyHp);
	const handLength = useGameStore((s) => s.hand.length);
	const hasProgress = useGameStore((s) => s.progress !== null);
	const runPhase = useGameStore((s) => s.runPhase);

	useEffect(() => {
		if (hasProgress && enemyHp > 0 && handLength === 0 && runPhase === "fight") {
			fillHand();
		}
	}, [hasProgress, enemyHp, handLength, runPhase, fillHand]);

	const handleSkipFight = useCallback(() => {
		store.getState().completeCurrentNode();
	}, [store]);

	return (
		<>
			<StarCounter />
			<EnergyPips />
			<CardHand />
			<EndTurnButton onEndTurn={handleEndTurn} />
			<AnswerOverlay onSubmit={handleAnswerSubmit} />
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
