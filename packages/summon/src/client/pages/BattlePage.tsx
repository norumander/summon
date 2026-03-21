/**
 * Battle Page — the main gameplay screen.
 * Three phases: Map → Fight → Victory → Map → ... → Boss → Summary
 * Tier unlock check after boss defeat → option to start next tier.
 */

import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { checkTierUnlock } from "../../engine/mastery.js";
import { generateRunMap } from "../../engine/run-map.js";
import { DEMO_SKIP_FIGHT } from "../../shared/feature-flags.js";
import { type StudentProgressState, TIER_CONFIGS, Tier } from "../../shared/index.js";
import { RunMapView } from "../components/RunMapView.js";
import { TIER_BACKGROUNDS, TierBadge, getTierInfo } from "../components/TierBadge.js";
import { BattleOverlay } from "../components/battle/BattleOverlay.js";
import { BattleScene } from "../components/battle/BattleScene.js";
import { StarCounter } from "../components/battle/StarCounter.js";
import { useGameStore } from "../state/game-store.js";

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

function canUnlockNextTier(progress: StudentProgressState, starsEarned: number): boolean {
	const currentTier = progress.currentActiveTier;
	if (currentTier >= 6) return false;

	// Demo mode: always allow tier progression
	if (DEMO_SKIP_FIGHT) return true;

	const mastery = progress.tierMastery[currentTier as Tier];
	if (!mastery) return false;

	const tierConfig = TIER_CONFIGS[currentTier as Tier];
	const result = checkTierUnlock(mastery, currentTier as Tier, {
		starsEarned,
		starThreshold: tierConfig.starThreshold,
	});
	return result.unlocked;
}

const NEXT_TIER: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };

