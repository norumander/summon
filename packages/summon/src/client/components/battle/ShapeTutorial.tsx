interface ShapeTutorialProps {
	onDismiss: () => void;
}

export function ShapeTutorial({ onDismiss }: ShapeTutorialProps) {
	return (
		<div
			style={{
				position: "absolute",
				inset: 0,
				background: "rgba(0, 0, 0, 0.75)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				zIndex: 200,
			}}
		>
			<div
				style={{
					background: "var(--color-bg-surface)",
					borderRadius: "var(--radius-lg)",
					padding: "var(--space-xl)",
					maxWidth: 400,
					textAlign: "center",
					display: "flex",
					flexDirection: "column",
					gap: "var(--space-lg)",
				}}
			>
				<h2 style={{ fontSize: "1.5rem", color: "var(--color-accent)" }}>Shape Matching!</h2>
				<p style={{ lineHeight: 1.6 }}>
					The enemy now shows shapes above their head. Play cards with matching shapes for
					<strong style={{ color: "var(--color-shape-warm)" }}> full damage</strong>!
				</p>
				<p style={{ lineHeight: 1.6 }}>
					Unmatched cards still work, but deal
					<strong style={{ color: "var(--color-shape-cool)" }}> half damage</strong>.
				</p>
				<div
					style={{
						display: "flex",
						justifyContent: "center",
						gap: "var(--space-lg)",
						fontSize: "2rem",
					}}
				>
					<span title="Addition">▶</span>
					<span title="Missing Addend">◐</span>
					<span title="Subtraction">◀</span>
				</div>
				<button
					type="button"
					onClick={onDismiss}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.125rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background: "var(--color-accent)",
						color: "var(--color-bg)",
					}}
				>
					Got it!
				</button>
			</div>
		</div>
	);
}
