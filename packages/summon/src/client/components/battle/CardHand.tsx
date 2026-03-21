/**
 * Card Hand — bottom of screen, up to 5 cards.
 * Card selection: tap to select (lifts), tap "Play" to open answer overlay.
 * EC cards have amber border.
 */

import { SHAPE_OPERATION_MAP, type ShapeType } from "../../../shared/index.js";
import { useGameStore } from "../../state/game-store.js";

const SHAPE_LABELS: Record<ShapeType, string> = {
	TRIANGLE_RIGHT: "▶",
	SPLIT_CIRCLE: "◐",
	TRIANGLE_LEFT: "◀",
	DOUBLE_TRIANGLE: "⏩",
};

export function CardHand() {
	const hand = useGameStore((s) => s.hand);
	const selectedIndex = useGameStore((s) => s.selectedCardIndex);
	const energy = useGameStore((s) => s.energy);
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
				const shape = SHAPE_OPERATION_MAP[card.problem.operationType];
				const canPlay = energy >= card.cost;

				return (
					<div
						key={card.problem.problemId}
						role="button"
						tabIndex={0}
						onClick={() => {
							if (isSelected && canPlay) {
								openAnswerOverlay(card.problem);
							} else {
								selectCard(i);
							}
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter" || e.key === " ") {
								e.preventDefault();
								if (isSelected && canPlay) {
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
									: "2px solid var(--color-text-muted)",
							transform: isSelected ? "translateY(-16px)" : "translateY(0)",
							transition: "transform var(--duration-fast), border-color var(--duration-fast)",
							cursor: canPlay ? "pointer" : "default",
							opacity: canPlay ? 1 : 0.5,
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

						{/* Energy cost (top-right) */}
						<span
							style={{
								position: "absolute",
								top: "var(--space-xs)",
								right: "var(--space-xs)",
								fontSize: "0.75rem",
								color: "var(--color-energy)",
							}}
						>
							{card.cost}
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

						{/* Play button when selected */}
						{isSelected && canPlay && (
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
