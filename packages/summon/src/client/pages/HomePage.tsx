/**
 * Home Page — ascension selector + start run.
 * Player picks an ascension level, then starts the 3-map run.
 */

import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ASCENSION_LEVELS, getUnlockedAscensions } from "../../engine/ascension.js";
import { DEMO_SKIP_FIGHT, DEMO_UNLOCK_ALL } from "../../shared/feature-flags.js";
import { MuteToggle } from "../components/MuteToggle.js";
import { useAuth } from "../hooks/use-auth.js";
import { useGameStore } from "../state/game-store.js";

export function HomePage() {
	const navigate = useNavigate();
	const { logout } = useAuth();
	const displayName = useGameStore((s) => s.displayName);
	const selectedAscensionId = useGameStore((s) => s.selectedAscensionId);
	const clearedAscensionIds = useGameStore((s) => s.clearedAscensionIds);

	const unlocked = DEMO_UNLOCK_ALL ? ASCENSION_LEVELS : getUnlockedAscensions(clearedAscensionIds);
	const selectedAscension = ASCENSION_LEVELS.find((a) => a.id === selectedAscensionId);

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
				height: "100vh",
				padding: "var(--space-xl)",
				gap: "var(--space-lg)",
				overflowY: "auto",
			}}
		>
			{/* Header */}
			<div style={{ position: "absolute", top: "var(--space-md)", right: "var(--space-md)" }}>
				<MuteToggle />
			</div>
			<div style={{ textAlign: "center", marginTop: "var(--space-xl)" }}>
				<h1 style={{ fontSize: "2.5rem", color: "var(--color-accent)" }}>Summon</h1>
				<p style={{ color: "var(--color-text-muted)", marginTop: "var(--space-xs)" }}>
					Welcome back, {displayName}!
				</p>
			</div>

			{/* Ascension Selector */}
			<div style={{ width: "100%", maxWidth: 400 }}>
				<h2
					style={{
						fontSize: "1rem",
						color: "var(--color-text-muted)",
						textAlign: "center",
						marginBottom: "var(--space-md)",
						textTransform: "uppercase",
						letterSpacing: "0.1em",
					}}
				>
					Choose Your Challenge
				</h2>

				<div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)" }}>
					{ASCENSION_LEVELS.map((asc) => {
						const isUnlocked = unlocked.some((u) => u.id === asc.id);
						const isSelected = selectedAscensionId === asc.id;
						const isCleared = clearedAscensionIds.includes(asc.id);

						return (
							<button
								key={asc.id}
								type="button"
								onClick={() => isUnlocked && useGameStore.getState().selectAscension(asc.id)}
								disabled={!isUnlocked}
								style={{
									display: "flex",
									alignItems: "center",
									gap: "var(--space-md)",
									padding: "var(--space-md)",
									borderRadius: "var(--radius-md)",
									background: isSelected ? `${asc.color}22` : "var(--color-bg-surface)",
									border: isSelected ? `2px solid ${asc.color}` : "2px solid transparent",
									opacity: isUnlocked ? 1 : 0.35,
									cursor: isUnlocked ? "pointer" : "default",
									textAlign: "left",
									transition: "all var(--duration-fast)",
								}}
							>
								{/* Level badge */}
								<div
									style={{
										width: 40,
										height: 40,
										borderRadius: "50%",
										background: isCleared ? asc.color : "var(--color-bg)",
										border: `2px solid ${asc.color}`,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										fontSize: "1rem",
										fontWeight: 700,
										color: isCleared ? "white" : asc.color,
										flexShrink: 0,
									}}
								>
									{isCleared ? "✓" : asc.id}
								</div>

								{/* Info */}
								<div style={{ flex: 1 }}>
									<div
										style={{
											fontWeight: 600,
											color: isUnlocked ? "var(--color-text)" : "var(--color-text-muted)",
										}}
									>
										{asc.name}
									</div>
									<div
										style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}
									>
										{isUnlocked ? asc.description : "🔒 Clear previous to unlock"}
									</div>
								</div>

								{/* Map count */}
								{isUnlocked && (
									<div
										style={{
											fontSize: "0.75rem",
											color: "var(--color-text-muted)",
											whiteSpace: "nowrap",
										}}
									>
										3 maps
									</div>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{/* Selected ascension detail + Play */}
			{selectedAscension && (
				<div style={{ textAlign: "center" }}>
					<div
						style={{
							fontSize: "var(--font-size-small)",
							color: "var(--color-text-muted)",
							marginBottom: "var(--space-sm)",
						}}
					>
						{selectedAscension.maps.map((m, i) => (
							<span key={m.name}>
								{i > 0 && " → "}
								{m.name}
							</span>
						))}
					</div>

					<button
						type="button"
						onClick={handlePlay}
						style={{
							padding: "var(--space-md) 48px",
							fontSize: "1.5rem",
							fontWeight: 700,
							borderRadius: "var(--radius-lg)",
							background: selectedAscension.color,
							color: "white",
							letterSpacing: "0.02em",
						}}
					>
						Start Run
					</button>
				</div>
			)}

			{/* Sign out */}
			{DEMO_SKIP_FIGHT && (
				<>
					<button
						type="button"
						onClick={() => {
							useGameStore.getState().resetPlacement();
							navigate("/placement");
						}}
						style={{
							padding: "var(--space-sm) var(--space-md)",
							fontSize: "var(--font-size-small)",
							background: "rgba(255, 255, 255, 0.05)",
							color: "var(--color-text-muted)",
							borderRadius: "var(--radius-sm)",
							border: "1px solid var(--color-text-muted)",
							opacity: 0.6,
							cursor: "pointer",
						}}
					>
						Retake Placement Test (demo)
					</button>
					<button
						type="button"
						onClick={() => {
							useGameStore.getState().resetPlacement();
						}}
						style={{
							padding: "var(--space-sm) var(--space-md)",
							fontSize: "var(--font-size-small)",
							background: "rgba(255, 255, 255, 0.05)",
							color: "var(--color-text-muted)",
							borderRadius: "var(--radius-sm)",
							border: "1px solid var(--color-text-muted)",
							opacity: 0.6,
							cursor: "pointer",
						}}
					>
						Reset Progress (demo)
					</button>
				</>
			)}
			<button
				type="button"
				onClick={handleSignOut}
				style={{
					fontSize: "var(--font-size-small)",
					color: "var(--color-text-muted)",
					textDecoration: "underline",
					background: "none",
					border: "none",
					marginTop: "auto",
					paddingBottom: "var(--space-lg)",
				}}
			>
				Sign Out
			</button>
		</div>
	);
}
