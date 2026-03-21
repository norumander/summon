import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SyncStatus } from "../../shared/index.js";
import { GamePersistence, openGameDB } from "./persistence.js";
import { type SyncCallbacks, SyncManager } from "./sync-manager.js";

let persistence: GamePersistence;
let callbacks: SyncCallbacks;
let statusChanges: SyncStatus[];
let pendingCounts: number[];

beforeEach(async () => {
	indexedDB = new IDBFactory();
	const db = await openGameDB();
	persistence = new GamePersistence(db);
	statusChanges = [];
	pendingCounts = [];
	callbacks = {
		onStatusChange: (status) => statusChanges.push(status),
		onPendingCountChange: (count) => pendingCounts.push(count),
		onCorrections: vi.fn(),
	};
});

describe("SyncManager", () => {
	it("enqueues events and updates pending count", async () => {
		const manager = new SyncManager(persistence, callbacks);

		await manager.enqueue({
			type: "session_start",
			event_id: "e1",
			session_id: "s1",
			run_seed: "seed",
			timestamp: new Date().toISOString(),
		});

		expect(pendingCounts[pendingCounts.length - 1]).toBe(1);
		manager.destroy();
	});

	it("sets offline status when navigator is offline", async () => {
		// Simulate offline
		Object.defineProperty(navigator, "onLine", { value: false, writable: true });

		const manager = new SyncManager(persistence, callbacks);

		await manager.enqueue({
			type: "session_start",
			event_id: "e1",
			session_id: "s1",
			run_seed: "seed",
			timestamp: new Date().toISOString(),
		});

		expect(statusChanges).toContain(SyncStatus.OFFLINE_PENDING);

		// Restore
		Object.defineProperty(navigator, "onLine", { value: true, writable: true });
		manager.destroy();
	});

	it("drain returns true when queue is empty", async () => {
		const manager = new SyncManager(persistence, callbacks);
		const result = await manager.drain();
		expect(result).toBe(true);
		expect(statusChanges).toContain(SyncStatus.ONLINE_SYNCED);
		manager.destroy();
	});

	it("drain returns false when offline", async () => {
		Object.defineProperty(navigator, "onLine", { value: false, writable: true });
		const manager = new SyncManager(persistence, callbacks);
		const result = await manager.drain();
		expect(result).toBe(false);
		Object.defineProperty(navigator, "onLine", { value: true, writable: true });
		manager.destroy();
	});

	it("handles fetch failure with backoff", async () => {
		// Mock fetch to fail
		const originalFetch = globalThis.fetch;
		globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network error"));

		const manager = new SyncManager(persistence, callbacks);

		await persistence.addToSyncQueue({
			type: "session_start",
			event_id: "e1",
			session_id: "s1",
			run_seed: "seed",
			timestamp: new Date().toISOString(),
		});

		const result = await manager.drain();
		expect(result).toBe(false);

		globalThis.fetch = originalFetch;
		manager.destroy();
	});

	it("destroy cleans up timeout", () => {
		const manager = new SyncManager(persistence, callbacks);
		// Should not throw
		manager.destroy();
	});
});
