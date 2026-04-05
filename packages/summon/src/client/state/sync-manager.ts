/**
 * Sync Queue Manager
 *
 * Accumulates game events and drains automatically when online.
 * - Online: near-real-time batches
 * - Offline: accumulate and batch on reconnect
 * - Exponential backoff on failure
 * - Subtle sync status indicator
 */

import { SyncStatus } from "../../shared/index.js";
import type { GameEvent } from "../../shared/schemas.js";
import { getBridgeToken } from "../bridge.js";
import type { GamePersistence } from "./persistence.js";

const SYNC_ENDPOINT = "/api/v1/game/sync";
const MAX_BATCH_SIZE = 50;
const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;

export interface SyncCallbacks {
	onStatusChange: (status: SyncStatus) => void;
	onPendingCountChange: (count: number) => void;
	onCorrections: (corrections: unknown[]) => void;
}

export class SyncManager {
	private drainTimeout: ReturnType<typeof setTimeout> | null = null;
	private backoffMs = INITIAL_BACKOFF_MS;
	private isDraining = false;
	private online = typeof navigator !== "undefined" ? navigator.onLine : true;

	constructor(
		private persistence: GamePersistence,
		private callbacks: SyncCallbacks,
	) {
		if (typeof window !== "undefined") {
			window.addEventListener("online", this.handleOnline);
			window.addEventListener("offline", this.handleOffline);
		}
	}

	/** Add an event to the sync queue and trigger drain. */
	async enqueue(event: GameEvent): Promise<void> {
		await this.persistence.addToSyncQueue(event);
		const count = await this.persistence.getSyncQueueCount();
		this.callbacks.onPendingCountChange(count);

		if (this.online) {
			this.scheduleDrain(0);
		} else {
			this.callbacks.onStatusChange(SyncStatus.OFFLINE_PENDING);
		}
	}

	/** Attempt to drain the sync queue. */
	async drain(): Promise<boolean> {
		if (this.isDraining || !this.online) return false;
		this.isDraining = true;

		try {
			const entries = await this.persistence.getSyncQueue();
			if (entries.length === 0) {
				this.callbacks.onStatusChange(SyncStatus.ONLINE_SYNCED);
				this.callbacks.onPendingCountChange(0);
				this.isDraining = false;
				return true;
			}

			this.callbacks.onStatusChange(SyncStatus.ONLINE_SYNCING);

			// Batch events
			const batch = entries.slice(0, MAX_BATCH_SIZE);
			const events = batch.map((e) => e.event);

			const headers: Record<string, string> = {
				"Content-Type": "application/json",
			};
			const bridgeToken = getBridgeToken();
			if (bridgeToken) {
				headers["Authorization"] = `Bearer ${bridgeToken}`;
			}

			const response = await fetch(SYNC_ENDPOINT, {
				method: "POST",
				headers,
				...(bridgeToken ? {} : { credentials: "include" as const }),
				body: JSON.stringify({ events }),
			});

			if (!response.ok) {
				throw new Error(`Sync failed: ${response.status}`);
			}

			const data = await response.json();

			// Remove synced events
			const maxId = Math.max(...batch.map((e) => e.id ?? 0));
			await this.persistence.removeSyncedEvents(maxId);

			// Handle corrections
			if (data.corrections && data.corrections.length > 0) {
				this.callbacks.onCorrections(data.corrections);
			}

			// Reset backoff on success
			this.backoffMs = INITIAL_BACKOFF_MS;

			// Check if more events remain
			const remaining = await this.persistence.getSyncQueueCount();
			this.callbacks.onPendingCountChange(remaining);

			if (remaining > 0) {
				this.scheduleDrain(100); // Quick follow-up
			} else {
				this.callbacks.onStatusChange(SyncStatus.ONLINE_SYNCED);
			}

			this.isDraining = false;
			return true;
		} catch {
			// Exponential backoff
			this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
			this.scheduleDrain(this.backoffMs);
			this.isDraining = false;
			return false;
		}
	}

	/** Force drain (e.g., before logout). Returns when complete or fails. */
	async forceDrain(): Promise<void> {
		const maxAttempts = 5;
		for (let i = 0; i < maxAttempts; i++) {
			const success = await this.drain();
			if (success) return;
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}

	/** Clean up listeners. */
	destroy(): void {
		if (this.drainTimeout) {
			clearTimeout(this.drainTimeout);
		}
		if (typeof window !== "undefined") {
			window.removeEventListener("online", this.handleOnline);
			window.removeEventListener("offline", this.handleOffline);
		}
	}

	private scheduleDrain(delayMs: number): void {
		if (this.drainTimeout) clearTimeout(this.drainTimeout);
		this.drainTimeout = setTimeout(() => this.drain(), delayMs);
	}

	private handleOnline = (): void => {
		this.online = true;
		this.backoffMs = INITIAL_BACKOFF_MS;
		this.scheduleDrain(0);
	};

	private handleOffline = (): void => {
		this.online = false;
		this.callbacks.onStatusChange(SyncStatus.OFFLINE_PENDING);
	};
}
