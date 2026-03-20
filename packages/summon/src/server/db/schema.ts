/**
 * Database Schema — Drizzle ORM
 *
 * Five entities: User, IdentityProvider, StudentProgress, Session, AnswerLog, SRSEntry.
 * Matches PRD §Data Model exactly.
 */

import { relations } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	real,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";

// ─── Enums ──────────────────────────────────────────────────────────

export const providerNameEnum = pgEnum("provider_name", ["GOOGLE"]);

export const operationTypeEnum = pgEnum("operation_type", [
	"ADD_BASIC",
	"ADD_ADVANCED",
	"MISSING_ADDEND",
	"SUB_BASIC",
	"SUB_ADVANCED",
	"MIXED",
]);

export const answerPositionEnum = pgEnum("answer_position", ["LEFT", "RIGHT", "RESULT"]);

export const ecStepEnum = pgEnum("ec_step", [
	"NONE",
	"MODEL_SHOWN",
	"TEST_PASSED",
	"DELAYED_TEST_PASSED",
]);

export const errorTypeEnum = pgEnum("error_type", [
	"FACT",
	"COMPONENT",
	"STRATEGY",
	"WONT_DO",
	"STRUGGLE_TIMEOUT",
]);

export const roomTypeEnum = pgEnum("room_type", ["ENCOUNTER", "MYSTERY"]);

// ─── Users ──────────────────────────────────────────────────────────

export const users = pgTable(
	"users",
	{
		userId: uuid("user_id").primaryKey().defaultRandom(),
		googleSubjectId: text("google_subject_id"),
		displayName: text("display_name").notNull(),
		email: text("email").notNull(),
		avatarIndex: integer("avatar_index").notNull().default(0),
		gradeLevel: integer("grade_level").notNull().default(1),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
		lastActiveAt: timestamp("last_active_at", { withTimezone: true }).notNull().defaultNow(),
		marketplaceLinked: boolean("marketplace_linked").notNull().default(false),
	},
	(table) => [index("idx_users_google_subject_id").on(table.googleSubjectId)],
);

// ─── Identity Providers ─────────────────────────────────────────────

export const identityProviders = pgTable(
	"identity_providers",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.userId),
		providerName: providerNameEnum("provider_name").notNull(),
		providerSubjectId: text("provider_subject_id").notNull(),
		email: text("email").notNull(),
		linkedAt: timestamp("linked_at", { withTimezone: true }).notNull().defaultNow(),
		isPrimary: boolean("is_primary").notNull().default(true),
	},
	(table) => [
		unique("uq_provider_subject").on(table.providerName, table.providerSubjectId),
		unique("uq_user_provider").on(table.userId, table.providerName),
	],
);

// ─── Student Progress ───────────────────────────────────────────────

