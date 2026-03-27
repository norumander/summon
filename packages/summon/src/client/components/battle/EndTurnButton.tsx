/**
 * End Turn Button — lower-right.
 * Disabled during answer overlay.
 */

import { useGameStore } from "../../state/game-store.js";

interface EndTurnButtonProps {
	onEndTurn: () => void;
}

export function EndTurnButton({ onEndTurn }: EndTurnButtonProps) {
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const enemyHearts = useGameStore((s) => s.enemyHearts);
	const disabled = answerOverlayOpen || enemyHearts <= 0;

	return (
		<button
			type="button"
			onClick={onEndTurn}
			disabled={disabled}
			style={{
				position: "absolute",
				bottom: "var(--space-lg)",
				right: "var(--space-md)",
				padding: "var(--space-md) var(--space-lg)",
				fontSize: "1rem",
				fontWeight: 600,
				borderRadius: "var(--radius-md)",
				background: disabled ? "var(--color-bg-surface)" : "var(--color-accent-dim)",
				color: disabled ? "var(--color-text-muted)" : "var(--color-text)",
				border: "1px solid var(--color-text-muted)",
				opacity: disabled ? 0.5 : 1,
				zIndex: 10,
			}}
		>
			End Turn
		</button>
	);
}
