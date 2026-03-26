/**
 * TutorialFight — orchestrates Model → Lead → Test phases.
 *
 * DI-1 exception: Model phase auto-plays cards without student input.
 * This implements DI's own "Model" instructional step.
 *
 * Renders BattleScene with tutorial enemy (🎯) and manages phase transitions.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type VizType, generateTutorialProblems } from "../../../engine/tutorial-system.js";
import { DEMO_SKIP_FIGHT } from "../../../shared/feature-flags.js";
import type { Problem } from "../../../shared/index.js";
import { TIER_CONFIGS, type Tier } from "../../../shared/index.js";
import { CARD_COST, type Card, ECStep, HAND_SIZE } from "../../../shared/index.js";
import { useNarration } from "../../hooks/use-narration.js";
import { numberToWord } from "../../audio/number-words.js";
import { useGameStore } from "../../state/game-store.js";
import { AnswerOverlay } from "../battle/AnswerOverlay.js";
import { BattleScene, triggerBattleAnim } from "../battle/BattleScene.js";
import { CardHand } from "../battle/CardHand.js";
import { StarCounter } from "../battle/StarCounter.js";
import { MathVisualization } from "./MathVisualization.js";

/** Phase labels shown briefly at the start of each phase. */
const PHASE_LABELS: Record<string, string> = {
	model: "Watch This!",
	lead: "Your Turn!",
	test: "Now You!",
};

/** Get viz type for a specific problem (handles MIXED tier). */
function getVizTypeForProblem(problem: Problem, defaultViz: VizType): VizType {
	if (problem.operationType.includes("SUB")) return "hp-subtract";
	if (problem.operationType === "MISSING_ADDEND") return "hp-gap";
	return defaultViz;
}

