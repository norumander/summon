/**
 * User Routes — PUT /users/me/profile
 *
 * DS-2: student_id derived from authenticated session, never from client.
 */

import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { profileUpdateSchema } from "../../shared/schemas.js";
import { users } from "../db/schema.js";
import { authenticate } from "../plugins/auth.js";

export async function registerUserRoutes(app: FastifyInstance): Promise<void> {
	/**
	 * PUT /users/me/profile
	 * Update display_name, avatar_index, grade_level.
	 */
	app.put("/users/me/profile", {
		preHandler: authenticate,
		handler: async (request, reply) => {
			const authUser = request.user;
			if (!authUser) {
				return reply.code(401).send({
					success: false,
					error: { code: "UNAUTHORIZED", message: "Authentication required" },
				});
			}

			const parsed = profileUpdateSchema.safeParse(request.body);
			if (!parsed.success) {
				return reply.code(400).send({
					success: false,
					error: {
						code: "INVALID_REQUEST",
						message: parsed.error.errors.map((e) => e.message).join(", "),
					},
				});
			}

			const updateData: Record<string, unknown> = {};
			if (parsed.data.display_name !== undefined) updateData.displayName = parsed.data.display_name;
			if (parsed.data.avatar_index !== undefined) updateData.avatarIndex = parsed.data.avatar_index;
			if (parsed.data.grade_level !== undefined) updateData.gradeLevel = parsed.data.grade_level;

			if (Object.keys(updateData).length === 0) {
				return reply.code(400).send({
					success: false,
					error: { code: "INVALID_REQUEST", message: "No fields to update" },
				});
			}

			await app.db.update(users).set(updateData).where(eq(users.userId, authUser.userId));

			const updated = await app.db.query.users.findFirst({
				where: eq(users.userId, authUser.userId),
			});

			if (!updated) {
				return reply.code(404).send({
					success: false,
					error: { code: "NOT_FOUND", message: "User not found" },
				});
			}

			return reply.send({
				success: true,
				user: {
					user_id: updated.userId,
					display_name: updated.displayName,
					email: updated.email,
					avatar_index: updated.avatarIndex,
					grade_level: updated.gradeLevel,
				},
			});
		},
	});
}
