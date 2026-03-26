/**
 * Auth hook — manages authentication state and API calls.
 * DS-1: No auth tokens in localStorage. Cookies handled by server.
 */

import { useCallback } from "react";
import { useGameStore } from "../state/game-store.js";

const API_BASE = "/api/v1";

export function useAuth() {
	const { isAuthenticated, isNewUser, setAuth, clearAuth } = useGameStore();

	const login = useCallback(
		async (idToken: string) => {
			const response = await fetch(`${API_BASE}/auth/google`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "include",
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
			credentials: "include",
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
			credentials: "include",
		});
		clearAuth();
	}, [clearAuth]);

	const checkSession = useCallback(async () => {
		try {
			const response = await fetch(`${API_BASE}/auth/session`, {
				credentials: "include",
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
