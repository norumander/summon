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

	const normalEnemyHp = useGameStore((s) => s.enemyHp);
	const normalEnemyMaxHp = useGameStore((s) => s.enemyMaxHp);
	const tutorialEnemyHp = useGameStore((s) => s.tutorialEnemyHp);
	const tutorialEnemyMaxHp = useGameStore((s) => s.tutorialEnemyMaxHp);

	const enemyHp = isTutorial ? tutorialEnemyHp : normalEnemyHp;
	const enemyMaxHp = isTutorial ? tutorialEnemyMaxHp : normalEnemyMaxHp;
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

	// Hero position based on animation
	const heroStyle = (): React.CSSProperties => {
		const base: React.CSSProperties = {
			position: "absolute",
			bottom: "30%",
			left: "20%",
			fontSize: "4rem",
			transition: "transform 0.15s ease-out",
			zIndex: 2,
		};

		switch (animState) {
			case "hero-attack":
				return { ...base, transform: "translateX(80px) translateY(-20px)" };
			case "hero-dodge":
				return { ...base, transform: "translateX(-30px) translateY(-15px)" };
			case "hero-ouch":
				return { ...base, transform: "translateX(10px) rotate(10deg)" };
			default:
				return { ...base, transform: "translateX(0) translateY(0)" };
		}
	};

	// Enemy position based on animation
	const enemyStyle = (): React.CSSProperties => {
		const base: React.CSSProperties = {
			position: "absolute",
			top: "20%",
			right: "20%",
			fontSize: "4rem",
			transition: "transform 0.15s ease-out, opacity 0.3s ease-out",
			zIndex: 2,
		};

		switch (animState) {
			case "enemy-attack":
				return { ...base, transform: "translateX(-60px) translateY(20px)" };
			case "enemy-hit":
				return { ...base, transform: "translateX(20px) rotate(-8deg)" };
			case "enemy-defeat":
				return { ...base, transform: "scale(0.3) rotate(30deg)", opacity: 0 };
			default:
				return { ...base, transform: "translateX(0) translateY(0)" };
		}
	};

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

	const enemyEmoji = enemyHp <= 0 ? "💥" : isTutorial ? "🎯" : "👾";
	const heroEmoji = animState === "hero-ouch" ? "😣" : "🧙";

	return (
		<div
			style={{
				position: "absolute",
				inset: 0,
				background: "linear-gradient(180deg, #1a1a3e 0%, #0f0f2a 60%, #151530 100%)",
				overflow: "hidden",
			}}
		>
			{/* Ground line */}
			<div
				style={{
					position: "absolute",
					bottom: "25%",
					left: 0,
					right: 0,
					height: 2,
					background: "rgba(255, 255, 255, 0.05)",
				}}
			/>

			{/* Comparison intent — above enemy head */}
			{comparisonChallenge && (
				<div
					style={{
						position: "absolute",
						top: "calc(20% - 3.5rem)",
						right: "12%",
						width: 160,
						textAlign: "center",
						zIndex: 5,
						padding: "4px 12px",
						background: "rgba(0, 0, 0, 0.7)",
						borderRadius: "8px",
						fontSize: "1rem",
						fontWeight: 700,
						color: "var(--color-accent)",
					}}
				>
					{comparisonChallenge.displayText}
				</div>
			)}

			{/* Enemy */}
			<div style={enemyStyle()}>{enemyEmoji}</div>

			{/* Enemy HP under the emoji */}
			<div
				style={{
					position: "absolute",
					top: "calc(20% + 5rem)",
					right: "15%",
					width: 120,
					textAlign: "center",
					zIndex: 3,
				}}
			>
				<div
					style={{
						height: 8,
						background: "var(--color-hp-bg)",
						borderRadius: 4,
						overflow: "hidden",
						border: "1px solid rgba(255,255,255,0.1)",
					}}
				>
					<div
						style={{
							width: `${enemyMaxHp > 0 ? (enemyHp / enemyMaxHp) * 100 : 0}%`,
							height: "100%",
							background: "var(--color-hp-bar)",
							transition: "width 0.3s ease-out",
						}}
					/>
				</div>
				<div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: 2 }}>
					{enemyHp} / {enemyMaxHp}
				</div>
			</div>

			{/* Hero */}
			<div style={heroStyle()}>{heroEmoji}</div>

			{/* Hero label */}
			<div
				style={{
					position: "absolute",
					bottom: "calc(30% - 2rem)",
					left: "18%",
					fontSize: "0.75rem",
					color: "var(--color-text-muted)",
				}}
			>
				You
			</div>

			{/* Damage float */}
			{damageFloat && (
				<div
					key={damageFloat.key}
					style={{
						position: "absolute",
						top: "18%",
						right: "22%",
						fontSize: "1.5rem",
						fontWeight: 700,
						color: "var(--color-accent)",
						animation: "damageFloat 0.7s ease-out forwards",
						pointerEvents: "none",
						zIndex: 10,
					}}
				>
					-{damageFloat.value}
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
