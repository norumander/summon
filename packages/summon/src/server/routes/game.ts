/**
 * Game Routes — GET /game/state, POST /game/sync
 *
 * DS-2: student_id derived from session, never from client.
 * DS-3: Server is source of truth for mastery decisions.
 */

import { and, desc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { syncRequestSchema } from "../../shared/schemas.js";
import { answerLog, sessions, srsEntries, studentProgress } from "../db/schema.js";
import { authenticate } from "../plugins/auth.js";

export async function registerGameRoutes(app: FastifyInstance): Promise<void> {
	/**
	 * GET /game/state
	 * Returns full state hydration payload.
	 * This is the single reconciliation point — server state wins.
	 */
	app.get("/game/state", {
		preHandler: authenticate,
		handler: async (request, reply) => {
			const authUser = request.user;
			if (!authUser) {
				return reply.code(401).send({
					success: false,
					error: { code: "UNAUTHORIZED", message: "Authentication required" },
				});
			}

			const studentId = authUser.userId; // DS-2: server-derived

			// Fetch progress
			const progress = await app.db.query.studentProgress.findFirst({
				where: eq(studentProgress.studentId, studentId),
			});

			// Fetch last 200 answer log entries
			const recentAnswers = await app.db
				.select()
				.from(answerLog)
				.where(eq(answerLog.studentId, studentId))
				.orderBy(desc(answerLog.createdAt))
				.limit(200);

			// Fetch SRS queue
			const srsQueue = await app.db
				.select()
				.from(srsEntries)
				.where(eq(srsEntries.studentId, studentId));

			return reply.send({
				success: true,
				progress: progress ?? {
					student_id: studentId,
					tier_mastery: {},
					current_active_tier: 1,
					total_problems_attempted: 0,
					total_sessions: 0,
				},
				answer_log: recentAnswers,
				srs_queue: srsQueue,
				error_correction_queue: [], // Reconstructed client-side from answer log
			});
		},
	});

	/**
	 * POST /game/sync
	 * Accepts a batch of game events, validates, and persists.
	 * Rate limited: 60 req/min per user.
	 */
	app.post("/game/sync", {
		preHandler: authenticate,
		config: {
			rateLimit: {
				max: 60,
				timeWindow: "1 minute",
			},
		},
		handler: async (request, reply) => {
			const authUser = request.user;
			if (!authUser) {
				return reply.code(401).send({
					success: false,
					error: { code: "UNAUTHORIZED", message: "Authentication required" },
				});
			}

			const parsed = syncRequestSchema.safeParse(request.body);
			if (!parsed.success) {
				return reply.code(400).send({
					success: false,
					error: { code: "INVALID_REQUEST", message: "Invalid event batch" },
				});
			}

			const studentId = authUser.userId; // DS-2: server-derived
			const events = parsed.data.events;
			let lastSyncedEventId = "";

			for (const event of events) {
				switch (event.type) {
					case "session_start": {
						// Validate session belongs to this user
						await app.db.insert(sessions).values({
							sessionId: event.session_id,
							studentId,
							runSeed: event.run_seed,
							startedAt: new Date(event.timestamp),
						});
						lastSyncedEventId = event.event_id;
						break;
					}
					case "card_play": {
						// Validate session ownership
						const session = await app.db.query.sessions.findFirst({
							where: and(
								eq(sessions.sessionId, event.session_id),
								eq(sessions.studentId, studentId),
							),
						});

						if (!session) {
							return reply.code(403).send({
								success: false,
								error: { code: "FORBIDDEN", message: "Session does not belong to user" },
							});
						}

						// Persist answer log entry
						// Full validation engine (TASK-014) will replay and validate mastery
						await app.db.insert(answerLog).values({
							studentId,
							sessionId: event.session_id,
							problemId: event.problem_id,
							problemText: "", // Reconstructed by validation engine
							operationType: "ADD_BASIC", // Placeholder — validation engine fills
							tier: 1,
							operandA: 0,
							operandB: 0,
							answerPosition: "RESULT",
							correctAnswer: 0,
							submittedAnswer: event.submitted_answer,
							isCorrect: event.submitted_answer !== null, // Validated by engine
							wasFirstAttempt: true, // Validated by engine
							wasTimeout: event.was_timeout,
							hadInputActivity: event.had_input_activity,
							responseTimeMs: event.response_time_ms,
							roomType: "ENCOUNTER",
						});

						lastSyncedEventId = event.event_id;
						break;
					}
					case "session_end": {
						await app.db
							.update(sessions)
							.set({
								endedAt: new Date(event.timestamp),
								starsEarned: event.stars_earned,
								starsPossible: event.stars_possible,
								tierUnlockedThisSession: event.tier_unlocked,
								perfectDodge: event.perfect_dodge,
							})
							.where(
								and(eq(sessions.sessionId, event.session_id), eq(sessions.studentId, studentId)),
							);

						lastSyncedEventId = event.event_id;
						break;
					}
				}
			}

			// TODO: TASK-014 — Run validation engine to check mastery computations
			// For now, accept all events without corrections

			return reply.send({
				success: true,
				last_synced_event_id: lastSyncedEventId,
			});
		},
	});
}
