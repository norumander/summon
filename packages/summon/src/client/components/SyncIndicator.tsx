/**
 * Sync Status Indicator — subtle UI showing sync state.
 * Online/synced, Online/syncing, Offline/pending.
 */

import { SyncStatus } from "../../shared/index.js";
import { useGameStore } from "../state/game-store.js";

const STATUS_STYLES: Record<SyncStatus, { color: string; label: string }> = {
	[SyncStatus.ONLINE_SYNCED]: { color: "var(--color-correct)", label: "Synced" },
	[SyncStatus.ONLINE_SYNCING]: { color: "var(--color-accent)", label: "Syncing..." },
	[SyncStatus.OFFLINE_PENDING]: { color: "var(--color-text-muted)", label: "Offline" },
};

export function SyncIndicator() {
	const syncStatus = useGameStore((s) => s.syncStatus);
	const pendingCount = useGameStore((s) => s.pendingEventCount);
	const { color, label } = STATUS_STYLES[syncStatus];

	return (
		<div
			style={{
				position: "fixed",
				bottom: "var(--space-sm)",
				right: "var(--space-sm)",
				display: "flex",
				alignItems: "center",
				gap: "var(--space-xs)",
				fontSize: "var(--font-size-small)",
				color: "var(--color-text-muted)",
				opacity: syncStatus === SyncStatus.ONLINE_SYNCED ? 0.3 : 0.8,
				transition: "opacity var(--duration-normal)",
			}}
		>
			<span
				style={{
					width: 8,
					height: 8,
					borderRadius: "50%",
					background: color,
					display: "inline-block",
				}}
			/>
			<span>{label}</span>
			{pendingCount > 0 && <span>({pendingCount})</span>}
		</div>
	);
}
