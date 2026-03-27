import { useNavigate } from "react-router-dom";

export function PlacementOfferPage() {
	const navigate = useNavigate();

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
					fontSize: "2.5rem",
					fontWeight: 700,
					color: "var(--color-accent)",
				}}
			>
				Ready to Start!
			</h1>
			<p
				style={{
					fontSize: "1.25rem",
					color: "var(--color-text-muted)",
					textAlign: "center",
					maxWidth: 450,
					lineHeight: 1.6,
				}}
			>
				Already know some math? Take a quick test to skip ahead to your level.
				Or start from the beginning — it's up to you!
			</p>

			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: "var(--space-md)",
					width: 300,
				}}
			>
				<button
					type="button"
					onClick={() => navigate("/placement")}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
						border: "none",
						cursor: "pointer",
					}}
				>
					Take the Test
				</button>
				<button
					type="button"
					onClick={() => navigate("/home")}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1rem",
						fontWeight: 600,
						borderRadius: "var(--radius-md)",
						background: "none",
						color: "var(--color-text-muted)",
						border: "1px solid var(--color-text-muted)",
						cursor: "pointer",
					}}
				>
					Start from the Beginning
				</button>
			</div>
		</div>
	);
}
