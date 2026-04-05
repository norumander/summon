/**
 * Auth Routes — POST /auth/google, POST /auth/logout, GET /auth/session
 *
 * DS-1: Session token in HttpOnly cookie only.
 * DS-2: student_id derived server-side from session.
 */

import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { googleAuthSchema } from "../../shared/schemas.js";
import { identityProviders, users } from "../db/schema.js";
import { type AuthUser, authenticate, clearAuthCookies, setAuthCookies } from "../plugins/auth.js";

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
	/**
	 * POST /auth/google
	 * Accepts { id_token }. Verifies Google ID token, creates session.
	 */
	app.post("/auth/google", async (request, reply) => {
		const parsed = googleAuthSchema.safeParse(request.body);
		if (!parsed.success) {
			return reply.code(400).send({
				success: false,
				error: { code: "INVALID_REQUEST", message: "Invalid request body" },
			});
		}

		let providerInfo: Awaited<ReturnType<typeof app.authStrategy.verifyToken>>;
		try {
			providerInfo = await app.authStrategy.verifyToken(parsed.data.id_token);
		} catch {
			return reply.code(401).send({
				success: false,
				error: { code: "INVALID_TOKEN", message: "Google ID token verification failed" },
			});
		}

		// Look up existing user by provider subject ID
		const existingProvider = await app.db.query.identityProviders.findFirst({
			where: eq(identityProviders.providerSubjectId, providerInfo.providerSubjectId),
			with: { user: true },
		});

		let userId: string;
		let isNewUser = false;

		if (existingProvider) {
			userId = existingProvider.userId;
			// Update last active
			await app.db.update(users).set({ lastActiveAt: new Date() }).where(eq(users.userId, userId));
		} else {
			// Create new user + identity provider
			const [newUser] = await app.db
				.insert(users)
				.values({
					displayName: providerInfo.displayName,
					email: providerInfo.email,
					googleSubjectId: providerInfo.providerSubjectId,
				})
				.returning();

			userId = newUser.userId;
			isNewUser = true;

			await app.db.insert(identityProviders).values({
				userId,
				providerName: "GOOGLE",
				providerSubjectId: providerInfo.providerSubjectId,
				email: providerInfo.email,
				isPrimary: true,
			});
		}

		// Fetch full user profile
		const user = await app.db.query.users.findFirst({
			where: eq(users.userId, userId),
		});

		if (!user) {
			return reply.code(500).send({
				success: false,
				error: { code: "INTERNAL_ERROR", message: "Failed to fetch user" },
			});
		}

		const authUser: AuthUser = {
			userId: user.userId,
			email: user.email,
			displayName: user.displayName,
		};

		// Set HttpOnly cookies (DS-1) and capture token for response body
		const token = setAuthCookies(reply, authUser);

		return reply.send({
			success: true,
			user: {
				user_id: user.userId,
				display_name: user.displayName,
				email: user.email,
				avatar_index: user.avatarIndex,
				grade_level: user.gradeLevel,
			},
			is_new_user: isNewUser,
			token,
		});
	});

	/**
	 * POST /auth/logout
	 * Clears session cookie.
	 */
	app.post("/auth/logout", async (_request, reply) => {
		clearAuthCookies(reply);
		return reply.send({ success: true });
	});

	/**
	 * POST /auth/demo
	 * Creates or reuses a demo user and sets session cookies.
	 * Only available in development mode.
	 */
	app.post("/auth/demo", async (_request, reply) => {
		if (process.env.NODE_ENV === "production") {
			return reply
				.code(404)
				.send({ success: false, error: { code: "NOT_FOUND", message: "Not found" } });
		}

		const DEMO_EMAIL = "demo@summon.dev";
		const DEMO_DISPLAY_NAME = "Demo Player";

		// Find or create demo user
		let user = await app.db.query.users.findFirst({
			where: eq(users.email, DEMO_EMAIL),
		});

		let isNewUser = false;

		if (!user) {
			const [newUser] = await app.db
				.insert(users)
				.values({
					displayName: DEMO_DISPLAY_NAME,
					email: DEMO_EMAIL,
				})
				.returning();
			user = newUser;
			isNewUser = true;
		} else {
			await app.db
				.update(users)
				.set({ lastActiveAt: new Date() })
				.where(eq(users.userId, user.userId));
		}

		const authUser: AuthUser = {
			userId: user.userId,
			email: user.email,
			displayName: user.displayName,
		};

		const token = setAuthCookies(reply, authUser);

		return reply.send({
			success: true,
			user: {
				user_id: user.userId,
				display_name: user.displayName,
				email: user.email,
				avatar_index: user.avatarIndex,
				grade_level: user.gradeLevel,
			},
			is_new_user: isNewUser,
			token,
		});
	});

	/**
	 * GET /auth/session
	 * Returns current user profile if session is valid. 401 if not.
	 */
	app.get("/auth/session", {
		preHandler: authenticate,
		handler: async (request, reply) => {
			const authUser = request.user;
			if (!authUser) {
				return reply.code(401).send({
					success: false,
					error: { code: "UNAUTHORIZED", message: "No valid session" },
				});
			}

			const user = await app.db.query.users.findFirst({
				where: eq(users.userId, authUser.userId),
			});

			if (!user) {
				return reply.code(401).send({
					success: false,
					error: { code: "USER_NOT_FOUND", message: "User not found" },
				});
			}

			return reply.send({
				success: true,
				user: {
					user_id: user.userId,
					display_name: user.displayName,
					email: user.email,
					avatar_index: user.avatarIndex,
					grade_level: user.gradeLevel,
				},
			});
		},
	});
}
