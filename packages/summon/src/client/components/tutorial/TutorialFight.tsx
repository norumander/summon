/**
 * TutorialFight — orchestrates Model → Lead → Test phases.
 *
 * DI-1 exception: Model phase auto-plays cards without student input.
 *
 * KEY ARCHITECTURE: TutorialFight owns ALL counting state and audio.
 * MathVisualization is a pure display component — it receives count/done
 * as props and renders them. No effects, no audio, no timers in the viz.
 * This eliminates the class of bugs where React effect cleanup kills
 * async audio sequences or multiple components fight over playback.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FULL_HEART } from "../../../engine/combat.js";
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
import {
	type FeedbackItem,
	FeedbackToast,
	pickCorrectFeedback,
	pickWrongFeedback,
} from "../battle/FeedbackToast.js";
import { StarCounter } from "../battle/StarCounter.js";
import { MathVisualization } from "./MathVisualization.js";

// ─── Audio helpers (imperative, not React) ────────────

const PHASE_CLIPS: Record<string, string> = {
	model: "/audio/navigation/watch_this.mp3",
	lead: "/audio/navigation/your_turn.mp3",
	test: "/audio/navigation/now_you.mp3",
};

const PAUSE_MS: Record<string, number> = {
	slow: 300,
	normal: 150,
	fast: 50,
};

function delay(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, ms));
}

async function playClip(path: string): Promise<void> {
	try {
		await getAudioManager().play(path);
	} catch {
		// Swallow AbortError or load failures
	}
}

function problemClipPath(p: Problem): string {
	const isSub = p.operationType?.includes("SUB");
	const isMissing = p.operationType === "MISSING_ADDEND";
	const op = isSub ? "minus" : "plus";
	if (isMissing) {
		return `/audio/problems/what_${op}_${p.operandB}_equals_${p.operandA + p.operandB}.mp3`;
	}
	return `/audio/problems/${p.operandA}_${op}_${p.operandB}.mp3`;
}

function summaryClipPath(p: Problem): string {
	const isSub = p.operationType?.includes("SUB");
	const isMissing = p.operationType === "MISSING_ADDEND";
	const op = isSub ? "minus" : "plus";
	if (isMissing) {
		return `/audio/sentences/the_answer_is_${p.correctAnswer}.mp3`;
	}
	return `/audio/sentences/${p.operandA}_${op}_${p.operandB}_is_${p.correctAnswer}.mp3`;
}

function getVizTypeForProblem(problem: Problem, defaultViz: VizType): VizType {
	if (problem.operationType.includes("SUB")) return "hp-subtract";
	if (problem.operationType === "MISSING_ADDEND") return "hp-gap";
	return defaultViz;
}

function preloadProblems(problems: Problem[]) {
	const paths: string[] = [];
	for (const p of problems) {
		paths.push(problemClipPath(p));
		paths.push(summaryClipPath(p));
		for (let i = 1; i <= Math.min(p.correctAnswer, 20); i++) {
			paths.push(`/audio/counting/${numberToWord(i)}.mp3`);
		}
	}
	getAudioManager()
		.preload([...new Set(paths)])
		.catch(() => {});
}

// ─── Component ────────────────────────────────────────

/** Viz state owned by TutorialFight, passed as props to MathVisualization. */
interface VizState {
	problem: Problem;
	count: number;
	done: boolean;
}

