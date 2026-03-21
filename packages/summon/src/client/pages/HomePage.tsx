/**
 * Home Page — authenticated user dashboard.
 * Shows player info, Play button, sign out. (STORY-004)
 */

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/use-auth.js";
import { useGameStore } from "../state/game-store.js";

const TIER_NAMES: Record<number, string> = {
	1: "Addition Basics",
	2: "Addition Advanced",
	3: "Missing Addend",
	4: "Subtraction Basics",
	5: "Subtraction Advanced",
	6: "Mixed Operations",
};

export function HomePage() {
	const navigate = useNavigate();
	const { logout } = useAuth();
	const displayName = useGameStore((s) => s.displayName);
	const progress = useGameStore((s) => s.progress);

	const currentTier = progress?.currentActiveTier ?? 1;
	const tierName = TIER_NAMES[currentTier] ?? `Tier ${currentTier}`;

	const handlePlay = useCallback(() => {
		navigate("/battle");
	}, [navigate]);

	const handleSignOut = useCallback(async () => {
		await logout();
		navigate("/");
	}, [logout, navigate]);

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
			<div style={{ textAlign: "center" }}>
				<h1 style={{ fontSize: "2.5rem", color: "var(--color-accent)" }}>Summon</h1>
				<p style={{ color: "var(--color-text-muted)", marginTop: "var(--space-sm)" }}>
					Welcome back, {displayName}!
				</p>
			</div>

			<div
				style={{
					background: "var(--color-bg-surface)",
					borderRadius: "var(--radius-lg)",
					padding: "var(--space-lg)",
					textAlign: "center",
					minWidth: 280,
				}}
			>
				<p style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
					Current Challenge
				</p>
				<p style={{ fontSize: "1.5rem", fontWeight: 600, marginTop: "var(--space-xs)" }}>
					{tierName}
				</p>
				{progress && (
					<p
						style={{
							fontSize: "var(--font-size-small)",
							color: "var(--color-text-muted)",
							marginTop: "var(--space-sm)",
						}}
					>
						{progress.totalProblemsAttempted} problems solved
					</p>
				)}
			</div>

			<button
				type="button"
				onClick={handlePlay}
				style={{
					padding: "var(--space-lg) 64px",
					fontSize: "1.5rem",
					fontWeight: 700,
					borderRadius: "var(--radius-lg)",
					background: "var(--color-accent)",
					color: "var(--color-bg)",
					letterSpacing: "0.02em",
				}}
			>
				Play
			</button>

			<button
				type="button"
				onClick={handleSignOut}
				style={{
					fontSize: "var(--font-size-small)",
					color: "var(--color-text-muted)",
					textDecoration: "underline",
					background: "none",
					border: "none",
				}}
			>
				Sign Out
			</button>
		</div>
	);
}
