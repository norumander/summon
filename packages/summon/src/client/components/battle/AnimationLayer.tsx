/**
 * Animation Layer (TASK-024)
 *
 * All battle animations — CSS-based for the DOM overlay layer.
 * QA-1: All animations < 800ms. No animation during answer overlay.
 * No animation obscures card hand or star counter.
 *
 * Respects prefers-reduced-motion with instant transitions.
 */

import { useEffect, useState } from "react";
import { useGameStore } from "../../state/game-store.js";

export type AnimationType =
	| "dodge" // Correct matched / Tiers 1-2: 350-400ms
	| "step-aside" // Correct unmatched Tier 3+: 250-300ms
	| "ouch" // Wrong answer: ≤400ms
	| "enemy-attack" // End of turn Tier 3+: <600ms
	| "enemy-defeat" // Dissolve/poof
	| "none";

interface AnimationLayerProps {
	animation: AnimationType;
	onComplete: () => void;
}

const ANIMATION_DURATIONS: Record<AnimationType, number> = {
	dodge: 375,
	"step-aside": 275,
	ouch: 350,
	"enemy-attack": 500,
	"enemy-defeat": 600,
	none: 0,
};

export function AnimationLayer({ animation, onComplete }: AnimationLayerProps) {
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		// QA-1: No animation during answer overlay
		if (animation === "none" || answerOverlayOpen) {
			onComplete();
			return;
		}

		setVisible(true);
		const duration = ANIMATION_DURATIONS[animation];
		const timer = setTimeout(() => {
			setVisible(false);
			onComplete();
		}, duration);

		return () => clearTimeout(timer);
	}, [animation, answerOverlayOpen, onComplete]);

	if (!visible || animation === "none") return null;

	return (
		<div
			style={{
				position: "absolute",
				// Position in center area — never overlaps card hand (bottom) or star counter (top-left)
				top: "30%",
				left: "50%",
				transform: "translate(-50%, -50%)",
				zIndex: 50,
				pointerEvents: "none",
			}}
		>
			{animation === "dodge" && (
				<div
					style={{
						fontSize: "2rem",
						fontWeight: 700,
						color: "var(--color-correct)",
						animation: `dodgeAnim ${ANIMATION_DURATIONS.dodge}ms ease-out`,
					}}
				>
					Dodge!
				</div>
			)}
			{animation === "step-aside" && (
				<div
					style={{
						fontSize: "1.5rem",
						color: "var(--color-shape-cool)",
						animation: `stepAsideAnim ${ANIMATION_DURATIONS["step-aside"]}ms ease-out`,
					}}
				>
					Sidestep
				</div>
			)}
			{animation === "ouch" && (
				<div
					style={{
						fontSize: "2rem",
						fontWeight: 700,
						color: "var(--color-incorrect)",
						animation: `ouchAnim ${ANIMATION_DURATIONS.ouch}ms ease-out`,
					}}
				>
					Ouch!
				</div>
			)}
			{animation === "enemy-attack" && (
				<div
					style={{
						fontSize: "1.5rem",
						color: "var(--color-hp-bar)",
						animation: `attackAnim ${ANIMATION_DURATIONS["enemy-attack"]}ms ease-out`,
					}}
				>
					Enemy strikes!
				</div>
			)}
			{animation === "enemy-defeat" && (
				<div
					style={{
						fontSize: "2.5rem",
						animation: `defeatAnim ${ANIMATION_DURATIONS["enemy-defeat"]}ms ease-out`,
					}}
				>
					💥
				</div>
			)}

			<style>{`
				@keyframes dodgeAnim {
					0% { opacity: 0; transform: translateY(20px); }
					30% { opacity: 1; transform: translateY(-10px); }
					100% { opacity: 0; transform: translateY(-30px); }
				}
				@keyframes stepAsideAnim {
					0% { opacity: 0; transform: translateX(20px); }
					30% { opacity: 1; }
					100% { opacity: 0; transform: translateX(-20px); }
				}
				@keyframes ouchAnim {
					0% { opacity: 0; transform: scale(0.5); }
					20% { opacity: 1; transform: scale(1.2); }
					50% { transform: scale(1); }
					100% { opacity: 0; }
				}
				@keyframes attackAnim {
					0% { opacity: 0; transform: translateX(-30px); }
					30% { opacity: 1; }
					100% { opacity: 0; transform: translateX(30px); }
				}
				@keyframes defeatAnim {
					0% { opacity: 1; transform: scale(1); }
					50% { opacity: 0.8; transform: scale(1.3); }
					100% { opacity: 0; transform: scale(0); }
				}
				@media (prefers-reduced-motion: reduce) {
					@keyframes dodgeAnim { 0%, 100% { opacity: 1; transform: none; } }
					@keyframes stepAsideAnim { 0%, 100% { opacity: 1; transform: none; } }
					@keyframes ouchAnim { 0%, 100% { opacity: 1; transform: none; } }
					@keyframes attackAnim { 0%, 100% { opacity: 1; transform: none; } }
					@keyframes defeatAnim { 0%, 100% { opacity: 1; transform: none; } }
				}
			`}</style>
		</div>
	);
}

/** Damage float number — rises and fades after correct answer. */
export function DamageFloat({ damage, x, y }: { damage: number; x?: number; y?: number }) {
	const [visible, setVisible] = useState(true);

	useEffect(() => {
		const timer = setTimeout(() => setVisible(false), 600);
		return () => clearTimeout(timer);
	}, []);

	if (!visible || damage === 0) return null;

	return (
		<div
			style={{
				position: "absolute",
				top: y ?? "25%",
				left: x ?? "50%",
				transform: "translateX(-50%)",
				fontSize: "1.5rem",
				fontWeight: 700,
				color: "var(--color-incorrect)",
				animation: "floatUp 600ms ease-out forwards",
				pointerEvents: "none",
				zIndex: 55,
			}}
		>
			-{damage}
			<style>{`
				@keyframes floatUp {
					0% { opacity: 1; transform: translateX(-50%) translateY(0); }
					100% { opacity: 0; transform: translateX(-50%) translateY(-40px); }
				}
			`}</style>
		</div>
	);
}
