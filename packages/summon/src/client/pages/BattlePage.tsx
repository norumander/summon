/**
 * Battle Page — the main gameplay screen.
 * Three phases: Map → Fight → Victory → Map → ... → Boss → Summary
 * Lazy loaded for TTI optimization (PF-1).
 */

import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { generateRunMap } from "../../engine/run-map.js";
import { type StudentProgressState, TIER_CONFIGS, Tier } from "../../shared/index.js";
import { RunMapView } from "../components/RunMapView.js";
import { BattleOverlay } from "../components/battle/BattleOverlay.js";
import { StarCounter } from "../components/battle/StarCounter.js";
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
	const navigate = useNavigate();
	const progress = useGameStore((s) => s.progress);
	const session = useGameStore((s) => s.session);
	const runMap = useGameStore((s) => s.runMap);
	const userId = useGameStore((s) => s.userId);
	const runPhase = useGameStore((s) => s.runPhase);
	const lastEncounterStats = useGameStore((s) => s.lastEncounterStats);
	const enemyHp = useGameStore((s) => s.enemyHp);
	const enemyMaxHp = useGameStore((s) => s.enemyMaxHp);

	const currentTier = (progress?.currentActiveTier ?? 1) as Tier;

	// Ensure progress exists
	useEffect(() => {
		if (!progress && userId) {
			useGameStore.getState().setProgress(createDefaultProgress(userId));
		}
	}, [progress, userId]);

	// Initialize session and run map if not started
	useEffect(() => {
		if (!session && progress) {
			const seed = crypto.randomUUID();
			const map = generateRunMap(seed, currentTier);
			const tierConfig = TIER_CONFIGS[currentTier];

			useGameStore.getState().startSession(
				{
					sessionId: crypto.randomUUID(),
					studentId: progress.studentId,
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
			// Auto-start the first encounter (node 0)
			useGameStore.getState().advanceToNode(0);
			useGameStore.getState().startEncounter(map.nodes[0], currentTier);
		}
	}, [session, currentTier, progress]);

	// Handle node selection from the map
	const handleSelectNode = useCallback(
		(nodeId: number) => {
			if (!runMap) return;
			const node = runMap.nodes.find((n) => n.id === nodeId);
			if (!node) return;
			useGameStore.getState().advanceToNode(nodeId);
			useGameStore.getState().startEncounter(node, currentTier);
		},
		[runMap, currentTier],
	);

	// Handle "Continue" from victory popup → go back to map (or summary if boss)
	const handleVictoryContinue = useCallback(() => {
		if (!runMap) return;
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		if (currentNode?.type === "boss") {
			navigate("/summary");
		} else {
			useGameStore.getState().goToMap();
		}
	}, [runMap, navigate]);

	if (!runMap) {
		return (
			<div
				style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}
			>
				Loading...
			</div>
		);
	}

	// ─── MAP PHASE ─────────────────────────────────────────
	if (runPhase === "map") {
		return (
			<div
				style={{
					position: "relative",
					width: "100%",
					height: "100vh",
					background: "linear-gradient(180deg, #1a1a3e 0%, #0f0f2a 100%)",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<StarCounter />
				<RunMapView runMap={runMap} onSelectNode={handleSelectNode} />
			</div>
		);
	}

	// ─── VICTORY PHASE ─────────────────────────────────────
	if (runPhase === "victory") {
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		const isBoss = currentNode?.type === "boss";

		return (
			<div
				style={{
					position: "relative",
					width: "100%",
					height: "100vh",
					background: "linear-gradient(180deg, #1a1a3e 0%, #0f0f2a 100%)",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					gap: "var(--space-xl)",
				}}
			>
				<StarCounter />

				<h2
					style={{
						fontSize: "2rem",
						color: isBoss ? "var(--color-accent)" : "var(--color-correct)",
					}}
				>
					{isBoss ? "Boss Defeated!" : "Enemy Defeated!"}
				</h2>

				{lastEncounterStats && (
					<div
						style={{
							background: "var(--color-bg-surface)",
							borderRadius: "var(--radius-lg)",
							padding: "var(--space-xl)",
							minWidth: 240,
							textAlign: "center",
							display: "flex",
							flexDirection: "column",
							gap: "var(--space-md)",
						}}
					>
						<div>
							<span style={{ fontSize: "2rem" }}>★</span>
							<span style={{ fontSize: "1.5rem", fontWeight: 700, marginLeft: "var(--space-sm)" }}>
								+{lastEncounterStats.starsEarned}
							</span>
						</div>
						<div style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
							Stars earned this fight
						</div>
					</div>
				)}

				<button
					type="button"
					onClick={handleVictoryContinue}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
					}}
				>
					{isBoss ? "View Results" : "Continue"}
				</button>
			</div>
		);
	}

	// ─── FIGHT PHASE ───────────────────────────────────────
	return (
		<div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden" }}>
			{/* Pixi Canvas placeholder */}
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
					<div style={{ fontSize: "3rem", marginBottom: "var(--space-md)" }}>
						{enemyHp > 0 ? "👾" : "💥"}
					</div>
					<div>
						Enemy HP: {enemyHp} / {enemyMaxHp}
					</div>
				</div>
			</div>

			{/* React DOM Overlay */}
			<BattleOverlay />
		</div>
	);
}
