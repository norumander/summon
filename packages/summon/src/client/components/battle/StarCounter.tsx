/**
 * Star Counter — always visible during gameplay (upper-left).
 * Shows current stars and tier threshold (e.g., "★ 23 / 35").
 * Must never be obscured by animations (QA-1).
 */

import { useGameStore } from "../../state/game-store.js";

export function StarCounter() {
	const starsEarned = useGameStore((s) => s.starsEarned);
	const session = useGameStore((s) => s.session);
	const threshold = session?.tierUnlockThreshold ?? 0;

	return (
		<div
			style={{
				position: "absolute",
				top: "var(--space-md)",
				left: "var(--space-md)",
				display: "flex",
				alignItems: "center",
				gap: "var(--space-xs)",
				padding: "var(--space-sm) var(--space-md)",
				background: "rgba(0, 0, 0, 0.6)",
				borderRadius: "var(--radius-md)",
				fontSize: "1.25rem",
				fontWeight: 700,
				zIndex: 10,
			}}
		>
			<span style={{ color: "var(--color-accent)" }}>★</span>
			<span>{starsEarned}</span>
			<span style={{ color: "var(--color-text-muted)" }}>/</span>
			<span style={{ color: "var(--color-text-muted)" }}>{threshold}</span>
		</div>
	);
}
