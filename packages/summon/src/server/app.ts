/**
 * Fastify Application Factory
 *
 * Creates and configures the Fastify server with all plugins and routes.
 * Separate from index.ts for testability (Fastify inject()).
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import type { Database } from "./db/index.js";
import authPlugin, { type AuthStrategy } from "./plugins/auth.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerGameRoutes } from "./routes/game.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerUserRoutes } from "./routes/users.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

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
			// Also allow production ChatBridge origins for cross-origin requests
			if (
				!origin ||
				origin === "null" ||
				origin.startsWith("http://localhost") ||
				origin.endsWith(".vercel.app")
			) {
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

	// Serve Vite SPA static files in production
	// From dist-server/server/app.js, the client dist is at ../../dist
	const staticRoot = join(__dirname, "../../dist");
	if (existsSync(staticRoot)) {
		await app.register(fastifyStatic, {
			root: staticRoot,
			wildcard: false,
		});

		// SPA fallback: serve index.html for all non-API GET requests
		app.setNotFoundHandler((request, reply) => {
			if (request.method === "GET" && !request.url.startsWith("/api/")) {
				return reply.sendFile("index.html");
			}
			return reply.code(404).send({ error: "Not Found" });
		});
	}

	return app;
}

// Augment Fastify types
declare module "fastify" {
	interface FastifyInstance {
		db: Database;
	}
}
