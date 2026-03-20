/**
 * Spaced Repetition Scheduler (SRS)
 *
 * Manages review scheduling for mastered skills.
 * Uses a modified SM-2 algorithm with configurable parameters.
 *
 * Key behaviors:
 * - Session-start catch-up: max 8 overdue items promoted
 * - Items overdue >14 days reset to defaults
 * - Maintenance rate: approximately 1 in 8 problems
 */

import {
	type OperationType,
	type SRSEntry,
	SRS_DEFAULT_EASE_FACTOR,
	SRS_DEFAULT_INTERVAL,
	SRS_MAX_CATCHUP,
	SRS_RESET_AFTER_DAYS,
	type Tier,
} from "../shared/index.js";

const MS_PER_DAY = 86400000;

/** Create a new SRS entry when a tier is mastered. */
export function createSRSEntry(
	studentId: string,
	operationType: OperationType,
	tier: Tier,
): SRSEntry {
	const now = new Date();
	return {
		srsId: crypto.randomUUID(),
		studentId,
		operationType,
		tier,
		intervalDays: SRS_DEFAULT_INTERVAL,
		easeFactor: SRS_DEFAULT_EASE_FACTOR,
		nextDueAt: new Date(now.getTime() + SRS_DEFAULT_INTERVAL * MS_PER_DAY).toISOString(),
		lastReviewedAt: now.toISOString(),
		consecutiveCorrect: 0,
	};
}

/**
 * Update an SRS entry after a review (correct or incorrect).
 *
 * Correct: interval grows by easeFactor, ease factor increases slightly.
 * Incorrect: interval resets to 1 day, ease factor decreases (min 1.3).
 */
export function updateSRSAfterReview(entry: SRSEntry, isCorrect: boolean): SRSEntry {
	const now = new Date();

	if (isCorrect) {
		const newInterval = entry.intervalDays * entry.easeFactor;
		const newEaseFactor = entry.easeFactor + 0.1;

		return {
			...entry,
			intervalDays: newInterval,
			easeFactor: newEaseFactor,
			consecutiveCorrect: entry.consecutiveCorrect + 1,
			lastReviewedAt: now.toISOString(),
			nextDueAt: new Date(now.getTime() + newInterval * MS_PER_DAY).toISOString(),
		};
	}

	// Incorrect: reset interval, decrease ease factor
	const newEaseFactor = Math.max(1.3, entry.easeFactor - 0.2);

	return {
		...entry,
		intervalDays: SRS_DEFAULT_INTERVAL,
		easeFactor: newEaseFactor,
		consecutiveCorrect: 0,
		lastReviewedAt: now.toISOString(),
		nextDueAt: new Date(now.getTime() + SRS_DEFAULT_INTERVAL * MS_PER_DAY).toISOString(),
	};
}

/** Result of the catch-up operation. */
export interface CatchUpResult {
	/** Items promoted into the active review queue (max SRS_MAX_CATCHUP). */
	promoted: SRSEntry[];
	/** Remaining overdue items deferred to tomorrow. */
	deferred: SRSEntry[];
}

/**
 * Process overdue SRS items at session start.
 *
 * - Promotes at most SRS_MAX_CATCHUP (8) overdue items.
 * - Items overdue >14 days are reset to interval=1, easeFactor=2.5.
 * - Remaining overdue items are deferred to tomorrow (nextDueAt = now + 1 day).
 */
export function catchUpOverdueItems(overdueItems: SRSEntry[], now: Date): CatchUpResult {
	if (overdueItems.length === 0) return { promoted: [], deferred: [] };

	// Sort by how overdue they are (most overdue first)
	const sorted = [...overdueItems].sort((a, b) => {
		return new Date(a.nextDueAt).getTime() - new Date(b.nextDueAt).getTime();
	});

	const promoted: SRSEntry[] = [];
	const deferred: SRSEntry[] = [];

	for (let i = 0; i < sorted.length; i++) {
		const item = sorted[i];
		const overdueDays = (now.getTime() - new Date(item.nextDueAt).getTime()) / MS_PER_DAY;

		if (i < SRS_MAX_CATCHUP) {
			// Promote — but reset if very overdue
			if (overdueDays > SRS_RESET_AFTER_DAYS) {
				promoted.push({
					...item,
					intervalDays: SRS_DEFAULT_INTERVAL,
					easeFactor: SRS_DEFAULT_EASE_FACTOR,
				});
			} else {
				promoted.push(item);
			}
		} else {
			// Defer to tomorrow
			deferred.push({
				...item,
				nextDueAt: new Date(now.getTime() + MS_PER_DAY).toISOString(),
			});
		}
	}

	return { promoted, deferred };
}
