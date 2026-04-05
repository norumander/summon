/**
 * Fastify Application Factory
 *
 * Creates and configures the Fastify server with all plugins and routes.
 * Separate from index.ts for testability (Fastify inject()).
 */

import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance } from "fastify";
import type { Database } from "./db/index.js";
import authPlugin, { type AuthStrategy } from "./plugins/auth.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerGameRoutes } from "./routes/game.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerUserRoutes } from "./routes/users.js";

export interface AppOptions {
	db: Database;
	authStrategy: AuthStrategy;
	logger?: boolean;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
	const app = Fastify({
		logger: opts.logger ?? false,
	});

	// Plugins
	await app.register(cookie);
	await app.register(cors, {
		origin: (origin, callback) => {
			// Allow: no origin (server-to-server), "null" (sandboxed iframes), localhost dev
			if (!origin || origin === "null" || origin.startsWith("http://localhost")) {
				callback(null, true);
			} else {
				callback(null, false);
			}
		},
		credentials: true,
	});
	await app.register(rateLimit, {
		global: false, // Apply per-route
	});
	await app.register(authPlugin, { strategy: opts.authStrategy });

	// Decorate with database
	app.decorate("db", opts.db);

	// Routes
	await app.register(registerHealthRoutes, { prefix: "/api/v1" });
	await app.register(registerAuthRoutes, { prefix: "/api/v1" });
	await app.register(registerUserRoutes, { prefix: "/api/v1" });
	await app.register(registerGameRoutes, { prefix: "/api/v1" });

	return app;
}

// Augment Fastify types
declare module "fastify" {
	interface FastifyInstance {
		db: Database;
	}
}
