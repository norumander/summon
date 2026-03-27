/**
 * Battle Scene — emoji-based placeholder for Pixi canvas.
 *
 * Shows hero (bottom-left) and enemy (top-right) with basic
 * CSS animations for attacks, dodges, and defeats.
 * Will be replaced with Pixi.js sprite rendering.
 */

import { useEffect, useState } from "react";
import { useGameStore } from "../../state/game-store.js";

export type BattleAnimState =
	| "idle"
	| "hero-attack" // Hero lunges toward enemy
	| "hero-dodge" // Hero sidesteps (correct answer)
	| "hero-ouch" // Hero stumbles (wrong answer)
	| "enemy-attack" // Enemy lunges toward hero
	| "enemy-hit" // Enemy recoils from damage
	| "enemy-defeat"; // Enemy dissolves

/** Duration of each animation in ms */
const ANIM_DURATIONS: Record<BattleAnimState, number> = {
	idle: 0,
	"hero-attack": 400,
	"hero-dodge": 375,
	"hero-ouch": 350,
	"enemy-attack": 500,
	"enemy-hit": 300,
	"enemy-defeat": 600,
};

// Singleton animation queue so the BattleOverlay can trigger animations
let pendingAnim: BattleAnimState | null = null;
let animResolve: (() => void) | null = null;

/** Trigger a battle animation. Returns a promise that resolves when it finishes. */
export function triggerBattleAnim(anim: BattleAnimState): Promise<void> {
	return new Promise((resolve) => {
		pendingAnim = anim;
		animResolve = resolve;
	});
}

