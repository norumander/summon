/**
 * Auth Plugin — Pluggable strategy pattern (DS-1, DS-2)
 *
 * V1: Google ID token verification.
 * Session token stored in HttpOnly secure cookie — never localStorage.
 * student_id is always derived server-side from the authenticated session.
 */

import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import jwt from "jsonwebtoken";

/** User payload extracted from the authenticated session. */
export interface AuthUser {
	userId: string;
	email: string;
	displayName: string;
}

/** Auth strategy interface — pluggable for future providers. */
export interface AuthStrategy {
	/** Verify a provider-specific token and return user info. */
	verifyToken(token: string): Promise<{
		providerSubjectId: string;
		email: string;
		displayName: string;
	}>;
}

/** JWT payload shape. */
interface JWTPayload {
	sub: string;
	email: string;
	displayName: string;
	iat: number;
	exp: number;
}

declare module "fastify" {
	interface FastifyRequest {
		user?: AuthUser;
	}
	interface FastifyInstance {
		authStrategy: AuthStrategy;
	}
}

const JWT_SECRET = () => process.env.JWT_SECRET ?? "dev-secret-change-in-production";
const JWT_ACCESS_EXPIRY = "1h";
const JWT_REFRESH_EXPIRY_DAYS = 7;
const SESSION_COOKIE_NAME = "summon_session";
const REFRESH_COOKIE_NAME = "summon_refresh";

/** Create a signed JWT access token. */
export function createAccessToken(user: AuthUser): string {
	return jwt.sign(
		{ sub: user.userId, email: user.email, displayName: user.displayName },
		JWT_SECRET(),
		{ expiresIn: JWT_ACCESS_EXPIRY },
	);
}

/** Create a signed JWT refresh token. */
export function createRefreshToken(user: AuthUser): string {
	return jwt.sign(
		{ sub: user.userId, email: user.email, displayName: user.displayName },
		JWT_SECRET(),
		{ expiresIn: `${JWT_REFRESH_EXPIRY_DAYS}d` },
	);
}

/** Verify and decode a JWT token. */
export function verifyToken(token: string): AuthUser | null {
	try {
		const payload = jwt.verify(token, JWT_SECRET()) as JWTPayload;
		return {
			userId: payload.sub,
			email: payload.email,
			displayName: payload.displayName,
		};
	} catch {
		return null;
	}
}

/** Set auth cookies (HttpOnly, Secure in production). Returns the access token for inclusion in response body. */
export function setAuthCookies(reply: FastifyReply, user: AuthUser): string {
	const isProduction = process.env.NODE_ENV === "production";
	const accessToken = createAccessToken(user);
	const refreshToken = createRefreshToken(user);

	reply.setCookie(SESSION_COOKIE_NAME, accessToken, {
		httpOnly: true,
		secure: isProduction,
		sameSite: "lax",
		path: "/",
		maxAge: 3600, // 1 hour
	});

	reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
		httpOnly: true,
		secure: isProduction,
		sameSite: "lax",
		path: "/",
		maxAge: JWT_REFRESH_EXPIRY_DAYS * 86400,
	});

	return accessToken;
}

/** Clear auth cookies. */
export function clearAuthCookies(reply: FastifyReply): void {
	reply.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
	reply.clearCookie(REFRESH_COOKIE_NAME, { path: "/" });
}

/**
 * Auth middleware — extracts user from Bearer token or session cookie.
 * Bearer token is checked first (for embedded/iframe contexts where cookies aren't available).
 * Falls back to cookie-based auth with silent refresh.
 * Sets request.user on success.
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
	// Bearer token auth (for embedded/iframe contexts where cookies aren't available)
	const authHeader = request.headers.authorization;
	if (authHeader?.startsWith("Bearer ")) {
		const token = authHeader.slice(7);
		const user = verifyToken(token);
		if (user) {
			request.user = user;
			return;
		}
	}

	const accessToken = request.cookies[SESSION_COOKIE_NAME];
	const refreshToken = request.cookies[REFRESH_COOKIE_NAME];

	// Try access token first
	if (accessToken) {
		const user = verifyToken(accessToken);
		if (user) {
			request.user = user;
			return;
		}
	}

	// Try silent refresh
	if (refreshToken) {
		const user = verifyToken(refreshToken);
		if (user) {
			// Issue new access token
			setAuthCookies(reply, user);
			request.user = user;
			return;
		}
	}

	reply.code(401).send({
		success: false,
		error: { code: "UNAUTHORIZED", message: "Authentication required" },
	});
}

/** Fastify plugin that registers the auth strategy and decorator. */
async function authPlugin(fastify: FastifyInstance, opts: { strategy: AuthStrategy }) {
	fastify.decorate("authStrategy", opts.strategy);
	fastify.decorateRequest("user", undefined);
}

export default fp(authPlugin, { name: "auth" });
