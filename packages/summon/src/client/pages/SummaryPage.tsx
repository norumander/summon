/**
 * Session Summary Page (TASK-027, STORY-009)
 *
 * DI-7: No failure language. "failed", "lost", "defeated", "game over" never appear.
 * Below-threshold runs framed as progress with encouragement.
 */

import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MuteToggle } from "../components/MuteToggle.js";
import { useNarration } from "../hooks/use-narration.js";
import { useGameStore } from "../state/game-store.js";

export function SummaryPage() {
	const navigate = useNavigate();
	const narration = useNarration();
	const starsEarned = useGameStore((s) => s.starsEarned);
	const starsPossible = useGameStore((s) => s.starsPossible);
	const session = useGameStore((s) => s.session);
	const threshold = session?.tierUnlockThreshold ?? 0;

	const metThreshold = starsEarned >= threshold;
	const perfectDodge = starsPossible > 0 && starsEarned === starsPossible;
	const _accuracy = starsPossible > 0 ? Math.round((starsEarned / starsPossible) * 100) : 0;

	// Play victory narration on mount
	useEffect(() => {
		const clip = metThreshold
			? "/audio/navigation/amazing_run.mp3"
			: "/audio/navigation/great_run.mp3";
		narration.play(clip).catch(() => {});
	}, [metThreshold, narration]);

	const handlePlayAgain = useCallback(() => {
		useGameStore.getState().endSession();
		navigate("/battle");
	}, [navigate]);

	const handleHome = useCallback(() => {
		useGameStore.getState().endSession();
		navigate("/home");
	}, [navigate]);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				height: "100vh",
				gap: "var(--space-xl)",
				padding: "var(--space-lg)",
			}}
		>
			<div style={{ position: "absolute", top: "var(--space-md)", right: "var(--space-md)" }}>
				<MuteToggle />
			</div>

			<h1 style={{ fontSize: "2.5rem", color: "var(--color-accent)" }}>
				{metThreshold ? "Amazing Run!" : "Great Run!"}
			</h1>

			{perfectDodge && (
				<div
					style={{
						padding: "var(--space-sm) var(--space-lg)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
						borderRadius: "var(--radius-md)",
						fontWeight: 700,
						fontSize: "1.25rem",
					}}
				>
					Perfect Dodge!
				</div>
			)}

			{/* Star display */}
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: "var(--space-sm)",
					background: "var(--color-bg-surface)",
					padding: "var(--space-xl)",
					borderRadius: "var(--radius-lg)",
					minWidth: 280,
				}}
			>
				<span style={{ fontSize: "3rem" }}>★</span>
				<span style={{ fontSize: "2rem", fontWeight: 700 }}>
					{starsEarned} / {starsPossible}
				</span>
				<span style={{ color: "var(--color-text-muted)" }}>Stars Earned</span>

				{threshold > 0 && (
					<div
						style={{
							marginTop: "var(--space-md)",
							fontSize: "var(--font-size-small)",
							color: "var(--color-text-muted)",
						}}
					>
						Tier unlock: {starsEarned} / {threshold}
					</div>
				)}
			</div>

			{/* Encouragement — DI-7: never failure language */}
			<p
				style={{
					textAlign: "center",
					color: "var(--color-text-muted)",
					maxWidth: 360,
					lineHeight: 1.5,
				}}
			>
				{metThreshold
					? "You earned enough stars to unlock the next challenge! Keep going!"
					: `You earned ${starsEarned} stars. Keep practicing to reach ${threshold} and unlock the next challenge!`}
			</p>

			<div style={{ display: "flex", gap: "var(--space-md)" }}>
				<button
					type="button"
					onClick={handlePlayAgain}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
					}}
				>
					Play Again
				</button>
				<button
					type="button"
					onClick={handleHome}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						borderRadius: "var(--radius-md)",
						background: "var(--color-bg-surface)",
						color: "var(--color-text)",
						border: "1px solid var(--color-text-muted)",
					}}
				>
					Home
				</button>
			</div>
		</div>
	);
}