export function TutorialFight() {
	const store = useGameStore;
	const tutorialPhase = useGameStore((s) => s.tutorialPhase);
	const tutorialDepth = useGameStore((s) => s.tutorialDepth);
	const tutorialProblemIndex = useGameStore((s) => s.tutorialProblemIndex);
	const currentTier = useGameStore((s) => s.currentTier);

	const tierConfig = TIER_CONFIGS[currentTier as Tier];
	const vizType = useGameStore((s) => {
		const cfg = TIER_CONFIGS[s.currentTier as Tier];
		if (s.currentTier === 6) return "star-count"; // MIXED default
		if (cfg.operationType.includes("SUB")) return "hp-subtract";
		if (cfg.operationType === "MISSING_ADDEND") return "hp-gap";
		return "star-count";
	}) as VizType;

	// Generate all tutorial problems upfront
	const totalProblems = useMemo(() => {
		const total = tutorialDepth === "confident" ? 2 : tutorialDepth === "struggling" ? 7 : 6;
		return generateTutorialProblems(currentTier as Tier, Math.max(total, 8));
	}, [currentTier, tutorialDepth]);

	const narration = useNarration();

	const [phaseLabel, setPhaseLabel] = useState<string | null>(null);
	const [modelVizActive, setModelVizActive] = useState(false);
	const [remodelProblem, setRemodelProblem] = useState<Problem | null>(null);
	const [leadRetries, setLeadRetries] = useState(0);
	const problemOffset = useRef(0);

	// Track which problem we're on across all phases (memoized to prevent re-triggers on re-render)
	const currentProblemIndex = problemOffset.current + tutorialProblemIndex;
	const currentProblem = useMemo(
		() => totalProblems[currentProblemIndex] ?? totalProblems[0],
		[totalProblems, currentProblemIndex],
	);

	// ─── Phase label display ──────────────────────────────
	useEffect(() => {
		const label = PHASE_LABELS[tutorialPhase];
		if (label) {
			setPhaseLabel(label);
			const timer = setTimeout(() => setPhaseLabel(null), 1500);
			return () => clearTimeout(timer);
		}
		setPhaseLabel(null);
	}, [tutorialPhase]);

	// ─── Narration sequencing (centralized) ──────────────
	// Single effect handles: phase label → problem read-aloud → viz start
	// Prevents overlap by sequencing with async/await
	const lastNarratedRef = useRef<string>("");

	useEffect(() => {
		if (!tutorialPhase || tutorialPhase === "complete" || !currentProblem) return;

		// Guard: don't re-narrate the same problem (prevents alt-tab re-trigger)
		const narrationKey = `${tutorialPhase}-${currentProblem.problemId}`;
		if (lastNarratedRef.current === narrationKey) return;
		lastNarratedRef.current = narrationKey;

		let cancelled = false;

		(async () => {
			// 1. Preload upcoming clips
			const clipPaths: string[] = [];
			const upcoming = totalProblems.slice(
				currentProblemIndex,
				currentProblemIndex + (store.getState().tutorialProblemsInPhase ?? 3),
			);
			for (const p of upcoming) {
				const isSub = p.operationType?.includes("SUB");
				const op = isSub ? "minus" : "plus";
				clipPaths.push(`/audio/problems/${p.operandA}_${op}_${p.operandB}.mp3`);
				for (let i = 1; i <= Math.min(p.correctAnswer, 20); i++) {
					clipPaths.push(`/audio/counting/${numberToWord(i)}.mp3`);
				}
			}
			narration.preload([...new Set(clipPaths)]).catch(() => {});

			// 2. Play phase label (only on first problem of phase)
			if (tutorialProblemIndex === 0) {
				const clipMap: Record<string, string> = {
					model: "/audio/navigation/watch_this.mp3",
					lead: "/audio/navigation/your_turn.mp3",
					test: "/audio/navigation/now_you.mp3",
				};
				const phaseClip = clipMap[tutorialPhase];
				if (phaseClip) {
					await narration.play(phaseClip).catch(() => {});
					if (cancelled) return;
					// Brief pause after phase label before starting
					await new Promise((r) => setTimeout(r, 600));
					if (cancelled) return;
				}
			}

			// 3. For model phase: play problem read-aloud, then start viz
			if (tutorialPhase === "model") {
				const isSub = currentProblem.operationType?.includes("SUB");
				const isMissing = currentProblem.operationType === "MISSING_ADDEND";
				const op = isSub ? "minus" : "plus";
				const clipId = isMissing
					? `problems/what_${op}_${currentProblem.operandB}_equals_${currentProblem.operandA + currentProblem.operandB}`
					: `problems/${currentProblem.operandA}_${op}_${currentProblem.operandB}`;
				await narration.play(`/audio/${clipId}.mp3`).catch(() => {});
				if (cancelled) return;

				// Now start viz — audio is done, no overlap
				setModelVizActive(true);
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [tutorialPhase, currentProblem, currentProblemIndex, tutorialProblemIndex, totalProblems, narration, store]);

	const handleModelVizComplete = useCallback(() => {
		setModelVizActive(false);

		(async () => {
			// Play summary sentence and wait for it to finish
			if (currentProblem) {
				const isSub = currentProblem.operationType?.includes("SUB");
				const isMissing = currentProblem.operationType === "MISSING_ADDEND";
				const op = isSub ? "minus" : "plus";
				const answer = currentProblem.correctAnswer;
				const summaryClip = isMissing
					? `sentences/the_answer_is_${answer}`
					: `sentences/${currentProblem.operandA}_${op}_${currentProblem.operandB}_is_${answer}`;
				await narration.play(`/audio/${summaryClip}.mp3`).catch(() => {});
			}

			// Auto-deal damage
			store.getState().applyTutorialDamage(tierConfig.damageOnCorrect);

			// Wait for attack animation to finish
			await triggerBattleAnim("hero-attack");
			await triggerBattleAnim("enemy-hit");

			// Pause before advancing so audio doesn't overlap
			await new Promise((r) => setTimeout(r, 800));

			// Advance to next model problem or next phase
			const state = store.getState();
			const nextIdx = state.tutorialProblemIndex + 1;
			if (nextIdx >= state.tutorialProblemsInPhase) {
				problemOffset.current += state.tutorialProblemsInPhase;
				store.getState().advanceTutorialPhase();
			} else {
				store.getState().advanceTutorialProblem();
			}
		})();
	}, [store, tierConfig.damageOnCorrect, currentProblem, narration]);

	// ─── LEAD PHASE: guided with scaffold ─────────────────
	const handleLeadAnswer = useCallback(
		(answer: number | null, _responseTimeMs: number, _hadInput: boolean, _wasTimeout: boolean) => {
			const problem = store.getState().currentProblem ?? currentProblem;
			if (!problem) return;
			const isCorrect = answer === problem.correctAnswer;

			store.getState().closeAnswerOverlay();
			setRemodelProblem(null);

			if (isCorrect) {
				store.getState().applyTutorialDamage(tierConfig.damageOnCorrect);
				setLeadRetries(0);

				(async () => {
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");

					const state = store.getState();
					const nextIdx = state.tutorialProblemIndex + 1;
					if (nextIdx >= state.tutorialProblemsInPhase) {
						problemOffset.current += state.tutorialProblemsInPhase;
						store.getState().advanceTutorialPhase();
					} else {
						store.getState().advanceTutorialProblem();
					}
				})();
			} else {
				// Wrong — show re-model for the SPECIFIC problem the user got wrong
				triggerBattleAnim("hero-ouch");
				setTimeout(() => {
					if (leadRetries >= 2) {
						setLeadRetries(0);
					} else {
						setLeadRetries((r) => r + 1);
					}
					setRemodelProblem(problem);
				}, 400);
			}
		},
		[currentProblem, store, tierConfig.damageOnCorrect, leadRetries],
	);

	// ─── TEST PHASE: standard gameplay ────────────────────
	const handleTestAnswer = useCallback(
		(answer: number | null, _responseTimeMs: number, _hadInput: boolean, _wasTimeout: boolean) => {
			const problem = store.getState().currentProblem ?? currentProblem;
			if (!problem) return;
			const isCorrect = answer === problem.correctAnswer;

			store.getState().closeAnswerOverlay();
			setRemodelProblem(null);

			if (isCorrect) {
				store.getState().applyTutorialDamage(tierConfig.damageOnCorrect);

				(async () => {
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");

					const state = store.getState();
					if (state.tutorialEnemyHp <= 0) {
						await triggerBattleAnim("enemy-defeat");
						store.getState().completeTutorial();
						return;
					}

					const nextIdx = state.tutorialProblemIndex + 1;
					if (nextIdx >= state.tutorialProblemsInPhase) {
						store.getState().completeTutorial();
					} else {
						store.getState().advanceTutorialProblem();
					}
				})();
			} else {
				// Show re-model for the SPECIFIC problem the user got wrong
				triggerBattleAnim("hero-ouch");
				setTimeout(() => setRemodelProblem(problem), 400);
			}
		},
		[currentProblem, store, tierConfig.damageOnCorrect],
	);

	// ─── Build card hand for Lead/Test phases ─────────────
	const hand: Card[] = useMemo(() => {
		if (tutorialPhase === "model") return [];
		const startIdx = problemOffset.current + tutorialProblemIndex;
		const remaining = totalProblems.slice(startIdx, startIdx + HAND_SIZE);
		return remaining.map((p) => ({
			problem: p,
			shape: tierConfig.shape,
			cost: CARD_COST,
			ecStep: ECStep.NONE,
			isErrorCorrection: false,
			isMassedPractice: false,
		}));
	}, [tutorialPhase, tutorialProblemIndex, totalProblems, tierConfig.shape]);

	// Set hand in store for CardHand to render
	useEffect(() => {
		if (tutorialPhase === "lead" || tutorialPhase === "test") {
			store.getState().setHand(hand);
		}
	}, [hand, tutorialPhase, store]);

	// ─── Skip tutorial (demo) ─────────────────────────────
	const handleSkip = useCallback(() => {
		store.getState().completeTutorial();
	}, [store]);

	// ─── Scaffold for Lead phase ──────────────────────────
	// Use the store's currentProblem (the card the user actually tapped),
	// not the tutorial's internal tracking, so the scaffold matches the overlay.
	const storeProblem = useGameStore((s) => s.currentProblem);
	const scaffold = useMemo(() => {
		const problem = storeProblem ?? currentProblem;
		if (tutorialPhase !== "lead" || !problem) return undefined;
		const pViz = getVizTypeForProblem(problem, vizType);
		return (
			<MathVisualization
				type={pViz}
				operandA={problem.operandA}
				operandB={problem.operandB}
				answer={problem.correctAnswer}
				speed="slow"
				onComplete={() => setModelVizActive(false)}
			/>
		);
	}, [tutorialPhase, storeProblem, currentProblem, vizType]);

	// ─── RENDER ───────────────────────────────────────────

	if (tutorialPhase === "complete") return null;

	return (
		<div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
			<BattleScene />
			<StarCounter />

			{/* Phase label */}
			{phaseLabel && (
				<div
					style={{
						position: "absolute",
						top: "35%",
						left: "50%",
						transform: "translate(-50%, -50%)",
						fontSize: "2rem",
						fontWeight: 700,
						color: "var(--color-accent)",
						background: "rgba(0, 0, 0, 0.8)",
						padding: "12px 32px",
						borderRadius: "16px",
						border: "2px solid var(--color-accent)",
						zIndex: 90,
						pointerEvents: "none",
						animation: "tutorialLabelFade 1.5s ease-out forwards",
					}}
				>
					{phaseLabel}
				</div>
			)}

			{/* Model phase: auto-play visualization */}
			{tutorialPhase === "model" && modelVizActive && currentProblem && (
				<div
					style={{
						position: "absolute",
						top: "40%",
						left: "50%",
						transform: "translate(-50%, -50%)",
						background: "rgba(0, 0, 0, 0.85)",
						padding: "24px",
						borderRadius: "16px",
						zIndex: 80,
						textAlign: "center",
					}}
				>
					<div style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 12 }}>
						{currentProblem.problemText}
					</div>
					<MathVisualization
						type={getVizTypeForProblem(currentProblem, vizType)}
						operandA={currentProblem.operandA}
						operandB={currentProblem.operandB}
						answer={currentProblem.correctAnswer}
						speed={tutorialDepth === "confident" ? "fast" : "slow"}
						onComplete={handleModelVizComplete}
					/>
				</div>
			)}

			{/* Lead phase: cards + scaffold overlay */}
			{tutorialPhase === "lead" && (
				<>
					<CardHand />
					<AnswerOverlay
						onSubmit={handleLeadAnswer}
						scaffold={modelVizActive ? undefined : scaffold}
					/>
				</>
			)}

			{/* Test phase: standard card play */}
			{tutorialPhase === "test" && (
				<>
					<CardHand />
					<AnswerOverlay onSubmit={handleTestAnswer} />
				</>
			)}

			{/* Re-model overlay (for wrong answers in Lead/Test) */}
			{remodelProblem && (
				<div
					style={{
						position: "absolute",
						top: "30%",
						left: "50%",
						transform: "translate(-50%, -50%)",
						background: "rgba(0, 0, 0, 0.9)",
						padding: "20px",
						borderRadius: "12px",
						zIndex: 95,
						textAlign: "center",
					}}
				>
					<div
						style={{
							fontSize: "1.25rem",
							fontWeight: 700,
							marginBottom: 8,
							color: "var(--color-accent)",
						}}
					>
						{remodelProblem.problemText}
					</div>
					<MathVisualization
						type={getVizTypeForProblem(remodelProblem, vizType)}
						operandA={remodelProblem.operandA}
						operandB={remodelProblem.operandB}
						answer={remodelProblem.correctAnswer}
						speed="normal"
						onComplete={() => setRemodelProblem(null)}
					/>
				</div>
			)}

			{/* Skip button (demo) */}
			{DEMO_SKIP_FIGHT && (
				<button
					type="button"
					onClick={handleSkip}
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
						zIndex: 95,
					}}
				>
					Skip tutorial
				</button>
			)}

			<style>{`
				@keyframes tutorialLabelFade {
					0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
					20% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
					80% { opacity: 1; }
					100% { opacity: 0; }
				}
				@media (prefers-reduced-motion: reduce) {
					@keyframes tutorialLabelFade { 0%, 100% { opacity: 1; transform: translate(-50%, -50%); } }
				}
			`}</style>
		</div>
	);
}
