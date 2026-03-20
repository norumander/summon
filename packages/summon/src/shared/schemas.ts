import { z } from "zod";

/** Game event: session start. */
export const sessionStartEventSchema = z.object({
	type: z.literal("session_start"),
	event_id: z.string().uuid(),
	session_id: z.string().uuid(),
	run_seed: z.string().min(1),
	timestamp: z.string().datetime(),
});

/** Game event: card play. */
export const cardPlayEventSchema = z.object({
	type: z.literal("card_play"),
	event_id: z.string().uuid(),
	session_id: z.string().uuid(),
	problem_id: z.string().uuid(),
	submitted_answer: z.number().int().min(0).max(99).nullable(),
	response_time_ms: z.number().int().nonnegative(),
	had_input_activity: z.boolean(),
	was_timeout: z.boolean(),
	timestamp: z.string().datetime(),
});

/** Game event: session end. */
export const sessionEndEventSchema = z.object({
	type: z.literal("session_end"),
	event_id: z.string().uuid(),
	session_id: z.string().uuid(),
	stars_earned: z.number().int().nonnegative(),
	stars_possible: z.number().int().nonnegative(),
	tier_unlocked: z.number().int().min(1).max(6).nullable(),
	perfect_dodge: z.boolean(),
	timestamp: z.string().datetime(),
});

/** Discriminated union of all game events. */
export const gameEventSchema = z.discriminatedUnion("type", [
	sessionStartEventSchema,
	cardPlayEventSchema,
	sessionEndEventSchema,
]);

/** Batch of game events for sync. */
export const syncRequestSchema = z.object({
	events: z.array(gameEventSchema).min(1),
});

/** Profile update request. */
export const profileUpdateSchema = z.object({
	display_name: z.string().min(1).max(50).optional(),
	avatar_index: z.number().int().min(0).max(11).optional(),
	grade_level: z.number().int().min(1).max(3).optional(),
});

/** Google auth request. */
export const googleAuthSchema = z.object({
	id_token: z.string().min(1),
});

/** Standard API error envelope. */
export const apiErrorSchema = z.object({
	success: z.literal(false),
	error: z.object({
		code: z.string(),
		message: z.string(),
	}),
});

/** Standard API success envelope. */
export const apiSuccessSchema = z.object({
	success: z.literal(true),
});

export type GameEvent = z.infer<typeof gameEventSchema>;
export type SessionStartEvent = z.infer<typeof sessionStartEventSchema>;
export type CardPlayEvent = z.infer<typeof cardPlayEventSchema>;
export type SessionEndEvent = z.infer<typeof sessionEndEventSchema>;
export type SyncRequest = z.infer<typeof syncRequestSchema>;
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type GoogleAuthRequest = z.infer<typeof googleAuthSchema>;
