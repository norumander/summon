import { describe, expect, it, vi } from "vitest";
import { type AppOptions, buildApp } from "./app.js";
import type { AuthStrategy } from "./plugins/auth.js";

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

describe("Fastify app", () => {
	it("builds without errors", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		expect(app).toBeDefined();
		await app.close();
	});

	it("GET /api/v1/health returns ok without auth", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "GET",
			url: "/api/v1/health",
		});

		expect(response.statusCode).toBe(200);
		expect(JSON.parse(response.body)).toEqual({ status: "ok" });
		await app.close();
	});

	it("POST /auth/logout clears cookies", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "POST",
			url: "/api/v1/auth/logout",
		});

		expect(response.statusCode).toBe(200);
		expect(JSON.parse(response.body)).toEqual({ success: true });
		await app.close();
	});

	it("GET /auth/session returns 401 without cookie", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "GET",
			url: "/api/v1/auth/session",
		});

		expect(response.statusCode).toBe(401);
		const body = JSON.parse(response.body);
		expect(body.success).toBe(false);
		expect(body.error.code).toBe("UNAUTHORIZED");
		await app.close();
	});

	it("GET /game/state returns 401 without auth", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "GET",
			url: "/api/v1/game/state",
		});

		expect(response.statusCode).toBe(401);
		await app.close();
	});

	it("POST /game/sync returns 401 without auth", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "POST",
			url: "/api/v1/game/sync",
			payload: { events: [] },
		});

		expect(response.statusCode).toBe(401);
		await app.close();
	});

	it("PUT /users/me/profile returns 401 without auth", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "PUT",
			url: "/api/v1/users/me/profile",
			payload: { display_name: "New Name" },
		});

		expect(response.statusCode).toBe(401);
		await app.close();
	});

	it("POST /auth/google rejects invalid body", async () => {
		const app = await buildApp({
			db: createMockDb(),
			authStrategy: mockAuthStrategy,
			logger: false,
		});

		const response = await app.inject({
			method: "POST",
			url: "/api/v1/auth/google",
			payload: {},
		});

		expect(response.statusCode).toBe(400);
		const body = JSON.parse(response.body);
		expect(body.success).toBe(false);
		await app.close();
	});
});
