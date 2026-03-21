/**
 * Card Hand — bottom of screen, up to 5 cards.
 * Single-card flow (ADR-006): tap card to select, tap again to play.
 * Hinted cards glow green when adaptive hints activate (ADR-008).
 */

import { SHAPE_OPERATION_MAP, type ShapeType } from "../../../shared/index.js";
import { useGameStore } from "../../state/game-store.js";

const SHAPE_LABELS: Record<ShapeType, string> = {
	TRIANGLE_RIGHT: "▶",
	SPLIT_CIRCLE: "◐",
	TRIANGLE_LEFT: "◀",
	DOUBLE_TRIANGLE: "⏩",
};

interface CardHandProps {
	hintedIndices?: number[];
}

export function CardHand({ hintedIndices = [] }: CardHandProps) {
	const hand = useGameStore((s) => s.hand);
	const selectedIndex = useGameStore((s) => s.selectedCardIndex);
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const selectCard = useGameStore((s) => s.selectCard);
	const openAnswerOverlay = useGameStore((s) => s.openAnswerOverlay);

	if (answerOverlayOpen) return null;

	return (
		<div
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
				const isSelected = selectedIndex === i;
				const isEC = card.isErrorCorrection;
				const isHinted = hintedIndices.includes(i);
				const shape = SHAPE_OPERATION_MAP[card.problem.operationType];

				return (
					<div
						key={card.problem.problemId}
						role="button"
						tabIndex={0}
						onClick={() => {
							if (isSelected) {
								openAnswerOverlay(card.problem);
							} else {
								selectCard(i);
							}
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								if (isSelected) {
									openAnswerOverlay(card.problem);
								} else {
									selectCard(i);
								}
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
								: isSelected
									? "3px solid var(--color-accent)"
									: isHinted
										? "3px solid var(--color-correct)"
										: "2px solid var(--color-text-muted)",
							boxShadow: isHinted && !isSelected ? "0 0 12px rgba(64, 192, 96, 0.3)" : "none",
							transform: isSelected ? "translateY(-16px)" : "translateY(0)",
							transition:
								"transform var(--duration-fast), border-color var(--duration-fast), box-shadow var(--duration-normal)",
							cursor: "pointer",
							display: "flex",
							flexDirection: "column",
							alignItems: "center",
							justifyContent: "center",
							gap: "var(--space-xs)",
							position: "relative",
							zIndex: isEC ? 5 : isSelected ? 4 : 1,
						}}
					>
						{/* Shape icon (top-left) */}
						<span
							style={{
								position: "absolute",
								top: "var(--space-xs)",
								left: "var(--space-xs)",
								fontSize: "0.875rem",
							}}
						>
							{SHAPE_LABELS[shape]}
						</span>

						{/* Operands */}
						<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
							{card.problem.operandA}
						</span>
						<span style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
							{card.problem.operationType.includes("SUB") ? "−" : "+"}
						</span>
						<span style={{ fontSize: "var(--font-size-card)", fontWeight: 700 }}>
							{card.problem.operandB}
						</span>

						{/* Play affordance when selected */}
						{isSelected && (
							<span
								style={{
									position: "absolute",
									bottom: -20,
									fontSize: "0.75rem",
									fontWeight: 600,
									color: "var(--color-accent)",
								}}
							>
								Play
							</span>
						)}
					</div>
				);
			})}
		</div>
	);
}
