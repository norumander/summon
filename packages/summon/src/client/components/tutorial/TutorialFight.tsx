/**
 * TutorialFight — orchestrates Model → Lead → Test phases.
 *
 * DI-1 exception: Model phase auto-plays cards without student input.
 * This implements DI's own "Model" instructional step.
 *
 * Narration is orchestrated imperatively (not via useEffect) to avoid
 * React cleanup killing async sequences mid-flight.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type VizType, generateTutorialProblems } from "../../../engine/tutorial-system.js";
import { DEMO_SKIP_FIGHT } from "../../../shared/feature-flags.js";
import type { Problem } from "../../../shared/index.js";
import { TIER_CONFIGS, type Tier } from "../../../shared/index.js";
import { CARD_COST, type Card, ECStep, HAND_SIZE } from "../../../shared/index.js";
import { getAudioManager } from "../../audio/audio-manager.js";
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

const PHASE_CLIPS: Record<string, string> = {
	model: "/audio/navigation/watch_this.mp3",
	lead: "/audio/navigation/your_turn.mp3",
	test: "/audio/navigation/now_you.mp3",
};

/** Build the audio clip path for a problem's read-aloud. */
function problemClipPath(p: Problem): string {
	const isSub = p.operationType?.includes("SUB");
	const isMissing = p.operationType === "MISSING_ADDEND";
	const op = isSub ? "minus" : "plus";
	if (isMissing) {
		return `/audio/problems/what_${op}_${p.operandB}_equals_${p.operandA + p.operandB}.mp3`;
	}
	return `/audio/problems/${p.operandA}_${op}_${p.operandB}.mp3`;
}

/** Build the audio clip path for a problem's summary sentence. */
function summaryClipPath(p: Problem): string {
	const isSub = p.operationType?.includes("SUB");
	const isMissing = p.operationType === "MISSING_ADDEND";
	const op = isSub ? "minus" : "plus";
	if (isMissing) {
		return `/audio/sentences/the_answer_is_${p.correctAnswer}.mp3`;
	}
	return `/audio/sentences/${p.operandA}_${op}_${p.operandB}_is_${p.correctAnswer}.mp3`;
}

function delay(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, ms));
}

/** Get viz type for a specific problem (handles MIXED tier). */
function getVizTypeForProblem(problem: Problem, defaultViz: VizType): VizType {
	if (problem.operationType.includes("SUB")) return "hp-subtract";
	if (problem.operationType === "MISSING_ADDEND") return "hp-gap";
	return defaultViz;
}

/** Play a clip via AudioManager directly (not through React hook). */
async function playClip(path: string): Promise<void> {
	try {
		await getAudioManager().play(path);
	} catch {
		// Swallow AbortError or load failures
	}
}

