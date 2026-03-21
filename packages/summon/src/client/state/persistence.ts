/**
 * IndexedDB Persistence Layer
 *
 * Offline-first durable storage for:
 * - Answer log entries
 * - Session records
 * - Student progress / mastery state
 * - SRS queue
 * - Sync queue (append-only, durable across browser restarts)
 *
 * Zero-loss guarantee: every answer event writes to IndexedDB before
 * the next card can be played.
 */

import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type {
	AnswerLogEntry,
	SRSEntry,
	SessionState,
	StudentProgressState,
} from "../../shared/index.js";
import type { GameEvent } from "../../shared/schemas.js";

const DB_NAME = "summon-game";
const DB_VERSION = 1;

/** Sync queue entry — wraps a game event with metadata. */
export interface SyncQueueEntry {
	/** Auto-incrementing ID for ordering */
	id?: number;
	/** The game event to sync */
	event: GameEvent;
	/** When this entry was added to the queue */
	addedAt: string;
}

/** IndexedDB schema definition. */
interface SummonDB extends DBSchema {
	answerLog: {
		key: string;
		value: AnswerLogEntry;
		indexes: { "by-session": string; "by-student": string };
	};
	sessions: {
		key: string;
		value: SessionState;
		indexes: { "by-student": string };
	};
	progress: {
		key: string;
		value: StudentProgressState;
	};
	srsQueue: {
		key: string;
		value: SRSEntry;
		indexes: { "by-student": string };
	};
	syncQueue: {
		key: number;
		value: SyncQueueEntry;
		indexes: { "by-added": string };
	};
}

/** Open (or create) the IndexedDB database. */
export async function openGameDB(): Promise<IDBPDatabase<SummonDB>> {
	return openDB<SummonDB>(DB_NAME, DB_VERSION, {
		upgrade(db) {
			// Answer log
			const answerStore = db.createObjectStore("answerLog", { keyPath: "answerId" });
			answerStore.createIndex("by-session", "sessionId");
			answerStore.createIndex("by-student", "studentId");

			// Sessions
			const sessionStore = db.createObjectStore("sessions", { keyPath: "sessionId" });
			sessionStore.createIndex("by-student", "studentId");

			// Progress (keyed by studentId)
			db.createObjectStore("progress", { keyPath: "studentId" });

			// SRS queue
			const srsStore = db.createObjectStore("srsQueue", { keyPath: "srsId" });
			srsStore.createIndex("by-student", "studentId");

			// Sync queue (auto-increment for ordering)
			const syncStore = db.createObjectStore("syncQueue", {
				keyPath: "id",
				autoIncrement: true,
			});
			syncStore.createIndex("by-added", "addedAt");
		},
	});
}

/** Persistence operations — all are atomic per-entry writes. */
export class GamePersistence {
	constructor(private db: IDBPDatabase<SummonDB>) {}

	// ─── Answer Log ───────────────────────────────────────────

	async saveAnswer(entry: AnswerLogEntry): Promise<void> {
		await this.db.put("answerLog", entry);
	}

	async getAnswersBySession(sessionId: string): Promise<AnswerLogEntry[]> {
		return this.db.getAllFromIndex("answerLog", "by-session", sessionId);
	}

	async getRecentAnswers(studentId: string, limit: number): Promise<AnswerLogEntry[]> {
		const all = await this.db.getAllFromIndex("answerLog", "by-student", studentId);
		// Sort by createdAt descending, take limit
		return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
	}

	// ─── Sessions ─────────────────────────────────────────────

	async saveSession(session: SessionState): Promise<void> {
		await this.db.put("sessions", session);
	}

	async getSession(sessionId: string): Promise<SessionState | undefined> {
		return this.db.get("sessions", sessionId);
	}

	// ─── Progress ─────────────────────────────────────────────

	async saveProgress(progress: StudentProgressState): Promise<void> {
		await this.db.put("progress", progress);
	}

	async getProgress(studentId: string): Promise<StudentProgressState | undefined> {
		return this.db.get("progress", studentId);
	}

	// ─── SRS Queue ────────────────────────────────────────────

	async saveSRSEntry(entry: SRSEntry): Promise<void> {
		await this.db.put("srsQueue", entry);
	}

	async getSRSQueue(studentId: string): Promise<SRSEntry[]> {
		return this.db.getAllFromIndex("srsQueue", "by-student", studentId);
	}

	async clearSRSQueue(studentId: string): Promise<void> {
		const entries = await this.getSRSQueue(studentId);
		const tx = this.db.transaction("srsQueue", "readwrite");
		for (const entry of entries) {
			await tx.store.delete(entry.srsId);
		}
		await tx.done;
	}

	// ─── Sync Queue ───────────────────────────────────────────

	async addToSyncQueue(event: GameEvent): Promise<void> {
		await this.db.add("syncQueue", {
			event,
			addedAt: new Date().toISOString(),
		});
	}

	async getSyncQueue(): Promise<SyncQueueEntry[]> {
		return this.db.getAll("syncQueue");
	}

	async getSyncQueueCount(): Promise<number> {
		return this.db.count("syncQueue");
	}

	async removeSyncedEvents(upToId: number): Promise<void> {
		const tx = this.db.transaction("syncQueue", "readwrite");
		const store = tx.store;
		let cursor = await store.openCursor();
		while (cursor) {
			if (cursor.key <= upToId) {
				await cursor.delete();
			}
			cursor = await cursor.continue();
		}
		await tx.done;
	}

	async clearSyncQueue(): Promise<void> {
		await this.db.clear("syncQueue");
	}

	// ─── Hydration ────────────────────────────────────────────

	/**
	 * Replace all local state with server payload (login reconciliation).
	 * Server state wins at this reconciliation point.
	 */
	async hydrateFromServer(
		studentId: string,
		progress: StudentProgressState,
		answerLog: AnswerLogEntry[],
		srsQueue: SRSEntry[],
	): Promise<void> {
		// Clear existing data for this student
		const progressTx = this.db.transaction("progress", "readwrite");
		await progressTx.store.put(progress);
		await progressTx.done;

		// Replace answer log (clear student's entries, then add server ones)
		const answerTx = this.db.transaction("answerLog", "readwrite");
		const existingAnswers = await answerTx.store.index("by-student").getAll(studentId);
		for (const existing of existingAnswers) {
			await answerTx.store.delete(existing.answerId);
		}
		for (const entry of answerLog) {
			await answerTx.store.put(entry);
		}
		await answerTx.done;

		// Replace SRS queue
		await this.clearSRSQueue(studentId);
		const srsTx = this.db.transaction("srsQueue", "readwrite");
		for (const entry of srsQueue) {
			await srsTx.store.put(entry);
		}
		await srsTx.done;
	}
}
