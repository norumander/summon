import { describe, expect, it } from "vitest";
import { createAccessToken, createRefreshToken, verifyToken } from "./auth.js";

describe("JWT token management", () => {
	const testUser = {
		userId: "test-user-id",
		email: "test@example.com",
		displayName: "Test User",
	};

	it("creates and verifies an access token", () => {
		const token = createAccessToken(testUser);
		const decoded = verifyToken(token);

		expect(decoded).not.toBeNull();
		expect(decoded?.userId).toBe("test-user-id");
		expect(decoded?.email).toBe("test@example.com");
		expect(decoded?.displayName).toBe("Test User");
	});

	it("creates and verifies a refresh token", () => {
		const token = createRefreshToken(testUser);
		const decoded = verifyToken(token);

		expect(decoded).not.toBeNull();
		expect(decoded?.userId).toBe("test-user-id");
	});

	it("returns null for invalid token", () => {
		const decoded = verifyToken("invalid-token-string");
		expect(decoded).toBeNull();
	});

	it("returns null for tampered token", () => {
		const token = createAccessToken(testUser);
		const tampered = `${token}x`;
		const decoded = verifyToken(tampered);
		expect(decoded).toBeNull();
	});

	it("access and refresh tokens are different", () => {
		const access = createAccessToken(testUser);
		const refresh = createRefreshToken(testUser);
		expect(access).not.toBe(refresh);
	});
});
