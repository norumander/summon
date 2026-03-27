/**
 * Pause Menu — press Escape to open, shows overlay with options.
 * Currently: Main Menu button. Extensible for sound options etc.
 */

import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getAudioManager } from "../audio/audio-manager.js";
import { useGameStore } from "../state/game-store.js";
import { MuteToggle } from "./MuteToggle.js";

export function PauseMenu() {
	const [open, setOpen] = useState(false);
	const navigate = useNavigate();
	const location = useLocation();
	const runPhase = useGameStore((s) => s.runPhase);

	// Only show pause menu on game screens (not landing, onboarding, placement)
	const isGameScreen =
		location.pathname === "/home" ||
		location.pathname === "/battle" ||
		location.pathname === "/summary";

	const handleKeyDown = useCallback(
		(e: KeyboardEvent) => {
			if (e.key === "Escape" && isGameScreen) {
				setOpen((prev) => !prev);
			}
		},
		[isGameScreen],
	);

	useEffect(() => {
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [handleKeyDown]);

	// Close menu on route change
	// biome-ignore lint/correctness/useExhaustiveDependencies: location.pathname is the trigger for closing the menu on navigation
	useEffect(() => {
		setOpen(false);
	}, [location.pathname]);

	if (!open || !isGameScreen) return null;

	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: modal backdrop dismissal is mouse-only by design
		<div
			onClick={() => setOpen(false)}
			style={{
				position: "fixed",
				inset: 0,
				background: "rgba(0, 0, 0, 0.75)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				zIndex: 1000,
			}}
		>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: click containment div, not interactive */}
			<div
				onClick={(e) => e.stopPropagation()}
				style={{
					background: "var(--color-bg-surface)",
					borderRadius: "var(--radius-lg)",
					padding: "var(--space-xl)",
					minWidth: 280,
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: "var(--space-lg)",
					border: "1px solid rgba(255, 255, 255, 0.1)",
				}}
			>
				<h2
					style={{
						fontSize: "1.5rem",
						fontWeight: 700,
						color: "var(--color-text)",
						margin: 0,
					}}
				>
					Paused
				</h2>

				<MuteToggle />

				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: "var(--space-md)",
						width: "100%",
					}}
				>
					<button
						type="button"
						onClick={() => setOpen(false)}
						style={{
							padding: "var(--space-md) var(--space-xl)",
							fontSize: "1.1rem",
							fontWeight: 600,
							borderRadius: "var(--radius-md)",
							background: "var(--color-accent)",
							color: "var(--color-bg)",
							border: "none",
							cursor: "pointer",
						}}
					>
						Resume
					</button>

					{runPhase === "tutorial" && (
						<button
							type="button"
							onClick={() => {
								useGameStore.getState().completeTutorial();
								setOpen(false);
							}}
							style={{
								padding: "var(--space-md) var(--space-xl)",
								fontSize: "1.1rem",
								fontWeight: 600,
								borderRadius: "var(--radius-md)",
								background: "none",
								color: "var(--color-accent)",
								border: "1px solid var(--color-accent)",
								cursor: "pointer",
							}}
						>
							Skip Tutorial
						</button>
					)}

					<button
						type="button"
						onClick={() => {
							const audio = getAudioManager();
							const wasMuted = audio.muted;

							// 1. Force-mute so no new audio can play during teardown
							audio.muted = true;

							// 2. Stop any currently playing audio
							audio.stop();

							// 3. Clear all battle/tutorial state
							useGameStore.setState({
								session: null,
								runMap: null,
								hand: [],
								selectedCardIndex: null,
								answerOverlayOpen: false,
								currentProblem: null,
								runPhase: "map" as const,
								tutorialPhase: "complete" as const,
								inTutorialLead: false,
								comparisonChallenge: null,
								comparisonMatchHistory: [],
								hintedCardIndices: [],
								enemyHearts: 0,
								enemyMaxHearts: 0,
								lastEncounterStats: null,
								starsEarned: 0,
								starsPossible: 0,
							});

							// 4. Navigate
							setOpen(false);
							navigate("/home");

							// 5. Restore mute state after components have unmounted
							setTimeout(() => {
								audio.muted = wasMuted;
							}, 100);
						}}
						style={{
							padding: "var(--space-md) var(--space-xl)",
							fontSize: "1.1rem",
							fontWeight: 600,
							borderRadius: "var(--radius-md)",
							background: "none",
							color: "var(--color-text-muted)",
							border: "1px solid var(--color-text-muted)",
							cursor: "pointer",
						}}
					>
						Main Menu
					</button>
				</div>
			</div>
		</div>
	);
}