export function BattleScene() {
	const runPhase = useGameStore((s) => s.runPhase);
	const isTutorial = runPhase === "tutorial";

	const normalEnemyHearts = useGameStore((s) => s.enemyHearts);
	const normalEnemyMaxHearts = useGameStore((s) => s.enemyMaxHearts);
	const tutorialEnemyHearts = useGameStore((s) => s.tutorialEnemyHearts);
	const tutorialEnemyMaxHearts = useGameStore((s) => s.tutorialEnemyMaxHearts);

	const enemyHearts = isTutorial ? tutorialEnemyHearts : normalEnemyHearts;
	const enemyMaxHearts = isTutorial ? tutorialEnemyMaxHearts : normalEnemyMaxHearts;
	const comparisonChallenge = useGameStore((s) => s.comparisonChallenge);
	const [animState, setAnimState] = useState<BattleAnimState>("idle");

	// Poll for pending animations
	useEffect(() => {
		const interval = setInterval(() => {
			if (pendingAnim && animState === "idle") {
				const anim = pendingAnim;
				const resolve = animResolve;
				pendingAnim = null;
				animResolve = null;

				setAnimState(anim);
				setTimeout(() => {
					setAnimState("idle");
					resolve?.();
				}, ANIM_DURATIONS[anim]);
			}
		}, 50);
		return () => clearInterval(interval);
	}, [animState]);

	// Floating damage number
	const [damageFloat, setDamageFloat] = useState<{ value: number; key: number } | null>(null);
	const showDamage = (value: number) => {
		setDamageFloat({ value, key: Date.now() });
		setTimeout(() => setDamageFloat(null), 700);
	};

	// Expose showDamage globally for BattleOverlay
	useEffect(() => {
		(window as unknown as Record<string, unknown>).__showDamage = showDamage;
		return () => {
			(window as unknown as Record<string, unknown>).__showDamage = undefined;
		};
	});

	// Sprite paths for enemies and hero
	const STANDARD_ENEMIES = [
		"goblin",
		"slime",
		"skeleton",
		"spider",
		"bat",
		"golem",
		"mimic",
		"ghost",
		"cultist",
		"witch",
	];
	const currentNodeId = useGameStore((s) => s.runMap?.currentNodeId ?? 0);
	const currentNodeType = useGameStore((s) => {
		const map = s.runMap;
		if (!map) return "fight";
		const node = map.nodes.find((n) => n.id === map.currentNodeId);
		return node?.type ?? "fight";
	});
	const selectedAscensionId = useGameStore((s) => s.selectedAscensionId);
	const currentMapIndex = useGameStore((s) => s.currentMapIndex);

	// Bosses cycle: ascension 1 maps use bosses 1-3, ascension 2 uses 4-6, etc.
	const bossOffset = ((selectedAscensionId - 1) % 2) * 3; // 0 or 3
	const bossNumber = bossOffset + currentMapIndex + 1; // 1-6

	const enemySrc =
		enemyHearts <= 0
			? null
			: currentNodeType === "boss"
				? `/sprites/enemies/boss-tier${bossNumber}.png`
				: `/sprites/enemies/${STANDARD_ENEMIES[currentNodeId % STANDARD_ENEMIES.length]}.png`;
	const heroSrc = "/sprites/hero/wizard-back.png";

	// Ground tiles cycle through 15 backgrounds per map
	const GROUND_TILES = [
		"grass",
		"dry",
		"rock",
		"ice",
		"crystal",
		"sand",
		"volcanic",
		"pond",
		"forest",
		"beach",
		"cloud",
		"runes",
		"gears",
		"mushroom",
		"void",
	];
	const groundIndex =
		((selectedAscensionId - 1) * 3 + currentMapIndex + currentNodeId) % GROUND_TILES.length;
	const groundSrc = `/sprites/backgrounds/${GROUND_TILES[groundIndex]}.png`;
	const backdropSrc = `/sprites/backgrounds/backdrop-${GROUND_TILES[groundIndex]}.png`;

	return (
		<div
			style={{
				position: "absolute",
				inset: 0,
				background: "linear-gradient(180deg, #1a1a3e 0%, #0f0f2a 60%, #151530 100%)",
				overflow: "hidden",
			}}
		>
			{/* Full-screen backdrop */}
			<img
				src={backdropSrc}
				alt=""
				style={{
					position: "absolute",
					inset: 0,
					width: "100%",
					height: "100%",
					objectFit: "cover",
					imageRendering: "pixelated",
					zIndex: 0,
					opacity: 0.7,
				}}
			/>
			{/* Enemy group — intent, hearts, sprite, ground tile */}
			<div
				style={{
					position: "absolute",
					top: "15%",
					right: "25%",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: 4,
					zIndex: 2,
				}}
			>
				{/* Ground tile — absolutely positioned, centered, behind everything */}
				<img
					src={groundSrc}
					alt=""
					style={{
						position: "absolute",
						top: "50%",
						left: "50%",
						transform: "translate(-50%, -10%)",
						width: 280,
						height: "auto",
						imageRendering: "pixelated",
						opacity: 0.85,
						zIndex: -1,
						pointerEvents: "none",
					}}
				/>
				{/* Comparison intent */}
				{comparisonChallenge && (
					<div
						data-tutorial-target="intent"
						style={{
							padding: "4px 12px",
							background: "rgba(0, 0, 0, 0.7)",
							borderRadius: "8px",
							fontSize: "1rem",
							fontWeight: 700,
							color: "var(--color-accent)",
							whiteSpace: "nowrap",
						}}
					>
						{comparisonChallenge.displayText}
					</div>
				)}

				{/* Hearts — above enemy */}
				<div style={{ display: "flex", gap: 2, justifyContent: "center" }}>
					{Array.from({ length: Math.ceil(enemyMaxHearts / 2) }).map((_, i) => {
						const unitIndex = i * 2;
						const remaining = enemyHearts - unitIndex;
						const src =
							remaining >= 2
								? "/sprites/ui/full.png"
								: remaining === 1
									? "/sprites/ui/half.png"
									: "/sprites/ui/empty.png";
						return (
							<img
								key={i}
								src={src}
								alt={remaining >= 2 ? "full heart" : remaining === 1 ? "half heart" : "empty heart"}
								style={{
									width: 21,
									height: 21,
									imageRendering: "pixelated",
								}}
							/>
						);
					})}
				</div>

				{/* Enemy sprite */}
				<div
					style={{
						transition: "transform 0.15s ease-out, opacity 0.3s ease-out",
						...(animState === "enemy-attack"
							? { transform: "translateX(-60px) translateY(20px)" }
							: animState === "enemy-hit"
								? { transform: "translateX(20px) rotate(-8deg)" }
								: animState === "enemy-defeat"
									? { transform: "scale(0.3) rotate(30deg)", opacity: 0 }
									: {}),
					}}
				>
					{enemySrc ? (
						<img
							src={enemySrc}
							alt="Enemy"
							style={{
								width: currentNodeType === "boss" ? 180 : 128,
								height: "auto",
								imageRendering: "pixelated",
								filter: animState === "enemy-hit" ? "brightness(2)" : "none",
								transform: "scaleX(-1)",
							}}
						/>
					) : (
						<span style={{ fontSize: "4rem" }}>💥</span>
					)}
				</div>
			</div>

			{/* Hero group — sprite + name, center-aligned */}
			<div
				style={{
					position: "absolute",
					bottom: "25%",
					left: "15%",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: 4,
					zIndex: 2,
				}}
			>
				{/* Ground tile — absolutely positioned, centered, behind everything */}
				<img
					src={groundSrc}
					alt=""
					style={{
						position: "absolute",
						top: "50%",
						left: "50%",
						transform: "translate(-50%, -10%)",
						width: 260,
						height: "auto",
						imageRendering: "pixelated",
						opacity: 0.85,
						zIndex: -1,
						pointerEvents: "none",
					}}
				/>
				<div
					style={{
						transition: "transform 0.15s ease-out",
						...(animState === "hero-attack"
							? { transform: "translateX(80px) translateY(-20px)" }
							: animState === "hero-dodge"
								? { transform: "translateX(-30px) translateY(-15px)" }
								: animState === "hero-ouch"
									? { transform: "translateX(10px) rotate(10deg)" }
									: {}),
					}}
				>
					<img
						src={heroSrc}
						alt="Hero"
						style={{
							width: 120,
							height: "auto",
							imageRendering: "pixelated",
						}}
					/>
				</div>
				<div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>You</div>
			</div>

			{/* Damage float */}
			{damageFloat && (
				<div
					key={damageFloat.key}
					style={{
						position: "absolute",
						top: "18%",
						right: "22%",
						display: "flex",
						gap: 1,
						animation: "damageFloat 0.7s ease-out forwards",
						pointerEvents: "none",
						zIndex: 10,
					}}
				>
					<img
						src={damageFloat.value >= 2 ? "/sprites/ui/full.png" : "/sprites/ui/half.png"}
						alt="heart damage"
						style={{ width: 21, height: 21, imageRendering: "pixelated" }}
					/>
				</div>
			)}

			{/* Animation keyframes */}
			<style>{`
				@keyframes damageFloat {
					0% { opacity: 1; transform: translateY(0); }
					100% { opacity: 0; transform: translateY(-40px); }
				}
				@media (prefers-reduced-motion: reduce) {
					@keyframes damageFloat {
						0%, 100% { opacity: 1; transform: none; }
					}
				}
			`}</style>
		</div>
	);
}
