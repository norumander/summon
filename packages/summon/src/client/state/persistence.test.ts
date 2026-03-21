import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
	type AnswerLogEntry,
	AnswerPosition,
	ECStep,
	OperationType,
	RoomType,
	type StudentProgressState,
	Tier,
} from "../../shared/index.js";
import { GamePersistence, openGameDB } from "./persistence.js";

let persistence: GamePersistence;

function makeAnswer(overrides: Partial<AnswerLogEntry> = {}): AnswerLogEntry {
	return {
		answerId: crypto.randomUUID(),
		studentId: "student-1",
		sessionId: "session-1",
		problemId: "prob-1",
		problemText: "3 + 5 = ?",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		operandA: 3,
		operandB: 5,
		answerPosition: AnswerPosition.RESULT,
		correctAnswer: 8,
		submittedAnswer: 8,
		isCorrect: true,
		wasFirstAttempt: true,
		wasTimeout: false,
		hadInputActivity: true,
		responseTimeMs: 3000,
		errorTypeInferred: null,
		roomType: RoomType.ENCOUNTER,
		ecStep: ECStep.NONE,
		ecStepUpdatedAt: new Date().toISOString(),
		createdAt: new Date().toISOString(),
		...overrides,
	};
}

beforeEach(async () => {
	// Reset fake-indexeddb between tests
	indexedDB = new IDBFactory();
	const db = await openGameDB();
	persistence = new GamePersistence(db);
});

describe("GamePersistence — Answer Log", () => {
	it("saves and retrieves an answer", async () => {
		const answer = makeAnswer();
		await persistence.saveAnswer(answer);

		const results = await persistence.getAnswersBySession("session-1");
		expect(results).toHaveLength(1);
		expect(results[0].answerId).toBe(answer.answerId);
	});

	it("retrieves recent answers by student", async () => {
		for (let i = 0; i < 5; i++) {
			await persistence.saveAnswer(
				makeAnswer({
					answerId: `a-${i}`,
					createdAt: new Date(Date.now() - i * 1000).toISOString(),
				}),
			);
		}

		const recent = await persistence.getRecentAnswers("student-1", 3);
		expect(recent).toHaveLength(3);
	});
});

describe("GamePersistence — Progress", () => {
	it("saves and retrieves progress", async () => {
		const progress: StudentProgressState = {
			studentId: "student-1",
			tierMastery: {},
			currentActiveTier: Tier.ADDITION_BASIC,
			totalProblemsAttempted: 50,
			totalSessions: 3,
			updatedAt: new Date().toISOString(),
		};

		await persistence.saveProgress(progress);
		const result = await persistence.getProgress("student-1");

		expect(result).toBeDefined();
		expect(result?.totalProblemsAttempted).toBe(50);
	});
});

describe("GamePersistence — Sync Queue", () => {
	it("adds events to the sync queue", async () => {
		await persistence.addToSyncQueue({
			type: "session_start",
			event_id: "e1",
			session_id: "s1",
			run_seed: "seed",
			timestamp: new Date().toISOString(),
		});

		const count = await persistence.getSyncQueueCount();
		expect(count).toBe(1);
	});

	it("maintains ordering of sync queue entries", async () => {
		for (let i = 0; i < 3; i++) {
			await persistence.addToSyncQueue({
				type: "card_play",
				event_id: `e-${i}`,
				session_id: "s1",
				problem_id: `p-${i}`,
				submitted_answer: i,
				response_time_ms: 1000,
				had_input_activity: true,
				was_timeout: false,
				timestamp: new Date(Date.now() + i * 1000).toISOString(),
			});
		}

		const entries = await persistence.getSyncQueue();
		expect(entries).toHaveLength(3);
		// IDs should be auto-incrementing
		expect(entries[0].id).toBeLessThan(entries[1].id!);
	});

	it("removes synced events up to a given ID", async () => {
		for (let i = 0; i < 5; i++) {
			await persistence.addToSyncQueue({
				type: "card_play",
				event_id: `e-${i}`,
				session_id: "s1",
				problem_id: `p-${i}`,
				submitted_answer: i,
				response_time_ms: 1000,
				had_input_activity: true,
				was_timeout: false,
				timestamp: new Date(Date.now() + i * 1000).toISOString(),
			});
		}

		const all = await persistence.getSyncQueue();
		// Remove first 3
		await persistence.removeSyncedEvents(all[2].id!);

		const remaining = await persistence.getSyncQueue();
		expect(remaining).toHaveLength(2);
	});

	it("clears the entire sync queue", async () => {
		await persistence.addToSyncQueue({
			type: "session_start",
			event_id: "e1",
			session_id: "s1",
			run_seed: "seed",
			timestamp: new Date().toISOString(),
		});

		await persistence.clearSyncQueue();
		const count = await persistence.getSyncQueueCount();
		expect(count).toBe(0);
	});
});

describe("GamePersistence — Hydration", () => {
	it("replaces local state with server payload", async () => {
		// Save some local data first
		await persistence.saveProgress({
			studentId: "student-1",
			tierMastery: {},
			currentActiveTier: Tier.ADDITION_BASIC,
			totalProblemsAttempted: 10,
			totalSessions: 1,
			updatedAt: new Date().toISOString(),
		});

		await persistence.saveAnswer(makeAnswer());

		// Hydrate with server data
		const serverProgress: StudentProgressState = {
			studentId: "student-1",
			tierMastery: {},
			currentActiveTier: Tier.ADDITION_ADVANCED,
			totalProblemsAttempted: 100,
			totalSessions: 10,
			updatedAt: new Date().toISOString(),
		};

		const serverAnswers = [
			makeAnswer({ answerId: "server-a1" }),
			makeAnswer({ answerId: "server-a2" }),
		];

		await persistence.hydrateFromServer("student-1", serverProgress, serverAnswers, []);

		// Verify server state replaced local
		const progress = await persistence.getProgress("student-1");
		expect(progress?.totalProblemsAttempted).toBe(100);
		expect(progress?.currentActiveTier).toBe(Tier.ADDITION_ADVANCED);

		const answers = await persistence.getAnswersBySession("session-1");
		// Should have server answers, not local ones
		const answerIds = answers.map((a) => a.answerId);
		expect(answerIds).toContain("server-a1");
		expect(answerIds).toContain("server-a2");
	});
});
