/**
 * Server Entrypoint
 *
 * Starts the Fastify server with database and auth configured.
 */

import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { buildApp } from "./app.js";
import { createDb } from "./db/index.js";
import { GoogleAuthStrategy } from "./plugins/google-auth-strategy.js";

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? "0.0.0.0";

async function main() {
	const db = createDb();
	const authStrategy = new GoogleAuthStrategy();

	const app = await buildApp({
		db,
		authStrategy,
		logger: true,
	});

	try {
		await app.listen({ port: PORT, host: HOST });
		console.log(`Server running at http://${HOST}:${PORT}`);
	} catch (err) {
		app.log.error(err);
		process.exit(1);
	}
}

main();
