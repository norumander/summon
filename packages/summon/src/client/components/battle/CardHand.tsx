/**
 * Card Hand — bottom of screen, up to 5 cards.
 * Single tap to play (ADR-006): tap card → answer overlay opens immediately.
 * Hinted cards glow green when adaptive hints activate (ADR-008).
 */

import { useGameStore } from "../../state/game-store.js";

interface CardHandProps {
	hintedIndices?: number[];
}

export function CardHand({ hintedIndices = [] }: CardHandProps) {
	const hand = useGameStore((s) => s.hand);
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const openAnswerOverlay = useGameStore((s) => s.openAnswerOverlay);

	if (answerOverlayOpen) return null;

	return (
		<div
			data-tutorial-target="cards"
			style={{
				position: "absolute",
				bottom: "var(--space-xl)",
				left: "50%",
				transform: "translateX(-50%)",
				display: "flex",
				gap: "var(--space-sm)",
				zIndex: 10,
			}}
		>
			{hand.map((card, i) => {
				const isEC = card.isErrorCorrection;
				const isHinted = hintedIndices.includes(i);

				return (
					<button
						type="button"
						data-tutorial-target={`card-${i}`}
						key={card.problem.problemId}
						onClick={() => openAnswerOverlay(card.problem)}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								openAnswerOverlay(card.problem);
							}
						}}
						style={{
							width: 90,
							minHeight: 120,
							padding: "var(--space-sm)",
							borderRadius: "var(--radius-card)",
							background: "var(--color-bg-surface)",
							border: isEC
								? "3px solid var(--color-ec-amber)"
								: isHinted
									? "3px solid var(--color-correct)"
									: "2px solid var(--color-text-muted)",
							boxShadow: isHinted ? "0 0 12px rgba(64, 192, 96, 0.3)" : "none",
							transition: "border-color var(--duration-fast), box-shadow var(--duration-normal)",
							cursor: "pointer",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							gap: "var(--space-xs)",
							textAlign: "left",
						}}
					>
						{card.problem.answerPosition === "LEFT" ? (
							<>
								<span
									style={{
										fontSize: "var(--font-size-card)",
										fontWeight: 700,
										color: "var(--color-accent)",
									}}
								>
									?
								</span>
								<span style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>+</span>
								<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
									{card.problem.operandB}
								</span>
								<span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>=</span>
								<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
									{card.problem.operandA}
								</span>
							</>
						) : (
							<>
								<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
									{card.problem.operandA}
								</span>
								<span style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
									{card.problem.operationType.includes("SUB") ? "−" : "+"}
								</span>
								<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
									{card.problem.operandB}
								</span>
							</>
						)}
					</button>
				);
			})}
		</div>
	);
}
