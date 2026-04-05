/**
 * Auth hook — manages authentication state and API calls.
 * DS-1: No auth tokens in localStorage. Cookies handled by server.
 * When embedded in ChatBridge, Bearer token from bridge is used instead of cookies.
 */

import { useCallback } from "react";
import { getBridgeToken } from "../bridge.js";
import { useGameStore } from "../state/game-store.js";

const API_BASE = "/api/v1";

/** Build headers with optional Bearer token for embedded mode. */
function authHeaders(extra?: Record<string, string>): Record<string, string> {
	const headers: Record<string, string> = { ...extra };
	const bridgeToken = getBridgeToken();
	if (bridgeToken) {
		headers["Authorization"] = `Bearer ${bridgeToken}`;
	}
	return headers;
}

/**
 * Credentials mode for fetch calls.
 * In embedded mode (Bearer auth), skip "include" — cookies don't work in
 * sandboxed iframes and CORS blocks credentials:include with wildcard origin.
 */
function credentialsMode(): RequestCredentials | undefined {
	return getBridgeToken() ? undefined : "include";
}

export function useAuth() {
	const { isAuthenticated, isNewUser, setAuth, clearAuth } = useGameStore();

	const login = useCallback(
		async (idToken: string) => {
			const response = await fetch(`${API_BASE}/auth/google`, {
				method: "POST",
				headers: authHeaders({ "Content-Type": "application/json" }),
				credentials: credentialsMode(),
				body: JSON.stringify({ id_token: idToken }),
			});

			if (!response.ok) {
				throw new Error("Login failed");
			}

			const data = await response.json();
			setAuth({
				userId: data.user.user_id,
				email: data.user.email,
				displayName: data.user.display_name,
				avatarIndex: data.user.avatar_index,
				gradeLevel: data.user.grade_level,
				isNewUser: data.is_new_user,
			});

			return data;
		},
		[setAuth],
	);

	const loginDemo = useCallback(async () => {
		const response = await fetch(`${API_BASE}/auth/demo`, {
			method: "POST",
			headers: authHeaders(),
			credentials: credentialsMode(),
		});

		if (!response.ok) {
			throw new Error("Demo login failed");
		}

		const data = await response.json();
		setAuth({
			userId: data.user.user_id,
			email: data.user.email,
			displayName: data.user.display_name,
			avatarIndex: data.user.avatar_index,
			gradeLevel: data.user.grade_level,
			isNewUser: data.is_new_user,
		});

		return data;
	}, [setAuth]);

	const logout = useCallback(async () => {
		await fetch(`${API_BASE}/auth/logout`, {
			method: "POST",
			headers: authHeaders(),
			credentials: credentialsMode(),
		});
		clearAuth();
	}, [clearAuth]);

	const checkSession = useCallback(async () => {
		try {
			const response = await fetch(`${API_BASE}/auth/session`, {
				headers: authHeaders(),
				credentials: credentialsMode(),
			});

			if (!response.ok) return false;

			const data = await response.json();
			setAuth({
				userId: data.user.user_id,
				email: data.user.email,
				displayName: data.user.display_name,
				avatarIndex: data.user.avatar_index,
				gradeLevel: data.user.grade_level,
				isNewUser: false,
			});
			return true;
		} catch {
			return false;
		}
	}, [setAuth]);

	return { isAuthenticated, isNewUser, login, loginDemo, logout, checkSession };
}
