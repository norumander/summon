/**
 * Tutorial Overlay — wordless guided first encounter.
 *
 * Teaches gameplay through doing:
 * 1. Tap a card (bouncing arrow points to a card)
 * 2. Type the answer (arrow points to input, number pulses)
 * 3. See the result (hero attacks / stumbles)
 * 4. Enemy intent (arrow points to intent above enemy)
 * 5. Glowing cards (highlights matching cards)
 *
 * Minimal text — single words or short phrases for ages 6–9.
 * Each step waits for the student to complete the action.
 */

import { useEffect, useMemo, useState } from "react";
import { checkComparison } from "../../../engine/comparison-challenge.js";
import type { ComparisonChallenge } from "../../../engine/comparison-challenge.js";
import { useGameStore } from "../../state/game-store.js";
import { TutorialArrow } from "./TutorialArrow.js";

export type TutorialStep =
	| "tap-card"
	| "type-answer"
	| "see-result"
	| "show-intent"
	| "show-hints"
	| "free-play"
	| "complete";

interface TutorialOverlayProps {
	step: TutorialStep;
	onStepSeen: (step: TutorialStep) => void;
}

const STEP_CONFIG: Record<
	TutorialStep,
	{ text: string; subtext?: string; arrowTarget?: string; delay?: number }
> = {
	"tap-card": {
		text: "Tap a card!",
		arrowTarget: "cards",
	},
	"type-answer": {
		text: "Type the answer!",
		arrowTarget: "input",
	},
	"see-result": {
		text: "",
		delay: 2000,
	},
	"show-intent": {
		text: "Match this for bonus damage!",
		arrowTarget: "intent",
		delay: 3000,
	},
	"show-hints": {
		text: "These cards match!",
		subtext: "Look for the glow",
		arrowTarget: "cards",
		delay: 4000,
	},
	"free-play": {
		text: "You got it!",
		subtext: "Defeat the enemy!",
		delay: 2000,
	},
	complete: {
		text: "",
	},
};

export function TutorialOverlay({ step, onStepSeen }: TutorialOverlayProps) {
	const [visible, setVisible] = useState(true);
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const hand = useGameStore((s) => s.hand);
	const comparisonChallenge = useGameStore((s) => s.comparisonChallenge);

	const config = STEP_CONFIG[step];

	// For card-targeting steps, find a card matching the intent (or fall back to first card)
	const arrowTarget = useMemo(() => {
		if (!config.arrowTarget || config.arrowTarget !== "cards") return config.arrowTarget;
		if (hand.length === 0) return "cards";
		if (!comparisonChallenge) return "card-0";
		const matchIdx = hand.findIndex((c) =>
			checkComparison(c.problem.correctAnswer, comparisonChallenge as ComparisonChallenge),
		);
		return matchIdx >= 0 ? `card-${matchIdx}` : "card-0";
	}, [config.arrowTarget, hand, comparisonChallenge]);

	// Auto-advance steps with delay
	useEffect(() => {
		if (config.delay && step !== "complete") {
			const timer = setTimeout(() => onStepSeen(step), config.delay);
			return () => clearTimeout(timer);
		}
	}, [step, config.delay, onStepSeen]);

	// Hide during answer overlay for some steps
	useEffect(() => {
		if (step === "type-answer" || step === "see-result") {
			setVisible(!answerOverlayOpen || step === "type-answer");
		} else {
			setVisible(!answerOverlayOpen);
		}
	}, [answerOverlayOpen, step]);

	if (step === "complete" || step === "free-play") {
		if (step === "free-play") {
			return (
				<div style={floatingBannerStyle}>
					<div style={bannerTextStyle}>{config.text}</div>
					{config.subtext && <div style={bannerSubtextStyle}>{config.subtext}</div>}
				</div>
			);
		}
		return null;
	}

	if (!config.text && !config.arrowTarget) return null;

	return (
		<>
			{/* Dimming overlay — allows clicks through on the target area */}
			{visible && step === "tap-card" && (
				<div
					style={{
						position: "absolute",
						inset: 0,
						background: "rgba(0, 0, 0, 0.4)",
						zIndex: 80,
						pointerEvents: "none",
					}}
				/>
			)}

			{/* Instruction banner */}
			{visible && config.text && (
				<div style={floatingBannerStyle}>
					<div style={bannerTextStyle}>{config.text}</div>
					{config.subtext && <div style={bannerSubtextStyle}>{config.subtext}</div>}
				</div>
			)}

			{/* Bouncing arrow */}
			{visible && arrowTarget && <TutorialArrow target={arrowTarget} />}

			{/* Inline keyframe styles */}
			<style>{tutorialKeyframes}</style>
		</>
	);
}

const floatingBannerStyle: React.CSSProperties = {
	position: "absolute",
	top: "40%",
	left: "50%",
	transform: "translate(-50%, -50%)",
	padding: "12px 32px",
	background: "rgba(0, 0, 0, 0.85)",
	borderRadius: "16px",
	border: "2px solid var(--color-accent)",
	zIndex: 85,
	pointerEvents: "none",
	textAlign: "center",
	animation: "tutorialFadeIn 0.3s ease-out",
};

const bannerTextStyle: React.CSSProperties = {
	fontSize: "1.5rem",
	fontWeight: 700,
	color: "var(--color-accent)",
};

const bannerSubtextStyle: React.CSSProperties = {
	fontSize: "1rem",
	color: "var(--color-text-muted)",
	marginTop: "4px",
};

const tutorialKeyframes = `
	@keyframes tutorialBounce {
		0%, 100% { transform: translateX(-50%) translateY(0); }
		50% { transform: translateX(-50%) translateY(-12px); }
	}
	@keyframes tutorialFadeIn {
		0% { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
		100% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
	}
	@keyframes tutorialPulse {
		0%, 100% { box-shadow: 0 0 0 0 rgba(240, 192, 64, 0.4); }
		50% { box-shadow: 0 0 20px 8px rgba(240, 192, 64, 0.4); }
	}
	@media (prefers-reduced-motion: reduce) {
		@keyframes tutorialBounce { 0%, 100% { transform: translateX(-50%); } }
		@keyframes tutorialFadeIn { 0%, 100% { opacity: 1; transform: translate(-50%, -50%); } }
		@keyframes tutorialPulse { 0%, 100% { box-shadow: none; } }
	}
`;
