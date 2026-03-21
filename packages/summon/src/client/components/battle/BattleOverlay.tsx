/**
 * Battle Overlay — React DOM layer on top of Pixi canvas.
 * Composes all battle UI: cards, energy, stars, answer input, end turn.
 * Wires game engine to UI actions.
 */

import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { calculateDamage, calculateStarAward } from "../../../engine/combat.js";
import { generateProblem } from "../../../engine/problem-generator.js";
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
import { CardHand } from "./CardHand.js";
import { EndTurnButton } from "./EndTurnButton.js";
import { EnemyDisplay } from "./EnemyDisplay.js";
import { EnergyPips } from "./EnergyPips.js";
import { StarCounter } from "./StarCounter.js";

export function BattleOverlay() {
	const navigate = useNavigate();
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

			// Apply result
			state.applyAnswerResult(result);

			// Remove played card from hand
			const cardIndex = state.hand.findIndex((c) => c.problem.problemId === problem.problemId);
			if (cardIndex >= 0) {
				store.getState().removeCardFromHand(cardIndex);
			}

			// Check enemy defeat
			if (result.enemyDefeated) {
				setTimeout(() => {
					store.getState().completeCurrentNode();
				}, 600);
			}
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
	const encounterComplete = useGameStore((s) => s.encounterComplete);
	const runMap = useGameStore((s) => s.runMap);
	const currentTier = useGameStore((s) => s.currentTier);

	useEffect(() => {
		if (hasProgress && enemyHp > 0 && handLength === 0 && !encounterComplete) {
			fillHand();
		}
	}, [hasProgress, enemyHp, handLength, encounterComplete, fillHand]);

	const handleSelectNode = useCallback(
		(nodeId: number) => {
			if (!runMap) return;
			const node = runMap.nodes.find((n) => n.id === nodeId);
			if (!node) return;

			// Boss defeated → summary
			if (node.type === "boss" && node.completed) {
				navigate("/summary");
				return;
			}

			store.getState().advanceToNode(nodeId);
			store.getState().startEncounter(node, currentTier);
		},
		[runMap, currentTier, store, navigate],
	);

	// Show node selection when encounter is complete
	if (encounterComplete && runMap) {
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		const nextNodeIds = currentNode?.nextNodes ?? [];
		const nextNodes = nextNodeIds
			.map((id) => runMap.nodes.find((n) => n.id === id))
			.filter(Boolean);
		const isBossDefeated = currentNode?.type === "boss";

		if (isBossDefeated) {
			// Auto-navigate to summary after boss
			setTimeout(() => navigate("/summary"), 800);
			return (
				<div
					style={{
						position: "absolute",
						inset: 0,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						zIndex: 100,
						fontSize: "2rem",
						fontWeight: 700,
						color: "var(--color-accent)",
					}}
				>
					Victory!
				</div>
			);
		}

		return (
			<>
				<StarCounter />
				<div
					style={{
						position: "absolute",
						inset: 0,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "center",
						gap: "var(--space-xl)",
						zIndex: 100,
						background: "rgba(0, 0, 0, 0.5)",
					}}
				>
					<h2 style={{ fontSize: "1.75rem", color: "var(--color-correct)" }}>Enemy Defeated!</h2>
					<p style={{ color: "var(--color-text-muted)" }}>Choose your next path:</p>
					<div style={{ display: "flex", gap: "var(--space-xl)" }}>
						{nextNodes.map((node) => {
							if (!node) return null;
							const icon = node.type === "mystery" ? "❓" : node.type === "boss" ? "👑" : "⚔️";
							const label =
								node.type === "mystery" ? "Mystery Room" : node.type === "boss" ? "Boss" : "Fight";
							return (
								<button
									key={node.id}
									type="button"
									onClick={() => handleSelectNode(node.id)}
									style={{
										display: "flex",
										flexDirection: "column",
										alignItems: "center",
										gap: "var(--space-sm)",
										padding: "var(--space-lg)",
										borderRadius: "var(--radius-lg)",
										background: "var(--color-bg-surface)",
										border: "2px solid var(--color-accent)",
										minWidth: 120,
										cursor: "pointer",
									}}
								>
									<span style={{ fontSize: "2rem" }}>{icon}</span>
									<span style={{ fontWeight: 600 }}>{label}</span>
									<span
										style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}
									>
										HP: {node.enemyHp}
									</span>
								</button>
							);
						})}
					</div>
				</div>
			</>
		);
	}

	return (
		<>
			<StarCounter />
			<EnemyDisplay />
			<EnergyPips />
			<CardHand />
			<EndTurnButton onEndTurn={handleEndTurn} />
			<AnswerOverlay onSubmit={handleAnswerSubmit} />
		</>
	);
}
