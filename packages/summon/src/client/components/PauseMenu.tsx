/**
 * Pause Menu — press Escape to open, shows overlay with options.
 * Currently: Main Menu button. Extensible for sound options etc.
 */

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { getAudioManager } from "../audio/audio-manager.js";
import { useGameStore } from "../state/game-store.js";

export function PauseMenu() {
	const [open, setOpen] = useState(false);
	const navigate = useNavigate();
	const location = useLocation();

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
	useEffect(() => {
		setOpen(false);
	}, [location.pathname]);

	if (!open || !isGameScreen) return null;

	return (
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

					<button
						type="button"
						onClick={() => {
							// Navigate first, then clean up — prevents effects from
							// re-triggering audio during state teardown
							setOpen(false);
							navigate("/home");

							// Stop all audio immediately
							getAudioManager().stop();

							// Clear all battle/tutorial state in one shot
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
								enemyHp: 0,
								enemyMaxHp: 0,
								lastEncounterStats: null,
								starsEarned: 0,
								starsPossible: 0,
							});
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
