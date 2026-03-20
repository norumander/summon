import { describe, expect, it } from "vitest";
import {
	cardPlayEventSchema,
	gameEventSchema,
	googleAuthSchema,
	profileUpdateSchema,
	sessionEndEventSchema,
	sessionStartEventSchema,
	syncRequestSchema,
} from "./schemas.js";

describe("sessionStartEventSchema", () => {
	const valid = {
		type: "session_start" as const,
		event_id: "550e8400-e29b-41d4-a716-446655440000",
		session_id: "550e8400-e29b-41d4-a716-446655440001",
		run_seed: "abc123",
		timestamp: "2026-03-20T10:00:00.000Z",
	};

	it("accepts a valid session_start event", () => {
		expect(sessionStartEventSchema.parse(valid)).toEqual(valid);
	});

	it("rejects missing run_seed", () => {
		expect(() => sessionStartEventSchema.parse({ ...valid, run_seed: "" })).toThrow();
	});

	it("rejects invalid UUID for event_id", () => {
		expect(() => sessionStartEventSchema.parse({ ...valid, event_id: "not-a-uuid" })).toThrow();
	});

	it("rejects invalid timestamp", () => {
		expect(() => sessionStartEventSchema.parse({ ...valid, timestamp: "not-a-date" })).toThrow();
	});
});

describe("cardPlayEventSchema", () => {
	const valid = {
		type: "card_play" as const,
		event_id: "550e8400-e29b-41d4-a716-446655440000",
		session_id: "550e8400-e29b-41d4-a716-446655440001",
		problem_id: "550e8400-e29b-41d4-a716-446655440002",
		submitted_answer: 7,
		response_time_ms: 3500,
		had_input_activity: true,
		was_timeout: false,
		timestamp: "2026-03-20T10:01:00.000Z",
	};

	it("accepts a valid card_play event", () => {
		expect(cardPlayEventSchema.parse(valid)).toEqual(valid);
	});

	it("accepts null submitted_answer (timeout)", () => {
		const result = cardPlayEventSchema.parse({ ...valid, submitted_answer: null });
		expect(result.submitted_answer).toBeNull();
	});

	it("rejects submitted_answer > 99", () => {
		expect(() => cardPlayEventSchema.parse({ ...valid, submitted_answer: 100 })).toThrow();
	});

	it("rejects submitted_answer < 0", () => {
		expect(() => cardPlayEventSchema.parse({ ...valid, submitted_answer: -1 })).toThrow();
	});

	it("rejects non-integer submitted_answer", () => {
		expect(() => cardPlayEventSchema.parse({ ...valid, submitted_answer: 7.5 })).toThrow();
	});

	it("rejects negative response_time_ms", () => {
		expect(() => cardPlayEventSchema.parse({ ...valid, response_time_ms: -100 })).toThrow();
	});
});

describe("sessionEndEventSchema", () => {
	const valid = {
		type: "session_end" as const,
		event_id: "550e8400-e29b-41d4-a716-446655440000",
		session_id: "550e8400-e29b-41d4-a716-446655440001",
		stars_earned: 23,
		stars_possible: 35,
		tier_unlocked: null,
		perfect_dodge: false,
		timestamp: "2026-03-20T10:15:00.000Z",
	};

	it("accepts a valid session_end event", () => {
		expect(sessionEndEventSchema.parse(valid)).toEqual(valid);
	});

	it("accepts tier_unlocked as integer 1–6", () => {
		const result = sessionEndEventSchema.parse({ ...valid, tier_unlocked: 3 });
		expect(result.tier_unlocked).toBe(3);
	});

	it("rejects tier_unlocked > 6", () => {
		expect(() => sessionEndEventSchema.parse({ ...valid, tier_unlocked: 7 })).toThrow();
	});

	it("rejects tier_unlocked < 1", () => {
		expect(() => sessionEndEventSchema.parse({ ...valid, tier_unlocked: 0 })).toThrow();
	});

	it("rejects negative stars_earned", () => {
		expect(() => sessionEndEventSchema.parse({ ...valid, stars_earned: -1 })).toThrow();
	});
});

