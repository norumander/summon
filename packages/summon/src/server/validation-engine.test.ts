import { describe, expect, it } from "vitest";
import type { CardPlayEvent, SessionStartEvent } from "../shared/schemas.js";
import { type ValidationContext, validateEventBatch } from "./validation-engine.js";

function makeSessionStart(overrides: Partial<SessionStartEvent> = {}): SessionStartEvent {
	return {
		type: "session_start",
		event_id: "evt-1",
		session_id: "sess-1",
		run_seed: "test-seed",
		timestamp: "2026-03-20T10:00:00.000Z",
		...overrides,
	};
}

function makeCardPlay(overrides: Partial<CardPlayEvent> = {}): CardPlayEvent {
	return {
		type: "card_play",
		event_id: "evt-2",
		session_id: "sess-1",
		problem_id: "prob-1",
		submitted_answer: 8,
		response_time_ms: 3000,
		had_input_activity: true,
		was_timeout: false,
		timestamp: "2026-03-20T10:01:00.000Z",
		...overrides,
	};
}

function makeContext(overrides: Partial<ValidationContext> = {}): ValidationContext {
	return {
		studentId: "student-1",
		existingSessionIds: new Set(),
		...overrides,
	};
}

describe("validateEventBatch", () => {
	it("accepts a valid session_start event", () => {
		const ctx = makeContext();
		const result = validateEventBatch([makeSessionStart()], ctx);

		expect(result.valid).toBe(true);
		expect(result.lastSyncedEventId).toBe("evt-1");
		expect(result.corrections).toHaveLength(0);
	});

	it("accepts a valid batch with session_start + card_play", () => {
		const ctx = makeContext();
		const events = [makeSessionStart(), makeCardPlay()];
		const result = validateEventBatch(events, ctx);

		expect(result.valid).toBe(true);
		expect(result.lastSyncedEventId).toBe("evt-2");
	});

	it("rejects card_play without a preceding session_start", () => {
		const ctx = makeContext();
		const result = validateEventBatch([makeCardPlay()], ctx);

		expect(result.valid).toBe(false);
		expect(result.errors.length).toBeGreaterThan(0);
	});

	it("rejects card_play referencing a different session_id than started", () => {
		const ctx = makeContext();
		const events = [
			makeSessionStart({ session_id: "sess-1" }),
			makeCardPlay({ session_id: "sess-999" }),
		];
		const result = validateEventBatch(events, ctx);

		expect(result.valid).toBe(false);
	});

	it("rejects events not in chronological order", () => {
		const ctx = makeContext();
		const events = [
			makeSessionStart({ timestamp: "2026-03-20T10:05:00.000Z" }),
			makeCardPlay({ timestamp: "2026-03-20T10:00:00.000Z" }),
		];
		const result = validateEventBatch(events, ctx);

		expect(result.valid).toBe(false);
	});

	it("validates submitted_answer is integer 0–99 or null", () => {
		const ctx = makeContext();
		const events = [
			makeSessionStart(),
			makeCardPlay({ submitted_answer: null, was_timeout: true }),
		];
		const result = validateEventBatch(events, ctx);

		expect(result.valid).toBe(true);
	});

	it("rejects duplicate session_id if it already exists", () => {
		const ctx = makeContext({ existingSessionIds: new Set(["sess-1"]) });
		const result = validateEventBatch([makeSessionStart({ session_id: "sess-1" })], ctx);

		expect(result.valid).toBe(false);
	});

	it("tracks last_synced_event_id through the batch", () => {
		const ctx = makeContext();
		const events = [
			makeSessionStart({ event_id: "a" }),
			makeCardPlay({ event_id: "b" }),
			makeCardPlay({ event_id: "c", timestamp: "2026-03-20T10:02:00.000Z", problem_id: "prob-2" }),
		];
		const result = validateEventBatch(events, ctx);

		expect(result.lastSyncedEventId).toBe("c");
	});
});
