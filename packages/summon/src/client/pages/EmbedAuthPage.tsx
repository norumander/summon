/**
 * Embed Auth Page — rendered at /embed-auth as a popup from ChatBridge.
 * Shows a Google Sign-In button. On success, posts the JWT to the opener
 * window via postMessage and closes.
 *
 * This page is opened via window.open() by ChatBridge's Settings > Connectors,
 * NOT inside a sandboxed iframe — so Google Sign-In works normally.
 */

import { useCallback, useEffect, useRef } from "react";

const API_BASE = "/api/v1";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;

export function EmbedAuthPage() {
	const buttonRef = useRef<HTMLDivElement>(null);
	const initializedRef = useRef(false);
	const sentRef = useRef(false);

	const handleCredentialResponse = useCallback(
		async (response: { credential: string }) => {
			if (sentRef.current) return;
			try {
				const resp = await fetch(`${API_BASE}/auth/google`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					credentials: "include",
					body: JSON.stringify({ id_token: response.credential }),
				});

				if (!resp.ok) throw new Error("Auth failed");
				const data = await resp.json();

				if (data.token && window.opener) {
					sentRef.current = true;
					window.opener.postMessage({ type: "AUTH_TOKEN", token: data.token }, "*");
					window.close();
				}
			} catch (err) {
				console.error("Embed auth failed:", err);
			}
		},
		[],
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
				minHeight: "100vh",
				gap: "var(--space-xl)",
				padding: "var(--space-lg)",
			}}
		>
			<h1
				style={{
					fontSize: "2rem",
					fontWeight: 700,
					color: "var(--color-accent)",
					letterSpacing: "-0.02em",
				}}
			>
				Connect Summon
			</h1>
			<p
				style={{
					fontSize: "1rem",
					color: "var(--color-text-muted)",
					textAlign: "center",
					maxWidth: 400,
				}}
			>
				Sign in to link your Summon progress with ChatBridge
			</p>

			{/* Google Sign-In button rendered by GIS SDK */}
			<div ref={buttonRef} />

			{!GOOGLE_CLIENT_ID && (
				<p style={{ color: "var(--color-incorrect)", fontSize: "var(--font-size-small)" }}>
					VITE_GOOGLE_CLIENT_ID not configured
				</p>
			)}
		</div>
	);
}
