/**
 * FeedbackToast — floating text overlay for correct/wrong answer feedback.
 *
 * Shows a message like "That's right!" or "Not quite!" with a color-coded
 * background. Auto-dismisses after a duration. Paired with audio narration.
 */

import { useEffect, useState } from "react";

const CORRECT_MESSAGES = ["That's right!", "You got it!", "Nice job!"];
const WRONG_MESSAGES = ["Not quite!", "Try again!", "Almost!"];

const CORRECT_CLIPS = [
	"/audio/ui/correct.mp3",
	"/audio/ui/you_got_it.mp3",
	"/audio/ui/nice_job.mp3",
];
const WRONG_CLIPS = [
	"/audio/ui/not_quite.mp3",
	"/audio/ui/try_again.mp3",
	"/audio/ui/almost.mp3",
];

export interface FeedbackItem {
	text: string;
	clipPath: string;
	isCorrect: boolean;
}

/** Pick a random correct feedback item (text + clip path). */
export function pickCorrectFeedback(): FeedbackItem {
	const idx = Math.floor(Math.random() * CORRECT_MESSAGES.length);
	return { text: CORRECT_MESSAGES[idx], clipPath: CORRECT_CLIPS[idx], isCorrect: true };
}

/** Pick a random wrong feedback item (text + clip path). */
export function pickWrongFeedback(): FeedbackItem {
	const idx = Math.floor(Math.random() * WRONG_MESSAGES.length);
	return { text: WRONG_MESSAGES[idx], clipPath: WRONG_CLIPS[idx], isCorrect: false };
}

interface FeedbackToastProps {
	feedback: FeedbackItem | null;
	onDone?: () => void;
	durationMs?: number;
}

export function FeedbackToast({ feedback, onDone, durationMs = 1200 }: FeedbackToastProps) {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		if (!feedback) {
			setVisible(false);
			return;
		}

		setVisible(true);
		const timer = setTimeout(() => {
			setVisible(false);
			onDone?.();
		}, durationMs);

		return () => clearTimeout(timer);
	}, [feedback, durationMs, onDone]);

	if (!visible || !feedback) return null;

	return (
		<div
			style={{
				position: "absolute",
				top: "35%",
				left: "50%",
				transform: "translate(-50%, -50%)",
				zIndex: 200,
				pointerEvents: "none",
				animation: "feedbackPop 0.3s ease-out",
			}}
		>
			<div
				style={{
					padding: "16px 32px",
					borderRadius: "16px",
					fontSize: "1.75rem",
					fontWeight: 700,
					color: "#fff",
					background: feedback.isCorrect
						? "var(--color-correct, #22c55e)"
						: "var(--color-incorrect, #ef4444)",
					boxShadow: `0 4px 20px ${feedback.isCorrect ? "rgba(34, 197, 94, 0.4)" : "rgba(239, 68, 68, 0.4)"}`,
					textAlign: "center",
					whiteSpace: "nowrap",
				}}
			>
				{feedback.text}
			</div>
			<style>{`
				@keyframes feedbackPop {
					0% { opacity: 0; transform: translate(-50%, -50%) scale(0.7); }
					60% { opacity: 1; transform: translate(-50%, -50%) scale(1.05); }
					100% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
				}
			`}</style>
		</div>
	);
}
