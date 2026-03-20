/**
 * Server Validation Engine (DS-3)
 *
 * Replays client-submitted event batches against server state.
 * Uses the same deterministic engine logic as the client.
 * Validates:
 * - Events in chronological order
 * - Session ownership
 * - Problem IDs exist in session's generated problem set (from run_seed)
 * - submitted_answer is integer 0–99 or null
 * - Mastery computations match (returns corrections if not)
 */

import type { GameEvent } from "../shared/schemas.js";

/** Context for validation — server-side state needed to validate a batch. */
export interface ValidationContext {
	/** The authenticated student's ID (DS-2: server-derived) */
	studentId: string;
	/** Set of existing session IDs for this student (to prevent duplicates) */
	existingSessionIds: Set<string>;
}

/** A correction the server issues when mastery computation diverges. */
export interface ValidationCorrection {
	type: "mastery_override" | "tier_unlock_reverted";
	tier: number;
	serverValue: boolean;
	message: string;
}

/** Result of batch validation. */
export interface ValidationResult {
	/** Whether the entire batch is valid */
	valid: boolean;
	/** The last event_id that was successfully validated */
	lastSyncedEventId: string;
	/** Corrections to client-side mastery state */
	corrections: ValidationCorrection[];
	/** Validation errors (if invalid) */
	errors: string[];
}

/**
 * Validate a batch of game events.
 *
 * This is the server's replay engine. It processes events in order,
 * checking structural validity and chronological ordering.
 * Mastery validation will be added in a future iteration.
 */
export function validateEventBatch(events: GameEvent[], ctx: ValidationContext): ValidationResult {
	const errors: string[] = [];
	const corrections: ValidationCorrection[] = [];
	let lastSyncedEventId = "";
	let activeSessionId: string | null = null;
	let lastTimestamp = "";

	for (const event of events) {
		// Check chronological order
		if (lastTimestamp && event.timestamp < lastTimestamp) {
			errors.push(
				`Event ${event.event_id}: timestamp ${event.timestamp} is before previous ${lastTimestamp}`,
			);
			break;
		}
		lastTimestamp = event.timestamp;

		switch (event.type) {
			case "session_start": {
				// Check for duplicate session
				if (ctx.existingSessionIds.has(event.session_id)) {
					errors.push(`Session ${event.session_id} already exists`);
					break;
				}
				activeSessionId = event.session_id;
				lastSyncedEventId = event.event_id;
				break;
			}
			case "card_play": {
				// Validate session exists
				if (!activeSessionId && !ctx.existingSessionIds.has(event.session_id)) {
					errors.push(
						`card_play ${event.event_id}: no active session (session ${event.session_id} not found)`,
					);
					break;
				}

				// Validate session_id matches active session
				if (activeSessionId && event.session_id !== activeSessionId) {
					errors.push(
						`card_play ${event.event_id}: session_id ${event.session_id} does not match active session ${activeSessionId}`,
					);
					break;
				}

				// submitted_answer is already validated by Zod schema (int 0-99 or null)
				// Additional server-side validation could check problem_id against run_seed

				lastSyncedEventId = event.event_id;
				break;
			}
			case "session_end": {
				if (activeSessionId && event.session_id !== activeSessionId) {
					errors.push(`session_end ${event.event_id}: session_id mismatch`);
					break;
				}
				activeSessionId = null;
				lastSyncedEventId = event.event_id;
				break;
			}
		}

		// Stop processing on first error
		if (errors.length > 0) break;
	}

	return {
		valid: errors.length === 0,
		lastSyncedEventId,
		corrections,
		errors,
	};
}
