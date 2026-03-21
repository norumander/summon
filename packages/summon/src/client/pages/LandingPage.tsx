/**
 * Landing Page — shown to unauthenticated users.
 * Google Sign-In button is the only interactive element.
 * No game content visible. (STORY-001)
 */

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/use-auth.js";

export function LandingPage() {
	const { login } = useAuth();
	const navigate = useNavigate();

	const handleGoogleSignIn = useCallback(async () => {
		// In production, this uses Google Identity Services SDK.
		// For development, we'll use a mock flow.
		try {
			// Google Identity Services will call this with an ID token
			// For now, this is a placeholder that will be wired to GIS
			const mockToken = "development-token";
			const result = await login(mockToken);

			if (result.is_new_user) {
				navigate("/onboarding");
			} else {
				navigate("/home");
			}
		} catch (err) {
			console.error("Sign-in failed:", err);
		}
	}, [login, navigate]);

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				height: "100vh",
				gap: "var(--space-xl)",
				padding: "var(--space-lg)",
			}}
		>
			<h1
				style={{
					fontSize: "3rem",
					fontWeight: 700,
					color: "var(--color-accent)",
					letterSpacing: "-0.02em",
				}}
			>
				Summon
			</h1>
			<p
				style={{
					fontSize: "1.25rem",
					color: "var(--color-text-muted)",
					textAlign: "center",
					maxWidth: 400,
				}}
			>
				Defeat enemies by solving math problems. Every card is a challenge!
			</p>
			<button
				type="button"
				onClick={handleGoogleSignIn}
				style={{
					display: "flex",
					alignItems: "center",
					gap: "var(--space-sm)",
					padding: "var(--space-md) var(--space-xl)",
					fontSize: "1.125rem",
					fontWeight: 600,
					background: "white",
					color: "#333",
					borderRadius: "var(--radius-md)",
					border: "1px solid #ddd",
					cursor: "pointer",
				}}
			>
				Sign in with Google
			</button>
		</div>
	);
}
