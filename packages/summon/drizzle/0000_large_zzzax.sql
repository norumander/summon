CREATE TYPE "public"."answer_position" AS ENUM('LEFT', 'RIGHT', 'RESULT');--> statement-breakpoint
CREATE TYPE "public"."ec_step" AS ENUM('NONE', 'MODEL_SHOWN', 'TEST_PASSED', 'DELAYED_TEST_PASSED');--> statement-breakpoint
CREATE TYPE "public"."error_type" AS ENUM('FACT', 'COMPONENT', 'STRATEGY', 'WONT_DO', 'STRUGGLE_TIMEOUT');--> statement-breakpoint
CREATE TYPE "public"."operation_type" AS ENUM('ADD_BASIC', 'ADD_ADVANCED', 'MISSING_ADDEND', 'SUB_BASIC', 'SUB_ADVANCED', 'MIXED');--> statement-breakpoint
CREATE TYPE "public"."provider_name" AS ENUM('GOOGLE');--> statement-breakpoint
CREATE TYPE "public"."room_type" AS ENUM('ENCOUNTER', 'MYSTERY');--> statement-breakpoint
CREATE TABLE "answer_log" (
	"answer_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"problem_id" uuid NOT NULL,
	"problem_text" text NOT NULL,
	"operation_type" "operation_type" NOT NULL,
	"tier" integer NOT NULL,
	"operand_a" integer NOT NULL,
	"operand_b" integer NOT NULL,
	"answer_position" "answer_position" NOT NULL,
	"correct_answer" integer NOT NULL,
	"submitted_answer" integer,
	"is_correct" boolean NOT NULL,
	"was_first_attempt" boolean NOT NULL,
	"was_timeout" boolean DEFAULT false NOT NULL,
	"had_input_activity" boolean DEFAULT false NOT NULL,
	"response_time_ms" integer NOT NULL,
	"error_type_inferred" "error_type",
	"room_type" "room_type" NOT NULL,
	"minigame_type" text,
	"ec_step" "ec_step" DEFAULT 'NONE' NOT NULL,
	"ec_step_updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity_providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider_name" "provider_name" NOT NULL,
	"provider_subject_id" text NOT NULL,
	"email" text NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_primary" boolean DEFAULT true NOT NULL,
	CONSTRAINT "uq_provider_subject" UNIQUE("provider_name","provider_subject_id"),
	CONSTRAINT "uq_user_provider" UNIQUE("user_id","provider_name")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"session_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"problems_attempted" integer DEFAULT 0 NOT NULL,
	"problems_correct_first_attempt" integer DEFAULT 0 NOT NULL,
	"problems_correct_after_correction" integer DEFAULT 0 NOT NULL,
	"accuracy_by_tier" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"accuracy_by_room_type" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"stars_earned" integer DEFAULT 0 NOT NULL,
	"stars_possible" integer DEFAULT 0 NOT NULL,
	"tier_unlock_threshold" integer DEFAULT 0 NOT NULL,
	"tier_unlocked_this_session" integer,
	"encounters_completed" integer DEFAULT 0 NOT NULL,
	"mystery_rooms_attempted" integer DEFAULT 0 NOT NULL,
	"mystery_rooms_bonus_stars" integer DEFAULT 0 NOT NULL,
	"perfect_dodge" boolean DEFAULT true NOT NULL,
	"co_player_id" uuid,
	"run_seed" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "srs_entries" (
	"srs_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"operation_type" "operation_type" NOT NULL,
	"tier" integer NOT NULL,
	"interval_days" real DEFAULT 1 NOT NULL,
	"ease_factor" real DEFAULT 2.5 NOT NULL,
	"next_due_at" timestamp with time zone NOT NULL,
	"last_reviewed_at" timestamp with time zone NOT NULL,
	"consecutive_correct" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_progress" (
	"student_id" uuid PRIMARY KEY NOT NULL,
	"tier_mastery" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"current_active_tier" integer DEFAULT 1 NOT NULL,
	"total_problems_attempted" integer DEFAULT 0 NOT NULL,
	"total_sessions" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"google_subject_id" text,
	"display_name" text NOT NULL,
	"email" text NOT NULL,
	"avatar_index" integer DEFAULT 0 NOT NULL,
	"grade_level" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_active_at" timestamp with time zone DEFAULT now() NOT NULL,
	"marketplace_linked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "answer_log" ADD CONSTRAINT "answer_log_student_id_users_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answer_log" ADD CONSTRAINT "answer_log_session_id_sessions_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity_providers" ADD CONSTRAINT "identity_providers_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_student_id_users_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "srs_entries" ADD CONSTRAINT "srs_entries_student_id_users_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_progress" ADD CONSTRAINT "student_progress_student_id_users_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_answer_log_student_id" ON "answer_log" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "idx_answer_log_session_id" ON "answer_log" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "idx_sessions_student_id" ON "sessions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "idx_srs_entries_student_id" ON "srs_entries" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "idx_users_google_subject_id" ON "users" USING btree ("google_subject_id");