export function BattlePage() {
	const navigate = useNavigate();
	const progress = useGameStore((s) => s.progress);
	const session = useGameStore((s) => s.session);
	const runMap = useGameStore((s) => s.runMap);
	const userId = useGameStore((s) => s.userId);
	const runPhase = useGameStore((s) => s.runPhase);
	const lastEncounterStats = useGameStore((s) => s.lastEncounterStats);
	const starsEarned = useGameStore((s) => s.starsEarned);

	const currentTier = (progress?.currentActiveTier ?? 1) as Tier;
	const tierBg = TIER_BACKGROUNDS[currentTier] ?? TIER_BACKGROUNDS[1];

	useEffect(() => {
		if (!progress && userId) {
			useGameStore.getState().setProgress(createDefaultProgress(userId));
		}
	}, [progress, userId]);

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
			useGameStore.getState().advanceToNode(0);
			useGameStore.getState().startEncounter(map.nodes[0], currentTier);
		}
	}, [session, currentTier, progress]);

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

	const handleVictoryContinue = useCallback(() => {
		if (!runMap) return;
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		if (currentNode?.type === "boss") {
			navigate("/summary");
		} else {
			useGameStore.getState().goToMap();
		}
	}, [runMap, navigate]);

	const handleNextTier = useCallback(() => {
		if (!progress) return;
		const next = NEXT_TIER[progress.currentActiveTier];
		if (!next) return;

		const updatedProgress: StudentProgressState = {
			...progress,
			currentActiveTier: next as Tier,
			tierMastery: {
				...progress.tierMastery,
				[progress.currentActiveTier]: {
					...(progress.tierMastery[progress.currentActiveTier as Tier] ?? {
						accuracyWindow: [],
						regressionFlag: false,
					}),
					isMastered: true,
					masteredAt: new Date().toISOString(),
				},
				[next]: {
					accuracyWindow: [],
					isMastered: false,
					masteredAt: null,
					regressionFlag: false,
				},
			},
		};

		useGameStore.getState().setProgress(updatedProgress);
		useGameStore.getState().endSession();
	}, [progress]);

	if (!runMap) {
		return (
			<div
				style={{
					display: "flex",
					justifyContent: "center",
					alignItems: "center",
					height: "100vh",
					background: tierBg,
				}}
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
					background: tierBg,
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<TierBadge tier={currentTier} />
				<StarCounter />
				<RunMapView runMap={runMap} onSelectNode={handleSelectNode} />
			</div>
		);
	}

	// ─── VICTORY PHASE ─────────────────────────────────────
	if (runPhase === "victory") {
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		const isBoss = currentNode?.type === "boss";
		const tierUnlockable = isBoss && progress ? canUnlockNextTier(progress, starsEarned) : false;
		const nextTierNum = NEXT_TIER[currentTier];
		const nextTierInfo = nextTierNum ? getTierInfo(nextTierNum) : null;
		const currentTierInfo = getTierInfo(currentTier);
		const completedCount = runMap.nodes.filter((n) => n.completed).length;
		const totalNodes = runMap.nodes.length;
		const starsPossible = useGameStore.getState().starsPossible;

		// Boss defeat = run complete → show full run summary
		if (isBoss) {
			return (
				<div
					style={{
						position: "relative",
						width: "100%",
						height: "100vh",
						background: tierBg,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "center",
						gap: "var(--space-lg)",
						padding: "var(--space-lg)",
					}}
				>
					<h1
						style={{
							fontSize: "2.5rem",
							fontWeight: 700,
							color: "var(--color-accent)",
							textAlign: "center",
						}}
					>
						Run Complete!
					</h1>
					<p
						style={{
							fontSize: "1.25rem",
							color: currentTierInfo.color,
							fontWeight: 600,
						}}
					>
						{currentTierInfo.name} — Cleared
					</p>

					{/* Run stats card */}
					<div
						style={{
							background: "var(--color-bg-surface)",
							borderRadius: "var(--radius-lg)",
							padding: "var(--space-xl)",
							minWidth: 280,
							display: "flex",
							flexDirection: "column",
							gap: "var(--space-md)",
						}}
					>
						<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Stars Earned</span>
							<span style={{ fontSize: "1.5rem", fontWeight: 700 }}>
								★ {starsEarned}
								{starsPossible > 0 ? ` / ${starsPossible}` : ""}
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Encounters</span>
							<span style={{ fontWeight: 600 }}>
								{completedCount} / {totalNodes}
							</span>
						</div>
						{starsPossible > 0 && (
							<div style={{ display: "flex", justifyContent: "space-between" }}>
								<span style={{ color: "var(--color-text-muted)" }}>Accuracy</span>
								<span style={{ fontWeight: 600 }}>
									{Math.round((starsEarned / starsPossible) * 100)}%
								</span>
							</div>
						)}
						{starsEarned === starsPossible && starsPossible > 0 && (
							<div
								style={{
									textAlign: "center",
									padding: "var(--space-sm)",
									background: "var(--color-accent)",
									color: "var(--color-bg)",
									borderRadius: "var(--radius-md)",
									fontWeight: 700,
								}}
							>
								Perfect Run!
							</div>
						)}
					</div>

					{/* Tier unlock banner */}
					{tierUnlockable && nextTierInfo && (
						<div
							style={{
								padding: "var(--space-md) var(--space-xl)",
								background: `linear-gradient(135deg, ${nextTierInfo.color}22, ${nextTierInfo.color}44)`,
								border: `2px solid ${nextTierInfo.color}`,
								borderRadius: "var(--radius-lg)",
								textAlign: "center",
							}}
						>
							<div style={{ fontSize: "1.25rem", fontWeight: 700, color: nextTierInfo.color }}>
								New Challenge Unlocked!
							</div>
							<div style={{ color: "var(--color-text)", marginTop: "var(--space-xs)" }}>
								{nextTierInfo.name}
							</div>
						</div>
					)}

					{/* Action buttons */}
					<div
						style={{
							display: "flex",
							gap: "var(--space-md)",
							flexWrap: "wrap",
							justifyContent: "center",
						}}
					>
						{tierUnlockable && nextTierInfo && (
							<button
								type="button"
								onClick={handleNextTier}
								style={{
									padding: "var(--space-md) var(--space-xl)",
									fontSize: "1.25rem",
									fontWeight: 700,
									borderRadius: "var(--radius-md)",
									background: nextTierInfo.color,
									color: "white",
								}}
							>
								Start {nextTierInfo.name}
							</button>
						)}
						<button
							type="button"
							onClick={() => {
								useGameStore.getState().endSession();
								navigate("/battle");
							}}
							style={{
								padding: "var(--space-md) var(--space-xl)",
								fontSize: "1.125rem",
								fontWeight: 600,
								borderRadius: "var(--radius-md)",
								background: tierUnlockable ? "var(--color-bg-surface)" : "var(--color-accent)",
								color: tierUnlockable ? "var(--color-text)" : "var(--color-bg)",
								border: "1px solid var(--color-text-muted)",
							}}
						>
							Play Again
						</button>
						<button
							type="button"
							onClick={() => {
								useGameStore.getState().endSession();
								navigate("/home");
							}}
							style={{
								padding: "var(--space-md) var(--space-xl)",
								fontSize: "1rem",
								borderRadius: "var(--radius-md)",
								background: "none",
								color: "var(--color-text-muted)",
								border: "1px solid var(--color-text-muted)",
							}}
						>
							Home
						</button>
					</div>
				</div>
			);
		}

		// Non-boss fight complete → brief popup, continue to map
		return (
			<div
				style={{
					position: "relative",
					width: "100%",
					height: "100vh",
					background: tierBg,
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					gap: "var(--space-xl)",
				}}
			>
				<TierBadge tier={currentTier} />
				<StarCounter />

				<h2 style={{ fontSize: "2rem", color: "var(--color-correct)" }}>Enemy Defeated!</h2>

				{lastEncounterStats && (
					<div style={{ fontSize: "1.5rem", fontWeight: 700 }}>
						★ +{lastEncounterStats.starsEarned}
					</div>
				)}

				<div style={{ color: "var(--color-text-muted)" }}>
					{completedCount} / {totalNodes} encounters cleared
				</div>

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
					Continue
				</button>
			</div>
		);
	}

	// ─── FIGHT PHASE ───────────────────────────────────────
	return (
		<div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden" }}>
			<BattleScene />
			<TierBadge tier={currentTier} />
			<BattleOverlay />
		</div>
	);
}
