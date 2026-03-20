import { describe, expect, it } from "vitest";
import {
	OperationType,
	type SRSEntry,
	SRS_DEFAULT_EASE_FACTOR,
	SRS_DEFAULT_INTERVAL,
	SRS_MAX_CATCHUP,
	SRS_RESET_AFTER_DAYS,
	Tier,
} from "../shared/index.js";
import { catchUpOverdueItems, createSRSEntry, updateSRSAfterReview } from "./srs.js";

function makeSRSEntry(overrides: Partial<SRSEntry> = {}): SRSEntry {
	return {
		srsId: "srs-1",
		studentId: "student-1",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		intervalDays: SRS_DEFAULT_INTERVAL,
		easeFactor: SRS_DEFAULT_EASE_FACTOR,
		nextDueAt: new Date().toISOString(),
		lastReviewedAt: new Date().toISOString(),
		consecutiveCorrect: 0,
		...overrides,
	};
}

describe("createSRSEntry", () => {
	it("creates a new SRS entry with defaults", () => {
		const entry = createSRSEntry("student-1", OperationType.ADD_BASIC, Tier.ADDITION_BASIC);
		expect(entry.intervalDays).toBe(SRS_DEFAULT_INTERVAL);
		expect(entry.easeFactor).toBe(SRS_DEFAULT_EASE_FACTOR);
		expect(entry.consecutiveCorrect).toBe(0);
		expect(entry.srsId).toBeDefined();
	});
});

describe("updateSRSAfterReview", () => {
	it("increases interval and consecutive correct on correct answer", () => {
		const entry = makeSRSEntry({ intervalDays: 1, easeFactor: 2.5, consecutiveCorrect: 0 });
		const updated = updateSRSAfterReview(entry, true);

		expect(updated.intervalDays).toBeGreaterThan(1);
		expect(updated.consecutiveCorrect).toBe(1);
		expect(updated.easeFactor).toBeGreaterThanOrEqual(2.5);
	});

	it("resets interval and consecutive correct on incorrect answer", () => {
		const entry = makeSRSEntry({ intervalDays: 7, easeFactor: 2.5, consecutiveCorrect: 5 });
		const updated = updateSRSAfterReview(entry, false);

		expect(updated.intervalDays).toBe(SRS_DEFAULT_INTERVAL);
		expect(updated.consecutiveCorrect).toBe(0);
		expect(updated.easeFactor).toBeLessThan(2.5);
	});

	it("does not decrease ease factor below 1.3", () => {
		const entry = makeSRSEntry({ intervalDays: 1, easeFactor: 1.3, consecutiveCorrect: 0 });
		const updated = updateSRSAfterReview(entry, false);

		expect(updated.easeFactor).toBeGreaterThanOrEqual(1.3);
	});

	it("updates lastReviewedAt and nextDueAt", () => {
		const entry = makeSRSEntry();
		const updated = updateSRSAfterReview(entry, true);

		expect(new Date(updated.lastReviewedAt).getTime()).toBeGreaterThan(0);
		expect(new Date(updated.nextDueAt).getTime()).toBeGreaterThan(
			new Date(updated.lastReviewedAt).getTime(),
		);
	});

	it("applies interval growth with ease factor", () => {
		const entry = makeSRSEntry({ intervalDays: 3, easeFactor: 2.5, consecutiveCorrect: 2 });
		const updated = updateSRSAfterReview(entry, true);

		// interval = previous * easeFactor = 3 * 2.5 = 7.5
		expect(updated.intervalDays).toBeCloseTo(7.5, 1);
	});
});

describe("catchUpOverdueItems", () => {
	it("promotes at most SRS_MAX_CATCHUP overdue items", () => {
		const now = new Date();
		const overdue = Array.from({ length: 12 }, (_, i) =>
			makeSRSEntry({
				srsId: `srs-${i}`,
				nextDueAt: new Date(now.getTime() - 86400000 * (i + 1)).toISOString(),
			}),
		);

		const { promoted, deferred } = catchUpOverdueItems(overdue, now);
		expect(promoted).toHaveLength(SRS_MAX_CATCHUP);
		expect(deferred).toHaveLength(12 - SRS_MAX_CATCHUP);
	});

	it("resets items overdue by more than 14 days", () => {
		const now = new Date();
		const longOverdue = makeSRSEntry({
			srsId: "old",
			intervalDays: 30,
			easeFactor: 3.0,
			nextDueAt: new Date(now.getTime() - 86400000 * (SRS_RESET_AFTER_DAYS + 1)).toISOString(),
		});

		const { promoted } = catchUpOverdueItems([longOverdue], now);
		expect(promoted[0].intervalDays).toBe(SRS_DEFAULT_INTERVAL);
		expect(promoted[0].easeFactor).toBe(SRS_DEFAULT_EASE_FACTOR);
	});

	it("does not reset items overdue by less than 14 days", () => {
		const now = new Date();
		const recent = makeSRSEntry({
			srsId: "recent",
			intervalDays: 5,
			easeFactor: 2.8,
			nextDueAt: new Date(now.getTime() - 86400000 * 10).toISOString(),
		});

		const { promoted } = catchUpOverdueItems([recent], now);
		expect(promoted[0].intervalDays).toBe(5);
		expect(promoted[0].easeFactor).toBe(2.8);
	});

	it("defers remaining overdue items to tomorrow", () => {
		const now = new Date();
		const overdue = Array.from({ length: 12 }, (_, i) =>
			makeSRSEntry({
				srsId: `srs-${i}`,
				nextDueAt: new Date(now.getTime() - 86400000 * 2).toISOString(),
			}),
		);

		const { deferred } = catchUpOverdueItems(overdue, now);
		for (const item of deferred) {
			const deferredDate = new Date(item.nextDueAt);
			const tomorrow = new Date(now.getTime() + 86400000);
			// Should be approximately tomorrow
			expect(deferredDate.getTime()).toBeGreaterThanOrEqual(tomorrow.getTime() - 60000);
		}
	});

	it("returns empty arrays when no items are overdue", () => {
		const { promoted, deferred } = catchUpOverdueItems([], new Date());
		expect(promoted).toHaveLength(0);
		expect(deferred).toHaveLength(0);
	});
});
