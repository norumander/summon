import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { type AppOptions, buildApp } from "../app.js";
import { createAccessToken, type AuthStrategy } from "../plugins/auth.js";

/** Mock auth strategy for tests. */
const mockAuthStrategy: AuthStrategy = {
	async verifyToken(_token: string) {
		return {
			providerSubjectId: "google-123",
			email: "test@example.com",
			displayName: "Test User",
		};
	},
};

/** Mock database — returns empty results for all queries. */
function createMockDb(): AppOptions["db"] {
	return {
		query: {
			users: { findFirst: vi.fn().mockResolvedValue(null) },
			identityProviders: { findFirst: vi.fn().mockResolvedValue(null) },
			studentProgress: { findFirst: vi.fn().mockResolvedValue(null) },
			sessions: { findFirst: vi.fn().mockResolvedValue(null) },
			answerLog: { findFirst: vi.fn().mockResolvedValue(null) },
			srsEntries: { findFirst: vi.fn().mockResolvedValue(null) },
		},
		select: vi.fn().mockReturnThis(),
		from: vi.fn().mockReturnThis(),
		where: vi.fn().mockReturnThis(),
		orderBy: vi.fn().mockReturnThis(),
		limit: vi.fn().mockResolvedValue([]),
		insert: vi.fn().mockReturnThis(),
		values: vi.fn().mockReturnThis(),
		returning: vi.fn().mockResolvedValue([]),
		update: vi.fn().mockReturnThis(),
		set: vi.fn().mockReturnThis(),
	} as unknown as AppOptions["db"];
}

describe("Bearer token authentication", () => {
	let app: FastifyInstance;

	afterEach(async () => {
		if (app) await app.close();
	});

	it("returns 401 without any auth credentials", async () => {
		app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const resp = await app.inject({
			method: "GET",
			url: "/api/v1/auth/session",
			headers: {},
		});

		expect(resp.statusCode).toBe(401);
		const body = JSON.parse(resp.body);
		expect(body.success).toBe(false);
		expect(body.error.code).toBe("UNAUTHORIZED");
	});

	it("rejects an invalid Bearer token with 401", async () => {
		app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const resp = await app.inject({
			method: "GET",
			url: "/api/v1/auth/session",
			headers: {
				authorization: "Bearer invalid-token-here",
			},
		});

		expect(resp.statusCode).toBe(401);
		const body = JSON.parse(resp.body);
		expect(body.success).toBe(false);
	});

	it("ignores non-Bearer Authorization headers", async () => {
		app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const resp = await app.inject({
			method: "GET",
			url: "/api/v1/auth/session",
			headers: {
				authorization: "Basic dXNlcjpwYXNz",
			},
		});

		expect(resp.statusCode).toBe(401);
		const body = JSON.parse(resp.body);
		expect(body.success).toBe(false);
	});

	it("accepts a valid Bearer token and authenticates", async () => {
		const mockUser = {
			userId: "bearer-user-id",
			email: "bearer@example.com",
			displayName: "Bearer User",
			avatarIndex: 0,
			gradeLevel: null,
		};

		const db = createMockDb();
		// Session endpoint looks up user by userId after authenticate sets request.user
		(db.query.users.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockUser);

		app = await buildApp({
			db,
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const token = createAccessToken({
			userId: mockUser.userId,
			email: mockUser.email,
			displayName: mockUser.displayName,
		});

		const resp = await app.inject({
			method: "GET",
			url: "/api/v1/auth/session",
			headers: {
				authorization: `Bearer ${token}`,
			},
		});

		expect(resp.statusCode).toBe(200);
		const body = JSON.parse(resp.body);
		expect(body.success).toBe(true);
		expect(body.user.user_id).toBe("bearer-user-id");
		expect(body.user.email).toBe("bearer@example.com");
	});
});