/** JSONB shape for tier_mastery: { [tier]: { accuracy_window, is_mastered, mastered_at, regression_flag } } */
export const studentProgress = pgTable("student_progress", {
	studentId: uuid("student_id")
		.primaryKey()
		.references(() => users.userId),
	tierMastery: jsonb("tier_mastery").notNull().default({}),
	currentActiveTier: integer("current_active_tier").notNull().default(1),
	totalProblemsAttempted: integer("total_problems_attempted").notNull().default(0),
	totalSessions: integer("total_sessions").notNull().default(0),
	updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ─── Sessions ───────────────────────────────────────────────────────

export const sessions = pgTable(
	"sessions",
	{
		sessionId: uuid("session_id").primaryKey().defaultRandom(),
		studentId: uuid("student_id")
			.notNull()
			.references(() => users.userId),
		startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
		endedAt: timestamp("ended_at", { withTimezone: true }),
		problemsAttempted: integer("problems_attempted").notNull().default(0),
		problemsCorrectFirstAttempt: integer("problems_correct_first_attempt").notNull().default(0),
		problemsCorrectAfterCorrection: integer("problems_correct_after_correction")
			.notNull()
			.default(0),
		accuracyByTier: jsonb("accuracy_by_tier").notNull().default({}),
		accuracyByRoomType: jsonb("accuracy_by_room_type").notNull().default({}),
		starsEarned: integer("stars_earned").notNull().default(0),
		starsPossible: integer("stars_possible").notNull().default(0),
		tierUnlockThreshold: integer("tier_unlock_threshold").notNull().default(0),
		tierUnlockedThisSession: integer("tier_unlocked_this_session"),
		encountersCompleted: integer("encounters_completed").notNull().default(0),
		mysteryRoomsAttempted: integer("mystery_rooms_attempted").notNull().default(0),
		mysteryRoomsBonusStars: integer("mystery_rooms_bonus_stars").notNull().default(0),
		perfectDodge: boolean("perfect_dodge").notNull().default(true),
		coPlayerId: uuid("co_player_id"), // V2 placeholder
		runSeed: text("run_seed").notNull(),
	},
	(table) => [index("idx_sessions_student_id").on(table.studentId)],
);

// ─── Answer Log ─────────────────────────────────────────────────────

export const answerLog = pgTable(
	"answer_log",
	{
		answerId: uuid("answer_id").primaryKey().defaultRandom(),
		studentId: uuid("student_id")
			.notNull()
			.references(() => users.userId),
		sessionId: uuid("session_id")
			.notNull()
			.references(() => sessions.sessionId),
		problemId: uuid("problem_id").notNull(),
		problemText: text("problem_text").notNull(),
		operationType: operationTypeEnum("operation_type").notNull(),
		tier: integer("tier").notNull(),
		operandA: integer("operand_a").notNull(),
		operandB: integer("operand_b").notNull(),
		answerPosition: answerPositionEnum("answer_position").notNull(),
		correctAnswer: integer("correct_answer").notNull(),
		submittedAnswer: integer("submitted_answer"),
		isCorrect: boolean("is_correct").notNull(),
		wasFirstAttempt: boolean("was_first_attempt").notNull(),
		wasTimeout: boolean("was_timeout").notNull().default(false),
		hadInputActivity: boolean("had_input_activity").notNull().default(false),
		responseTimeMs: integer("response_time_ms").notNull(),
		errorTypeInferred: errorTypeEnum("error_type_inferred"),
		roomType: roomTypeEnum("room_type").notNull(),
		minigameType: text("minigame_type"), // V2 placeholder
		ecStep: ecStepEnum("ec_step").notNull().default("NONE"),
		ecStepUpdatedAt: timestamp("ec_step_updated_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		index("idx_answer_log_student_id").on(table.studentId),
		index("idx_answer_log_session_id").on(table.sessionId),
	],
);

// ─── SRS Entries ────────────────────────────────────────────────────

export const srsEntries = pgTable(
	"srs_entries",
	{
		srsId: uuid("srs_id").primaryKey().defaultRandom(),
		studentId: uuid("student_id")
			.notNull()
			.references(() => users.userId),
		operationType: operationTypeEnum("operation_type").notNull(),
		tier: integer("tier").notNull(),
		intervalDays: real("interval_days").notNull().default(1),
		easeFactor: real("ease_factor").notNull().default(2.5),
		nextDueAt: timestamp("next_due_at", { withTimezone: true }).notNull(),
		lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }).notNull(),
		consecutiveCorrect: integer("consecutive_correct").notNull().default(0),
	},
	(table) => [index("idx_srs_entries_student_id").on(table.studentId)],
);

// ─── Relations ──────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
	progress: one(studentProgress, {
		fields: [users.userId],
		references: [studentProgress.studentId],
	}),
	identityProviders: many(identityProviders),
	sessions: many(sessions),
	srsEntries: many(srsEntries),
}));

export const identityProvidersRelations = relations(identityProviders, ({ one }) => ({
	user: one(users, {
		fields: [identityProviders.userId],
		references: [users.userId],
	}),
}));

export const studentProgressRelations = relations(studentProgress, ({ one }) => ({
	user: one(users, {
		fields: [studentProgress.studentId],
		references: [users.userId],
	}),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
	student: one(users, {
		fields: [sessions.studentId],
		references: [users.userId],
	}),
	answerLogs: many(answerLog),
}));

export const answerLogRelations = relations(answerLog, ({ one }) => ({
	student: one(users, {
		fields: [answerLog.studentId],
		references: [users.userId],
	}),
	session: one(sessions, {
		fields: [answerLog.sessionId],
		references: [sessions.sessionId],
	}),
}));

export const srsEntriesRelations = relations(srsEntries, ({ one }) => ({
	student: one(users, {
		fields: [srsEntries.studentId],
		references: [users.userId],
	}),
}));