describe("gameEventSchema (discriminated union)", () => {
	it("accepts session_start events", () => {
		const result = gameEventSchema.parse({
			type: "session_start",
			event_id: "550e8400-e29b-41d4-a716-446655440000",
			session_id: "550e8400-e29b-41d4-a716-446655440001",
			run_seed: "seed",
			timestamp: "2026-03-20T10:00:00.000Z",
		});
		expect(result.type).toBe("session_start");
	});

	it("accepts card_play events", () => {
		const result = gameEventSchema.parse({
			type: "card_play",
			event_id: "550e8400-e29b-41d4-a716-446655440000",
			session_id: "550e8400-e29b-41d4-a716-446655440001",
			problem_id: "550e8400-e29b-41d4-a716-446655440002",
			submitted_answer: 5,
			response_time_ms: 2000,
			had_input_activity: true,
			was_timeout: false,
			timestamp: "2026-03-20T10:01:00.000Z",
		});
		expect(result.type).toBe("card_play");
	});

	it("rejects unknown event types", () => {
		expect(() =>
			gameEventSchema.parse({
				type: "unknown_event",
				event_id: "550e8400-e29b-41d4-a716-446655440000",
			}),
		).toThrow();
	});
});

describe("syncRequestSchema", () => {
	it("requires at least one event", () => {
		expect(() => syncRequestSchema.parse({ events: [] })).toThrow();
	});

	it("accepts a batch of mixed events", () => {
		const batch = {
			events: [
				{
					type: "session_start",
					event_id: "550e8400-e29b-41d4-a716-446655440000",
					session_id: "550e8400-e29b-41d4-a716-446655440001",
					run_seed: "seed",
					timestamp: "2026-03-20T10:00:00.000Z",
				},
				{
					type: "card_play",
					event_id: "550e8400-e29b-41d4-a716-446655440002",
					session_id: "550e8400-e29b-41d4-a716-446655440001",
					problem_id: "550e8400-e29b-41d4-a716-446655440003",
					submitted_answer: 5,
					response_time_ms: 2000,
					had_input_activity: true,
					was_timeout: false,
					timestamp: "2026-03-20T10:01:00.000Z",
				},
			],
		};
		const result = syncRequestSchema.parse(batch);
		expect(result.events).toHaveLength(2);
	});
});

describe("profileUpdateSchema", () => {
	it("accepts valid partial update", () => {
		const result = profileUpdateSchema.parse({ display_name: "Alex" });
		expect(result.display_name).toBe("Alex");
	});

	it("rejects empty display_name", () => {
		expect(() => profileUpdateSchema.parse({ display_name: "" })).toThrow();
	});

	it("rejects display_name over 50 characters", () => {
		expect(() => profileUpdateSchema.parse({ display_name: "a".repeat(51) })).toThrow();
	});

	it("rejects grade_level outside 1–3", () => {
		expect(() => profileUpdateSchema.parse({ grade_level: 0 })).toThrow();
		expect(() => profileUpdateSchema.parse({ grade_level: 4 })).toThrow();
	});

	it("accepts grade_level 1–3", () => {
		expect(profileUpdateSchema.parse({ grade_level: 1 }).grade_level).toBe(1);
		expect(profileUpdateSchema.parse({ grade_level: 3 }).grade_level).toBe(3);
	});

	it("rejects negative avatar_index", () => {
		expect(() => profileUpdateSchema.parse({ avatar_index: -1 })).toThrow();
	});
});

describe("googleAuthSchema", () => {
	it("accepts valid id_token", () => {
		const result = googleAuthSchema.parse({ id_token: "eyJhbGciOiJSUzI1NiJ9..." });
		expect(result.id_token).toBeDefined();
	});

	it("rejects empty id_token", () => {
		expect(() => googleAuthSchema.parse({ id_token: "" })).toThrow();
	});
});
