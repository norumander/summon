/**
 * Battle Page — main gameplay.
 *
 * Ascension flow: 3 maps per ascension. Each map is the 7-node branching layout.
 * Map → Fight → Victory → Map → ... → Boss → next map or ascension complete.
 */

import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getAscension } from "../../engine/ascension.js";
import { generateRunMap } from "../../engine/run-map.js";
import { computeTutorialDepth, getTutorialConfig } from "../../engine/tutorial-system.js";
import { type StudentProgressState, TIER_CONFIGS, Tier } from "../../shared/index.js";
import { getAudioManager } from "../audio/audio-manager.js";
import { MuteToggle } from "../components/MuteToggle.js";
import { RunMapView } from "../components/RunMapView.js";
import { TIER_BACKGROUNDS, TierBadge, getTierInfo } from "../components/TierBadge.js";
import { BattleOverlay } from "../components/battle/BattleOverlay.js";
import { BattleScene } from "../components/battle/BattleScene.js";
import { StarCounter } from "../components/battle/StarCounter.js";
import { TutorialFight } from "../components/tutorial/TutorialFight.js";
import { TutorialOverlay } from "../components/tutorial/TutorialOverlay.js";
import { useTutorial } from "../components/tutorial/useTutorial.js";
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

export function BattlePage() {
	const navigate = useNavigate();
	const progress = useGameStore((s) => s.progress);
	const session = useGameStore((s) => s.session);
	const runMap = useGameStore((s) => s.runMap);
	const userId = useGameStore((s) => s.userId);
	const runPhase = useGameStore((s) => s.runPhase);
	const lastEncounterStats = useGameStore((s) => s.lastEncounterStats);
	const starsEarned = useGameStore((s) => s.starsEarned);
	const selectedAscensionId = useGameStore((s) => s.selectedAscensionId);
	const currentMapIndex = useGameStore((s) => s.currentMapIndex);

	const ascension = getAscension(selectedAscensionId);
	const currentMap = ascension?.maps[currentMapIndex];
	const currentTier = (currentMap?.tier ?? Tier.ADDITION_BASIC) as Tier;
	const tierBg = TIER_BACKGROUNDS[currentTier] ?? TIER_BACKGROUNDS[1];
	const mapName = currentMap?.name ?? "Unknown";

	// Tutorial
	const { tutorialActive, currentStep, handleStepSeen, skipTutorial } = useTutorial(
		currentMapIndex === 0,
	);

	// Ensure progress exists
	useEffect(() => {
		if (!progress && userId) {
			useGameStore.getState().setProgress(createDefaultProgress(userId));
		}
	}, [progress, userId]);

	// Initialize session and run map for current ascension map
	useEffect(() => {
		if (!session && progress && ascension) {
			const seed = `${ascension.id}-${currentMapIndex}-${crypto.randomUUID()}`;
			const map = generateRunMap(seed, currentTier, currentMapIndex);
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
			// Tutorial only on first map of the ascension
			if (currentMapIndex === 0) {
				const mastery = progress.tierMastery[currentTier as Tier];
				const depth = computeTutorialDepth(mastery?.accuracyWindow ?? []);
				const tutConfig = getTutorialConfig(depth, currentTier);
				useGameStore.getState().startTutorial(tutConfig);
			} else {
				useGameStore.getState().goToMap();
			}
		}
	}, [session, currentTier, currentMapIndex, progress, ascension]);

	const handleSelectNode = useCallback(
		(nodeId: number) => {
			if (!runMap) return;
			const node = runMap.nodes.find((n) => n.id === nodeId);
			if (!node || node.type === "tutorial") return; // Tutorial auto-completes, not selectable
			useGameStore.getState().advanceToNode(nodeId);
			useGameStore.getState().startEncounter(node, currentTier);
		},
		[runMap, currentTier],
	);

	const handleVictoryContinue = useCallback(() => {
		useGameStore.getState().goToMap();
	}, []);

	/** Advance to next map in the ascension. */
	const handleNextMap = useCallback(() => {
		useGameStore.getState().advanceMap();
		useGameStore.getState().endSession(); // Triggers session init for next map
	}, []);

	/** Ascension complete — mark cleared and go home. */
	const handleAscensionComplete = useCallback(() => {
		if (ascension) {
			useGameStore.getState().clearAscension(ascension.id);
		}
		useGameStore.getState().endSession();
		navigate("/home");
	}, [ascension, navigate]);

	if (!runMap || !ascension) {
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
				{/* Map name + progress */}
				<div
					style={{
						position: "absolute",
						top: 50,
						left: "50%",
						transform: "translateX(-50%)",
						textAlign: "center",
						zIndex: 10,
					}}
				>
					<div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--color-text)" }}>
						{mapName}
					</div>
					<div style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
						Map {currentMapIndex + 1} of 3 — {ascension.name}
					</div>
				</div>
				<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
					<StarCounter />
					<MuteToggle />
				</div>
				<RunMapView runMap={runMap} onSelectNode={handleSelectNode} />
			</div>
		);
	}

	// ─── VICTORY PHASE ─────────────────────────────────────
	if (runPhase === "victory") {
		const currentNode = runMap.nodes.find((n) => n.id === runMap.currentNodeId);
		const isBoss = currentNode?.type === "boss";

		// Boss defeated = map complete
		if (isBoss) {
			const isLastMap = currentMapIndex >= 2;
			const nextMapInfo = !isLastMap ? ascension.maps[currentMapIndex + 1] : null;
			const starsPossible = useGameStore.getState().starsPossible;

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
						}}
					>
						{isLastMap ? "Ascension Complete!" : "Map Complete!"}
					</h1>
					<p
						style={{ fontSize: "1.25rem", color: getTierInfo(currentTier).color, fontWeight: 600 }}
					>
						{mapName} — Cleared
					</p>

					{/* Run stats */}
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
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Stars</span>
							<span style={{ fontSize: "1.25rem", fontWeight: 700 }}>
								★ {starsEarned}
								{starsPossible > 0 ? ` / ${starsPossible}` : ""}
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Fights</span>
							<span style={{ fontWeight: 600 }}>
								{runMap.nodes.filter((n) => n.completed && n.type === "fight").length} ⚔️
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Mystery Rooms</span>
							<span style={{ fontWeight: 600 }}>
								{runMap.nodes.filter((n) => n.completed && n.type === "mystery").length} ❓
							</span>
						</div>
						<div style={{ display: "flex", justifyContent: "space-between" }}>
							<span style={{ color: "var(--color-text-muted)" }}>Map</span>
							<span style={{ fontWeight: 600 }}>{currentMapIndex + 1} / 3</span>
						</div>
					</div>

					{/* Next map preview or ascension complete */}
					{!isLastMap && nextMapInfo && (
						<div
							style={{
								padding: "var(--space-md) var(--space-xl)",
								background: `${getTierInfo(nextMapInfo.tier).color}22`,
								border: `2px solid ${getTierInfo(nextMapInfo.tier).color}`,
								borderRadius: "var(--radius-lg)",
								textAlign: "center",
							}}
						>
							<div style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>Next Map</div>
							<div
								style={{
									fontSize: "1.25rem",
									fontWeight: 700,
									color: getTierInfo(nextMapInfo.tier).color,
								}}
							>
								{nextMapInfo.name}
							</div>
						</div>
					)}

					{isLastMap && (
						<div
							style={{
								padding: "var(--space-md) var(--space-xl)",
								background: "var(--color-accent)",
								color: "var(--color-bg)",
								borderRadius: "var(--radius-lg)",
								fontWeight: 700,
								fontSize: "1.125rem",
								textAlign: "center",
							}}
						>
							{ascension.name} — Conquered!
						</div>
					)}

					{/* Buttons */}
					<div
						style={{
							display: "flex",
							gap: "var(--space-md)",
							flexWrap: "wrap",
							justifyContent: "center",
						}}
					>
						{!isLastMap ? (
							<button
								type="button"
								onClick={handleNextMap}
								style={{
									padding: "var(--space-md) var(--space-xl)",
									fontSize: "1.25rem",
									fontWeight: 700,
									borderRadius: "var(--radius-md)",
									background: "var(--color-accent)",
									color: "var(--color-bg)",
								}}
							>
								Next Map
							</button>
						) : (
							<button
								type="button"
								onClick={handleAscensionComplete}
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
						)}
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

		// Non-boss fight complete
		const fightsCleared = runMap.nodes.filter((n) => n.completed && n.type === "fight").length;
		const mysteriesCleared = runMap.nodes.filter((n) => n.completed && n.type === "mystery").length;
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
				<div style={{ color: "var(--color-text-muted)", display: "flex", gap: "var(--space-lg)" }}>
					<span>{fightsCleared} ⚔️ Fights</span>
					{mysteriesCleared > 0 && <span>{mysteriesCleared} ❓ Mystery</span>}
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

	// ─── TUTORIAL PHASE ────────────────────────────────────
	if (runPhase === "tutorial") {
		return (
			<div
				style={{
					position: "relative",
					width: "100%",
					height: "100vh",
					overflow: "hidden",
					background: tierBg,
				}}
			>
				<TierBadge tier={currentTier} />
				<TutorialFight />
			</div>
		);
	}

	// ─── FIGHT PHASE ───────────────────────────────────────
	return (
		<div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden" }}>
			<BattleScene />
			<TierBadge tier={currentTier} />
			<BattleOverlay />
			{tutorialActive && (
				<>
					<TutorialOverlay step={currentStep} onStepSeen={handleStepSeen} />
					<button
						type="button"
						onClick={() => {
							skipTutorial();
							getAudioManager().stop();
							useGameStore.getState().completeTutorial();
						}}
						style={{
							position: "absolute",
							bottom: "var(--space-sm)",
							left: "var(--space-sm)",
							padding: "var(--space-xs) var(--space-sm)",
							fontSize: "var(--font-size-small)",
							background: "rgba(0, 0, 0, 0.5)",
							color: "var(--color-text-muted)",
							borderRadius: "var(--radius-sm)",
							border: "1px solid var(--color-text-muted)",
							zIndex: 95,
							opacity: 0.6,
						}}
					>
						Skip tutorial
					</button>
				</>
			)}
		</div>
	);
}
