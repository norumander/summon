/**
 * Battle Page — the main gameplay screen.
 * Pixi canvas (enemy, hero, BG) + React DOM overlay (cards, energy, stars, answer input).
 * Lazy loaded for TTI optimization (PF-1).
 */

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { generateRunMap } from "../../engine/run-map.js";
import { type StudentProgressState, TIER_CONFIGS, Tier } from "../../shared/index.js";
import { BattleOverlay } from "../components/battle/BattleOverlay.js";
import { useGameStore } from "../state/game-store.js";

/** Create default progress for a new student. */
function createDefaultProgress(studentId: string): StudentProgressState {
	return {
		studentId,
		tierMastery: {
			[Tier.ADDITION_BASIC]: {
				accuracyWindow: [],
				isMastered: false,
				masteredAt: null,
				regressionFlag: false,
			},
		},
		currentActiveTier: Tier.ADDITION_BASIC,
		totalProblemsAttempted: 0,
		totalSessions: 0,
		updatedAt: new Date().toISOString(),
	};
}

export function BattlePage() {
	const _navigate = useNavigate();
	const progress = useGameStore((s) => s.progress);
	const session = useGameStore((s) => s.session);
	const runMap = useGameStore((s) => s.runMap);
	const enemyHp = useGameStore((s) => s.enemyHp);
	const userId = useGameStore((s) => s.userId);

	// Ensure progress exists
	useEffect(() => {
		if (!progress && userId) {
			useGameStore.getState().setProgress(createDefaultProgress(userId));
		}
	}, [progress, userId]);

	const currentTier = (progress?.currentActiveTier ?? 1) as Tier;

	// Initialize session and run map if not started
	useEffect(() => {
		if (!session && progress) {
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
	}, [session, currentTier, progress]);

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