/** Preload clips for upcoming problems. */
function preloadProblems(problems: Problem[]) {
	const paths: string[] = [];
	for (const p of problems) {
		paths.push(problemClipPath(p));
		paths.push(summaryClipPath(p));
		for (let i = 1; i <= Math.min(p.correctAnswer, 20); i++) {
			paths.push(`/audio/counting/${numberToWord(i)}.mp3`);
		}
	}
	getAudioManager().preload([...new Set(paths)]).catch(() => {});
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
		if (s.currentTier === 6) return "star-count";
		if (cfg.operationType.includes("SUB")) return "hp-subtract";
		if (cfg.operationType === "MISSING_ADDEND") return "hp-gap";
		return "star-count";
	}) as VizType;

	// Generate all tutorial problems upfront
	const totalProblems = useMemo(() => {
		const total = tutorialDepth === "confident" ? 2 : tutorialDepth === "struggling" ? 7 : 6;
		return generateTutorialProblems(currentTier as Tier, Math.max(total, 8));
	}, [currentTier, tutorialDepth]);

	const [phaseLabel, setPhaseLabel] = useState<string | null>(null);
	const [modelVizActive, setModelVizActive] = useState(false);
	const [remodelProblem, setRemodelProblem] = useState<Problem | null>(null);
	const [leadRetries, setLeadRetries] = useState(0);
	const problemOffset = useRef(0);
	const runningRef = useRef(false); // prevents double-starts

	// Track which problem we're on across all phases
	const currentProblemIndex = problemOffset.current + tutorialProblemIndex;
	const currentProblem = useMemo(
		() => totalProblems[currentProblemIndex] ?? totalProblems[0],
		[totalProblems, currentProblemIndex],
	);

	// ─── Imperative: show phase label with audio ─────────
	const showPhaseLabel = useCallback(async (phase: string) => {
		const label = PHASE_LABELS[phase];
		const clip = PHASE_CLIPS[phase];
		if (!label) return;

		setPhaseLabel(label);
		if (clip) await playClip(clip);
		await delay(600);
		setPhaseLabel(null);
	}, []);

	// ─── Imperative: run one model problem ───────────────
	const runModelProblem = useCallback(
		async (problem: Problem, isFirst: boolean) => {
			// 1. Phase label on first problem only
			if (isFirst) {
				await showPhaseLabel("model");
			}

			// 2. Read the problem aloud
			await playClip(problemClipPath(problem));
			await delay(300);

			// 3. Show the visualization (MathVisualization will count with audio)
			setModelVizActive(true);

			// 4. Wait for viz to complete (handleModelVizComplete will be called)
			// — control passes to handleModelVizComplete via onComplete prop
		},
		[showPhaseLabel],
	);

	// ─── Kick off model phase on mount / phase change ────
	useEffect(() => {
		if (tutorialPhase !== "model" || !currentProblem || runningRef.current) return;
		runningRef.current = true;

		// Preload clips for all problems
		preloadProblems(totalProblems.slice(currentProblemIndex, currentProblemIndex + 5));

		runModelProblem(currentProblem, tutorialProblemIndex === 0);

		return () => {
			// Don't cancel the sequence — just mark not running so a new phase can start
		};
	}, [tutorialPhase, currentProblem, currentProblemIndex, tutorialProblemIndex, runModelProblem, totalProblems]);

	// ─── Model viz complete → summary → damage → advance ─
	const handleModelVizComplete = useCallback(async () => {
		setModelVizActive(false);

		if (!currentProblem) return;

		// Play summary sentence and wait
		await playClip(summaryClipPath(currentProblem));

		// Deal damage
		store.getState().applyTutorialDamage(tierConfig.damageOnCorrect);

		// Attack animation
		await triggerBattleAnim("hero-attack");
		await triggerBattleAnim("enemy-hit");

		// Pause before next
		await delay(800);

		// Advance
		const state = store.getState();
		const nextIdx = state.tutorialProblemIndex + 1;

		if (nextIdx >= state.tutorialProblemsInPhase) {
			// Phase complete
			problemOffset.current += state.tutorialProblemsInPhase;
			runningRef.current = false; // allow next phase to start
			store.getState().advanceTutorialPhase();
		} else {
			// Next problem in same phase
			store.getState().advanceTutorialProblem();
			// The store update triggers re-render → effect runs with new problem
			runningRef.current = false;

			// Get the next problem and run it
			const nextProblem = totalProblems[problemOffset.current + nextIdx];
			if (nextProblem) {
				runningRef.current = true;
				await runModelProblem(nextProblem, false);
			}
		}
	}, [currentProblem, store, tierConfig.damageOnCorrect, totalProblems, runModelProblem]);

	// ─── Lead/Test phase label (one-time on phase entry) ──
	const phaseLabelShownRef = useRef<string>("");
	useEffect(() => {
		if (tutorialPhase === "model" || tutorialPhase === "complete") return;
		if (phaseLabelShownRef.current === tutorialPhase) return;
		phaseLabelShownRef.current = tutorialPhase;

		showPhaseLabel(tutorialPhase);
	}, [tutorialPhase, showPhaseLabel]);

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
					await playClip("/audio/ui/correct.mp3");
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
				(async () => {
					await playClip("/audio/ui/not_quite.mp3");
					triggerBattleAnim("hero-ouch");
					await delay(400);
					if (leadRetries >= 2) {
						setLeadRetries(0);
					} else {
						setLeadRetries((r) => r + 1);
					}
					setRemodelProblem(problem);
				})();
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
					await playClip("/audio/ui/correct.mp3");
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");

					const state = store.getState();
					if (state.tutorialEnemyHp <= 0) {
						await triggerBattleAnim("enemy-defeat");
						await playClip("/audio/ui/enemy_defeated.mp3");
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
				(async () => {
					await playClip("/audio/ui/not_quite.mp3");
					triggerBattleAnim("hero-ouch");
					await delay(400);
					setRemodelProblem(problem);
				})();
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
		getAudioManager().stop();
		store.getState().completeTutorial();
	}, [store]);

	// ─── Scaffold for Lead phase ──────────────────────────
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
				onComplete={() => {}}
				narrate={false}
			/>
		);
	}, [tutorialPhase, storeProblem, currentProblem, vizType]);

	// ─── Cleanup on unmount ──────────────────────────────
	useEffect(() => {
		return () => {
			getAudioManager().stop();
		};
	}, []);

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
