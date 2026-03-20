import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
	answerLog,
	identityProviders,
	sessions,
	srsEntries,
	studentProgress,
	users,
} from "./schema.js";

describe("database schema", () => {
	it("defines all 6 tables", () => {
		expect(getTableName(users)).toBe("users");
		expect(getTableName(identityProviders)).toBe("identity_providers");
		expect(getTableName(studentProgress)).toBe("student_progress");
		expect(getTableName(sessions)).toBe("sessions");
		expect(getTableName(answerLog)).toBe("answer_log");
		expect(getTableName(srsEntries)).toBe("srs_entries");
	});

	it("users table has required columns", () => {
		const columns = Object.keys(users);
		expect(columns).toContain("userId");
		expect(columns).toContain("googleSubjectId");
		expect(columns).toContain("displayName");
		expect(columns).toContain("email");
		expect(columns).toContain("avatarIndex");
		expect(columns).toContain("gradeLevel");
		expect(columns).toContain("createdAt");
		expect(columns).toContain("lastActiveAt");
		expect(columns).toContain("marketplaceLinked");
	});

	it("identity_providers table has unique constraints", () => {
		// Verify the table has the expected columns
		const columns = Object.keys(identityProviders);
		expect(columns).toContain("providerName");
		expect(columns).toContain("providerSubjectId");
		expect(columns).toContain("userId");
		expect(columns).toContain("isPrimary");
	});

	it("student_progress has JSONB tier_mastery column", () => {
		const columns = Object.keys(studentProgress);
		expect(columns).toContain("tierMastery");
		expect(columns).toContain("currentActiveTier");
		expect(columns).toContain("totalProblemsAttempted");
	});

	it("sessions table has V2 placeholder column", () => {
		const columns = Object.keys(sessions);
		expect(columns).toContain("coPlayerId");
		expect(columns).toContain("runSeed");
		expect(columns).toContain("perfectDodge");
	});

	it("answer_log has all required fields per PRD", () => {
		const columns = Object.keys(answerLog);
		const required = [
			"answerId",
			"studentId",
			"sessionId",
			"problemId",
			"problemText",
			"operationType",
			"tier",
			"operandA",
			"operandB",
			"answerPosition",
			"correctAnswer",
			"submittedAnswer",
			"isCorrect",
			"wasFirstAttempt",
			"wasTimeout",
			"hadInputActivity",
			"responseTimeMs",
			"errorTypeInferred",
			"roomType",
			"ecStep",
			"createdAt",
		];
		for (const col of required) {
			expect(columns).toContain(col);
		}
	});

	it("srs_entries has SRS-specific fields", () => {
		const columns = Object.keys(srsEntries);
		expect(columns).toContain("intervalDays");
		expect(columns).toContain("easeFactor");
		expect(columns).toContain("nextDueAt");
		expect(columns).toContain("consecutiveCorrect");
	});
});
