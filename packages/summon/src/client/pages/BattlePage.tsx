/**
 * Battle Page — the main gameplay screen.
 * Pixi canvas (enemy, hero, BG) + React DOM overlay (cards, energy, stars, answer input).
 * Lazy loaded for TTI optimization (PF-1).
 */

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { generateRunMap } from "../../engine/run-map.js";
import { TIER_CONFIGS, type Tier } from "../../shared/index.js";
import { BattleOverlay } from "../components/battle/BattleOverlay.js";
import { useGameStore } from "../state/game-store.js";

export function BattlePage() {
	const _navigate = useNavigate();
	const progress = useGameStore((s) => s.progress);
	const session = useGameStore((s) => s.session);
	const runMap = useGameStore((s) => s.runMap);
	const enemyHp = useGameStore((s) => s.enemyHp);

	const currentTier = (progress?.currentActiveTier ?? 1) as Tier;

	// Initialize session and run map if not started
	useEffect(() => {
		if (!session) {
			const seed = crypto.randomUUID();
			const map = generateRunMap(seed, currentTier);
			const tierConfig = TIER_CONFIGS[currentTier];

			useGameStore.getState().startSession(
				{
					sessionId: crypto.randomUUID(),
					studentId: progress?.studentId ?? "",
					runSeed: seed,
					startedAt: new Date().toISOString(),
					endedAt: null,
					problemsAttempted: 0,
					problemsCorrectFirstAttempt: 0,
					problemsCorrectAfterCorrection: 0,
					starsEarned: 0,
					starsPossible: 0,
					tierUnlockThreshold: tierConfig.starThreshold,
					tierUnlockedThisSession: null,
					encountersCompleted: 0,
					mysteryRoomsAttempted: 0,
					mysteryRoomsBonusStars: 0,
					perfectDodge: true,
				},
				map,
			);

			// Start first encounter
			useGameStore.getState().startEncounter(map.nodes[0], currentTier);
		}
	}, [session, currentTier, progress?.studentId]);

	if (!runMap) {
		return (
			<div
				style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}
			>
				Loading...
			</div>
		);
	}

	return (
		<div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden" }}>
			{/* Pixi Canvas placeholder — will be replaced with actual Pixi renderer */}
			<div
				style={{
					position: "absolute",
					inset: 0,
					background: "linear-gradient(180deg, #1a1a3e 0%, #0f0f2a 100%)",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<div
					style={{
						textAlign: "center",
						color: "var(--color-text-muted)",
						fontSize: "var(--font-size-small)",
					}}
				>
					{/* Canvas renders here in full implementation */}
					<div style={{ fontSize: "3rem", marginBottom: "var(--space-md)" }}>
						{enemyHp > 0 ? "👾" : "💥"}
					</div>
					<div>
						Enemy HP: {enemyHp} / {useGameStore.getState().enemyMaxHp}
					</div>
				</div>
			</div>

			{/* React DOM Overlay */}
			<BattleOverlay />
		</div>
	);
}