export function TutorialFight() {
	const store = useGameStore;
	const tutorialPhase = useGameStore((s) => s.tutorialPhase);
	const tutorialDepth = useGameStore((s) => s.tutorialDepth);
	const tutorialProblemIndex = useGameStore((s) => s.tutorialProblemIndex);
	const currentTier = useGameStore((s) => s.currentTier);

	const vizType = useGameStore((s) => {
		const cfg = TIER_CONFIGS[s.currentTier as Tier];
		if (s.currentTier === 6) return "star-count";
		if (cfg.operationType.includes("SUB")) return "hp-subtract";
		if (cfg.operationType === "MISSING_ADDEND") return "hp-gap";
		return "star-count";
	}) as VizType;

	const totalProblems = useMemo(() => {
		const total = tutorialDepth === "confident" ? 2 : tutorialDepth === "struggling" ? 7 : 6;
		return generateTutorialProblems(currentTier as Tier, Math.max(total, 8));
	}, [currentTier, tutorialDepth]);

	const [phaseLabel, setPhaseLabel] = useState<string | null>(null);
	const [showCardHint, setShowCardHint] = useState(false);
	const [feedback, setFeedback] = useState<FeedbackItem | null>(null);
	const [vizState, setVizState] = useState<VizState | null>(null);
	const [remodelProblem, setRemodelProblem] = useState<Problem | null>(null);
	const [remodelViz, setRemodelViz] = useState<VizState | null>(null);
	const [leadRetries, setLeadRetries] = useState(0);
	const problemOffset = useRef(0);
	const runningRef = useRef(false);
	const cancelledRef = useRef(false);

	// Cancel all async sequences on unmount
	useEffect(() => {
		cancelledRef.current = false;
		return () => {
			cancelledRef.current = true;
			getAudioManager().stop();
		};
	}, []);

	const currentProblemIndex = problemOffset.current + tutorialProblemIndex;
	const currentProblem = useMemo(
		() => totalProblems[currentProblemIndex] ?? totalProblems[0],
		[totalProblems, currentProblemIndex],
	);

	/** Check if the tutorial has been cancelled — call before each async step. */
	const isCancelled = () => cancelledRef.current;

	// ─── The entire model phase sequence — one async function ──
	// biome-ignore lint/correctness/useExhaustiveDependencies: isCancelled is ref-based and intentionally stable
	const runModelSequence = useCallback(async () => {
		const state = store.getState();
		const problemsInPhase = state.tutorialProblemsInPhase;
		const speed = tutorialDepth === "confident" ? "fast" : "slow";
		const pauseMs = PAUSE_MS[speed] ?? 300;

		// Preload
		preloadProblems(
			totalProblems.slice(problemOffset.current, problemOffset.current + problemsInPhase),
		);

		for (let pi = 0; pi < problemsInPhase; pi++) {
			if (isCancelled()) return;
			const problem = totalProblems[problemOffset.current + pi];
			if (!problem) break;

			// Phase label on first problem only
			if (pi === 0) {
				setPhaseLabel("Watch This!");
				await playClip(PHASE_CLIPS.model);
				if (isCancelled()) return;
				await delay(400);
				setPhaseLabel(null);
			}

			// Show viz first so it's visible before audio starts
			setVizState({ problem, count: 0, done: false });

			// Wait for DOM to paint the viz element
			await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
			await delay(500);
			if (isCancelled()) return;

			// NOW read problem aloud: "What is 4 + 4?"
			await playClip(problemClipPath(problem));
			if (isCancelled()) return;
			await delay(300);

			// Count with audio — each step: update count, play clip, pause
			for (let i = 1; i <= problem.correctAnswer; i++) {
				if (isCancelled()) return;
				setVizState((prev) => (prev ? { ...prev, count: i } : null));
				await playClip(`/audio/counting/${numberToWord(i)}.mp3`);
				await delay(pauseMs);
			}

			if (isCancelled()) return;
			// Done
			setVizState((prev) => (prev ? { ...prev, done: true } : null));
			await playClip(summaryClipPath(problem));
			await delay(500);

			// Hide viz
			setVizState(null);

			// Deal damage + animate
			store.getState().applyTutorialDamage(FULL_HEART);
			await triggerBattleAnim("hero-attack");
			await triggerBattleAnim("enemy-hit");
			await delay(600);

			// Advance store index (but we drive the loop ourselves)
			if (pi < problemsInPhase - 1) {
				store.getState().advanceTutorialProblem();
			}
		}

		// Phase complete — advance to lead or test
		problemOffset.current += problemsInPhase;
		runningRef.current = false;
		store.getState().advanceTutorialPhase();
	}, [store, totalProblems, tutorialDepth]);

	// ─── Kick off model phase ─────────────────────────────
	useEffect(() => {
		if (tutorialPhase !== "model" || runningRef.current) return;
		runningRef.current = true;
		runModelSequence();
	}, [tutorialPhase, runModelSequence]);

	// ─── Lead/Test phase label ────────────────────────────
	const phaseLabelShownRef = useRef<string>("");
	useEffect(() => {
		if (tutorialPhase === "model" || tutorialPhase === "complete") return;
		if (phaseLabelShownRef.current === tutorialPhase) return;
		phaseLabelShownRef.current = tutorialPhase;

		(async () => {
			const clip = PHASE_CLIPS[tutorialPhase];
			setShowCardHint(false);
			setPhaseLabel(tutorialPhase === "lead" ? "Your Turn!" : "Now You!");
			if (clip) await playClip(clip);
			await delay(600);
			setPhaseLabel(null);
			setShowCardHint(true);
		})();
	}, [tutorialPhase]);

	// ─── Lead answer handler ──────────────────────────────
	// biome-ignore lint/correctness/useExhaustiveDependencies: isCancelled is ref-based and intentionally stable
	const handleLeadAnswer = useCallback(
		(answer: number | null, _responseTimeMs: number, _hadInput: boolean, _wasTimeout: boolean) => {
			const problem = store.getState().currentProblem ?? currentProblem;
			if (!problem) return;
			const isCorrect = answer === problem.correctAnswer;

			getAudioManager().stop();
			store.getState().closeAnswerOverlay();
			setRemodelProblem(null);
			setRemodelViz(null);

			if (isCorrect) {
				store.getState().applyTutorialDamage(FULL_HEART);
				setLeadRetries(0);

				(async () => {
					const fb = pickCorrectFeedback();
					setFeedback(fb);
					await playClip(fb.clipPath);
					setFeedback(null);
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
					const fb = pickWrongFeedback();
					setFeedback(fb);
					await playClip(fb.clipPath);
					setFeedback(null);
					triggerBattleAnim("hero-ouch");
					await delay(400);

					if (leadRetries >= 2) {
						setLeadRetries(0);
					} else {
						setLeadRetries((r) => r + 1);
					}

					// Run re-model counting for the wrong problem
					setRemodelProblem(problem);
					setRemodelViz({ problem, count: 0, done: false });

					await delay(300);
					const pauseMs = PAUSE_MS.normal;
					for (let i = 1; i <= problem.correctAnswer; i++) {
						if (isCancelled()) return;
						setRemodelViz((prev) => (prev ? { ...prev, count: i } : null));
						await playClip(`/audio/counting/${numberToWord(i)}.mp3`);
						await delay(pauseMs);
					}
					if (isCancelled()) return;
					setRemodelViz((prev) => (prev ? { ...prev, done: true } : null));
					await playClip(summaryClipPath(problem));
					await delay(800);
					setRemodelProblem(null);
					setRemodelViz(null);
				})();
			}
		},
		[currentProblem, store, leadRetries],
	);

	// ─── Test answer handler ──────────────────────────────
	// biome-ignore lint/correctness/useExhaustiveDependencies: isCancelled is ref-based and intentionally stable
	const handleTestAnswer = useCallback(
		(answer: number | null, _responseTimeMs: number, _hadInput: boolean, _wasTimeout: boolean) => {
			const problem = store.getState().currentProblem ?? currentProblem;
			if (!problem) return;
			const isCorrect = answer === problem.correctAnswer;

			getAudioManager().stop();
			store.getState().closeAnswerOverlay();
			setRemodelProblem(null);
			setRemodelViz(null);

			if (isCorrect) {
				store.getState().applyTutorialDamage(FULL_HEART);

				(async () => {
					const fb = pickCorrectFeedback();
					setFeedback(fb);
					await playClip(fb.clipPath);
					setFeedback(null);
					await triggerBattleAnim("hero-attack");
					await triggerBattleAnim("enemy-hit");

					const state = store.getState();
					if (state.tutorialEnemyHearts <= 0) {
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
					const fb = pickWrongFeedback();
					setFeedback(fb);
					await playClip(fb.clipPath);
					setFeedback(null);
					triggerBattleAnim("hero-ouch");
					await delay(400);

					setRemodelProblem(problem);
					setRemodelViz({ problem, count: 0, done: false });

					await delay(300);
					const pauseMs = PAUSE_MS.normal;
					for (let i = 1; i <= problem.correctAnswer; i++) {
						if (isCancelled()) return;
						setRemodelViz((prev) => (prev ? { ...prev, count: i } : null));
						await playClip(`/audio/counting/${numberToWord(i)}.mp3`);
						await delay(pauseMs);
					}
					if (isCancelled()) return;
					setRemodelViz((prev) => (prev ? { ...prev, done: true } : null));
					await playClip(summaryClipPath(problem));
					await delay(800);
					setRemodelProblem(null);
					setRemodelViz(null);
				})();
			}
		},
		[currentProblem, store],
	);

	// ─── Build card hand for Lead/Test phases ─────────────
	const hand: Card[] = useMemo(() => {
		if (tutorialPhase === "model") return [];
		const startIdx = problemOffset.current + tutorialProblemIndex;
		const remaining = totalProblems.slice(startIdx, startIdx + HAND_SIZE);
		return remaining.map((p) => ({
			problem: p,
			cost: CARD_COST,
			ecStep: ECStep.NONE,
			isErrorCorrection: false,
			isMassedPractice: false,
		}));
	}, [tutorialPhase, tutorialProblemIndex, totalProblems]);

	useEffect(() => {
		if (tutorialPhase === "lead" || tutorialPhase === "test") {
			store.getState().setHand(hand);
		}
	}, [hand, tutorialPhase, store]);

	// ─── Skip tutorial ────────────────────────────────────
	const handleSkip = useCallback(() => {
		cancelledRef.current = true;
		getAudioManager().stop();
		store.getState().completeTutorial();
	}, [store]);

	// ─── Hide card hint when a card is tapped ────────────
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	useEffect(() => {
		if (answerOverlayOpen) setShowCardHint(false);
	}, [answerOverlayOpen]);

	// ─── Lead phase scaffold — counts up when card tapped ──
	const storeProblem = useGameStore((s) => s.currentProblem);
	const [scaffoldViz, setScaffoldViz] = useState<VizState | null>(null);
	const scaffoldCancelRef = useRef(false);
	const scaffoldRunningRef = useRef<string>("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: isCancelled is ref-based and intentionally stable
	useEffect(() => {
		if (tutorialPhase !== "lead" || !answerOverlayOpen || !storeProblem) {
			setScaffoldViz(null);
			scaffoldRunningRef.current = "";
			scaffoldCancelRef.current = true;
			return;
		}

		// Don't re-run for the same problem
		if (scaffoldRunningRef.current === storeProblem.problemId) return;
		scaffoldRunningRef.current = storeProblem.problemId;
		scaffoldCancelRef.current = false;

		const problem = storeProblem;
		setScaffoldViz({ problem, count: 0, done: false });

		(async () => {
			// Read the problem aloud
			await playClip(problemClipPath(problem));
			if (scaffoldCancelRef.current) return;
			await delay(300);
			if (scaffoldCancelRef.current) return;

			// Count with audio
			const pauseMs = PAUSE_MS.slow;
			for (let i = 1; i <= problem.correctAnswer; i++) {
				if (scaffoldCancelRef.current || isCancelled()) return;
				setScaffoldViz((prev) => (prev ? { ...prev, count: i } : null));
				await playClip(`/audio/counting/${numberToWord(i)}.mp3`);
				if (scaffoldCancelRef.current || isCancelled()) return;
				await delay(pauseMs);
			}

			if (scaffoldCancelRef.current) return;
			setScaffoldViz((prev) => (prev ? { ...prev, done: true } : null));
			await playClip(summaryClipPath(problem));
		})();

		return () => {
			scaffoldCancelRef.current = true;
		};
	}, [tutorialPhase, answerOverlayOpen, storeProblem]);

	// ─── Cleanup on unmount ──────────────────────────────
	useEffect(() => () => getAudioManager().stop(), []);

	// ─── RENDER ───────────────────────────────────────────

	if (tutorialPhase === "complete") return null;

	return (
		<div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
			<BattleScene />
			<StarCounter />
			<FeedbackToast feedback={feedback} onDone={() => setFeedback(null)} />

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

			{/* Model phase visualization — parent-controlled count */}
			{vizState && (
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
					<MathVisualization
						type={getVizTypeForProblem(vizState.problem, vizType)}
						operandA={vizState.problem.operandA}
						operandB={vizState.problem.operandB}
						answer={vizState.problem.correctAnswer}
						count={vizState.count}
						done={vizState.done}
					/>
				</div>
			)}

			{/* Lead phase: cards + answer overlay */}
			{tutorialPhase === "lead" && (
				<>
					<CardHand />
					<AnswerOverlay
						onSubmit={handleLeadAnswer}
						scaffold={
							scaffoldViz ? (
								<MathVisualization
									type={getVizTypeForProblem(scaffoldViz.problem, vizType)}
									operandA={scaffoldViz.problem.operandA}
									operandB={scaffoldViz.problem.operandB}
									answer={scaffoldViz.problem.correctAnswer}
									count={scaffoldViz.count}
									done={scaffoldViz.done}
								/>
							) : undefined
						}
					/>
				</>
			)}

			{/* Test phase: cards + answer overlay */}
			{tutorialPhase === "test" && (
				<>
					<CardHand />
					<AnswerOverlay onSubmit={handleTestAnswer} />
				</>
			)}

			{/* Bouncing arrow pointing at card hand */}
			{showCardHint && !answerOverlayOpen && (
				<div
					style={{
						position: "absolute",
						bottom: 160,
						left: "50%",
						transform: "translateX(-50%)",
						zIndex: 90,
						pointerEvents: "none",
						animation: "tutorialBounce 0.8s ease-in-out infinite",
						fontSize: "2rem",
					}}
				>
					👇
				</div>
			)}

			{/* Re-model overlay (wrong answers in Lead/Test) */}
			{remodelProblem && remodelViz && (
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
					<MathVisualization
						type={getVizTypeForProblem(remodelProblem, vizType)}
						operandA={remodelProblem.operandA}
						operandB={remodelProblem.operandB}
						answer={remodelProblem.correctAnswer}
						count={remodelViz.count}
						done={remodelViz.done}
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
				@keyframes tutorialBounce {
					0%, 100% { transform: translateX(-50%) translateY(0); }
					50% { transform: translateX(-50%) translateY(-12px); }
				}
				@media (prefers-reduced-motion: reduce) {
					@keyframes tutorialLabelFade { 0%, 100% { opacity: 1; transform: translate(-50%, -50%); } }
					@keyframes tutorialBounce { 0%, 100% { transform: translateX(-50%); } }
				}
			`}</style>
		</div>
	);
}
