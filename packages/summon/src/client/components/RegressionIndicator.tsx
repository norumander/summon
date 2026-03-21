/**
 * Regression Indicator (TASK-032)
 *
 * Subtle indicator when accuracy on a mastered tier drops below 70%
 * over 10 consecutive problems. Not alarming — consistent with DI's
 * positive framing.
 */

import { useGameStore } from "../state/game-store.js";

export function RegressionIndicator() {
	const progress = useGameStore((s) => s.progress);
	if (!progress) return null;

	const regressingTiers = Object.entries(progress.tierMastery)
		.filter(([_, mastery]) => mastery?.regressionFlag)
		.map(([tier]) => Number(tier));

	if (regressingTiers.length === 0) return null;

	return (
		<div
			style={{
				position: "fixed",
				top: "var(--space-md)",
				right: "var(--space-md)",
				padding: "var(--space-sm) var(--space-md)",
				background: "rgba(224, 160, 32, 0.15)",
				border: "1px solid var(--color-ec-amber)",
				borderRadius: "var(--radius-md)",
				fontSize: "var(--font-size-small)",
				color: "var(--color-ec-amber)",
				maxWidth: 200,
			}}
		>
			<span style={{ fontWeight: 600 }}>Keep practicing!</span>
			<br />
			Some skills could use a refresh.
		</div>
	);
}
