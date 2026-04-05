/**
 * Onboarding Page — first-time user setup.
 * Display name, avatar selection, grade level. (STORY-002)
 */

import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getBridgeToken } from "../bridge.js";
import { useGameStore } from "../state/game-store.js";

const AVATARS = [0, 1, 2, 3, 4, 5, 6, 7];
const AVATAR_COLORS = [
	"#e04040",
	"#40c060",
	"#4080e0",
	"#e0a020",
	"#a040c0",
	"#40c0c0",
	"#e06040",
	"#6080a0",
];
const GRADES = [1, 2, 3] as const;

export function OnboardingPage() {
	const navigate = useNavigate();
	const displayName = useGameStore((s) => s.displayName);
	const [name, setName] = useState(displayName ?? "");
	const [avatar, setAvatar] = useState(0);
	const [grade, setGrade] = useState<1 | 2 | 3>(1);
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		setError(null);

		const trimmedName = name.trim();
		if (!trimmedName || trimmedName.length > 50) {
			setError("Name must be 1–50 characters");
			return;
		}

		setSubmitting(true);
		try {
			const headers: Record<string, string> = {
				"Content-Type": "application/json",
			};
			const bridgeToken = getBridgeToken();
			if (bridgeToken) {
				headers["Authorization"] = `Bearer ${bridgeToken}`;
			}

			const response = await fetch("/api/v1/users/me/profile", {
				method: "PUT",
				headers,
				...(bridgeToken ? {} : { credentials: "include" as const }),
				body: JSON.stringify({
					display_name: trimmedName,
					avatar_index: avatar,
					grade_level: grade,
				}),
			});

			if (!response.ok) {
				const data = await response.json();
				setError(data.error?.message ?? "Failed to save profile");
				return;
			}

			useGameStore.getState().setAuth({
				...useGameStore.getState(),
				userId: useGameStore.getState().userId!,
				email: useGameStore.getState().email!,
				displayName: trimmedName,
				avatarIndex: avatar,
				gradeLevel: grade,
				isNewUser: false,
			});

			navigate("/placement-offer");
		} catch {
			setError("Network error — please try again");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				height: "100vh",
				padding: "var(--space-lg)",
			}}
		>
			<h1 style={{ fontSize: "2rem", marginBottom: "var(--space-xl)" }}>Welcome to Summon!</h1>

			<form
				onSubmit={handleSubmit}
				style={{
					display: "flex",
					flexDirection: "column",
					gap: "var(--space-lg)",
					width: "100%",
					maxWidth: 400,
				}}
			>
				{/* Display Name */}
				<label style={{ display: "flex", flexDirection: "column", gap: "var(--space-xs)" }}>
					<span style={{ fontWeight: 600 }}>What's your name?</span>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						maxLength={50}
						style={{
							padding: "var(--space-md)",
							fontSize: "1.125rem",
							borderRadius: "var(--radius-md)",
							border: "1px solid var(--color-text-muted)",
							background: "var(--color-bg-surface)",
							color: "var(--color-text)",
						}}
					/>
				</label>

				{/* Avatar Selection */}
				<div>
					<span style={{ fontWeight: 600, display: "block", marginBottom: "var(--space-sm)" }}>
						Choose your hero
					</span>
					<div style={{ display: "flex", gap: "var(--space-sm)", flexWrap: "wrap" }}>
						{AVATARS.map((i) => (
							<button
								key={i}
								type="button"
								onClick={() => setAvatar(i)}
								style={{
									width: 56,
									height: 56,
									borderRadius: "50%",
									background: AVATAR_COLORS[i],
									border: avatar === i ? "3px solid var(--color-accent)" : "3px solid transparent",
									cursor: "pointer",
									transition: "border-color var(--duration-fast)",
								}}
								aria-label={`Avatar ${i + 1}`}
							/>
						))}
					</div>
				</div>

				{/* Grade Level */}
				<div>
					<span style={{ fontWeight: 600, display: "block", marginBottom: "var(--space-sm)" }}>
						Grade level
					</span>
					<div style={{ display: "flex", gap: "var(--space-sm)" }}>
						{GRADES.map((g) => (
							<button
								key={g}
								type="button"
								onClick={() => setGrade(g)}
								style={{
									padding: "var(--space-md) var(--space-xl)",
									fontSize: "1.25rem",
									fontWeight: 600,
									borderRadius: "var(--radius-md)",
									background: grade === g ? "var(--color-accent)" : "var(--color-bg-surface)",
									color: grade === g ? "var(--color-bg)" : "var(--color-text)",
									border: "1px solid var(--color-text-muted)",
								}}
							>
								{g}
							</button>
						))}
					</div>
				</div>

				{error && (
					<p style={{ color: "var(--color-incorrect)", fontSize: "var(--font-size-small)" }}>
						{error}
					</p>
				)}

				<button
					type="submit"
					disabled={submitting || !name.trim()}
					style={{
						padding: "var(--space-md)",
						fontSize: "1.125rem",
						fontWeight: 600,
						borderRadius: "var(--radius-md)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
						opacity: submitting || !name.trim() ? 0.5 : 1,
					}}
				>
					{submitting ? "Saving..." : "Start Playing"}
				</button>
			</form>
		</div>
	);
}
