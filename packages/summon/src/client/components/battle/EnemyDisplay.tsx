/**
 * Enemy Display — HP bar and shape pattern (Tier 3+).
 * Upper half of battle screen.
 */

import { useGameStore } from "../../state/game-store.js";

const SHAPE_LABELS: Record<string, string> = {
	TRIANGLE_RIGHT: "▶",
	SPLIT_CIRCLE: "◐",
	TRIANGLE_LEFT: "◀",
	DOUBLE_TRIANGLE: "⏩",
};

export function EnemyDisplay() {
	const enemyHp = useGameStore((s) => s.enemyHp);
	const enemyMaxHp = useGameStore((s) => s.enemyMaxHp);
	const shapePattern = useGameStore((s) => s.shapePattern);
	const matchedShapes = useGameStore((s) => s.matchedShapes);

	const hpPercent = enemyMaxHp > 0 ? (enemyHp / enemyMaxHp) * 100 : 0;

	return (
		<div
			style={{
				position: "absolute",
				top: "var(--space-xl)",
				left: "50%",
				transform: "translateX(-50%)",
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				gap: "var(--space-sm)",
				zIndex: 5,
			}}
		>
			{/* Shape pattern (Tier 3+) */}
			{shapePattern && shapePattern.length > 0 && (
				<div style={{ display: "flex", gap: "var(--space-sm)" }}>
					{shapePattern.map((shape, i) => {
						const isMatched = i < matchedShapes.length;
						return (
							<span
								key={`${shape}-${i}`}
								style={{
									fontSize: "1.5rem",
									opacity: isMatched ? 0.3 : 1,
									transition: "opacity var(--duration-normal)",
								}}
							>
								{SHAPE_LABELS[shape] ?? "?"}
							</span>
						);
					})}
				</div>
			)}

			{/* HP Bar */}
			<div
				style={{
					width: 200,
					height: 16,
					background: "var(--color-hp-bg)",
					borderRadius: "var(--radius-sm)",
					overflow: "hidden",
					border: "1px solid var(--color-text-muted)",
				}}
			>
				<div
					style={{
						width: `${hpPercent}%`,
						height: "100%",
						background: "var(--color-hp-bar)",
						transition: "width var(--duration-normal)",
						borderRadius: "var(--radius-sm)",
					}}
				/>
			</div>
			<span style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
				{enemyHp} / {enemyMaxHp}
			</span>
		</div>
	);
}
