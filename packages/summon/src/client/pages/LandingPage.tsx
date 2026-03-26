/**
 * Landing Page — shown to unauthenticated users.
 * Google Sign-In button via Google Identity Services SDK.
 * No game content visible. (STORY-001, DS-1)
 */

import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/use-auth.js";

declare global {
	interface Window {
		google?: {
			accounts: {
				id: {
					initialize: (config: {
						client_id: string;
						callback: (response: { credential: string }) => void;
						auto_select?: boolean;
					}) => void;
					renderButton: (
						parent: HTMLElement,
						options: {
							theme?: string;
							size?: string;
							width?: number;
							text?: string;
							shape?: string;
						},
					) => void;
					prompt: () => void;
				};
			};
		};
	}
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;

export function LandingPage() {
	const { login, loginDemo } = useAuth();
	const navigate = useNavigate();
	const buttonRef = useRef<HTMLDivElement>(null);
	const initializedRef = useRef(false);

	const handleCredentialResponse = useCallback(
		async (response: { credential: string }) => {
			try {
				const result = await login(response.credential);
				if (result.is_new_user) {
					navigate("/onboarding");
				} else {
					navigate("/home");
				}
			} catch (err) {
				console.error("Sign-in failed:", err);
			}
		},
		[login, navigate],
	);

	useEffect(() => {
		if (initializedRef.current) return;

		const initGIS = () => {
			if (!window.google || !buttonRef.current) return;

			window.google.accounts.id.initialize({
				client_id: GOOGLE_CLIENT_ID,
				callback: handleCredentialResponse,
				auto_select: false,
			});

			window.google.accounts.id.renderButton(buttonRef.current, {
				theme: "outline",
				size: "large",
				width: 300,
				text: "signin_with",
				shape: "rectangular",
			});

			initializedRef.current = true;
		};

		// GIS script might already be loaded
		if (window.google) {
			initGIS();
		} else {
			// Wait for the script to load
			const checkInterval = setInterval(() => {
				if (window.google) {
					clearInterval(checkInterval);
					initGIS();
				}
			}, 100);

			// Clean up after 10s
			const timeout = setTimeout(() => clearInterval(checkInterval), 10000);
			return () => {
				clearInterval(checkInterval);
				clearTimeout(timeout);
			};
		}
	}, [handleCredentialResponse]);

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

			{/* Google Sign-In button rendered by GIS SDK */}
			<div ref={buttonRef} />

			<button
				type="button"
				onClick={async () => {
					try {
						const result = await loginDemo();
						if (result.is_new_user) {
							navigate("/onboarding");
						} else {
							navigate("/home");
						}
					} catch (err) {
						console.error("Demo sign-in failed:", err);
					}
				}}
				style={{
					padding: "10px 24px",
					fontSize: "1rem",
					borderRadius: "8px",
					border: "1px solid var(--color-border, #444)",
					background: "var(--color-surface, #1a1a1a)",
					color: "var(--color-text, #fff)",
					cursor: "pointer",
				}}
			>
				Demo User
			</button>

			{!GOOGLE_CLIENT_ID && (
				<p style={{ color: "var(--color-incorrect)", fontSize: "var(--font-size-small)" }}>
					VITE_GOOGLE_CLIENT_ID not configured
				</p>
			)}
		</div>
	);
}
