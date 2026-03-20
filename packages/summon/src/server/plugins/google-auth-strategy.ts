/**
 * Google Auth Strategy — V1 implementation of AuthStrategy.
 *
 * Verifies Google ID tokens server-side using google-auth-library.
 */

import { OAuth2Client } from "google-auth-library";
import type { AuthStrategy } from "./auth.js";

const GOOGLE_CLIENT_ID = () => process.env.GOOGLE_CLIENT_ID ?? "";

export class GoogleAuthStrategy implements AuthStrategy {
	private client: OAuth2Client;

	constructor() {
		this.client = new OAuth2Client(GOOGLE_CLIENT_ID());
	}

	async verifyToken(
		idToken: string,
	): Promise<{ providerSubjectId: string; email: string; displayName: string }> {
		const ticket = await this.client.verifyIdToken({
			idToken,
			audience: GOOGLE_CLIENT_ID(),
		});

		const payload = ticket.getPayload();
		if (!payload) {
			throw new Error("Invalid Google ID token: no payload");
		}

		if (!payload.sub || !payload.email) {
			throw new Error("Invalid Google ID token: missing required claims");
		}

		return {
			providerSubjectId: payload.sub,
			email: payload.email,
			displayName: payload.name ?? payload.email.split("@")[0],
		};
	}
}
