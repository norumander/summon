/**
 * Energy Pips — lower-left display showing available energy.
 * 3 pips total in V1, filled/empty based on current energy.
 */

import { ENERGY_PER_TURN } from "../../../shared/index.js";
import { useGameStore } from "../../state/game-store.js";

export function EnergyPips() {
	const energy = useGameStore((s) => s.energy);

	return (
		<div
			style={{
				position: "absolute",
				bottom: "var(--space-lg)",
				left: "var(--space-md)",
				display: "flex",
				gap: "var(--space-xs)",
				zIndex: 10,
			}}
		>
			{Array.from({ length: ENERGY_PER_TURN }, (_, i) => (
				<div
					key={i}
					style={{
						width: 24,
						height: 24,
						borderRadius: "50%",
						background: i < energy ? "var(--color-energy)" : "var(--color-bg-surface)",
						border: "2px solid var(--color-energy)",
						transition: "background var(--duration-fast)",
					}}
				/>
			))}
		</div>
	);
}
