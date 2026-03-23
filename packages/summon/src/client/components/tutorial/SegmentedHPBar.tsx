/**
 * SegmentedHPBar — individually addressable HP bar segments.
 *
 * Used by MathVisualization for subtraction (segments fade out)
 * and missing addend (gap with highlighted counting segments).
 *
 * NOT a replacement for the normal gameplay HP bar — tutorial only.
 */

export interface SegmentedHPBarProps {
	/** Total number of segments */
	total: number;
	/** Indices of highlighted (pulsing) segments */
	highlighted?: number[];
	/** Indices of dimmed (removed) segments */
	dimmed?: number[];
	/** Gap start index (for missing addend "?" marker) */
	gapStart?: number;
	/** Gap end index (exclusive) */
	gapEnd?: number;
}

export function SegmentedHPBar({
	total,
	highlighted = [],
	dimmed = [],
	gapStart,
	gapEnd,
}: SegmentedHPBarProps) {
	const isGap = gapStart !== undefined && gapEnd !== undefined;

	return (
		<div style={{ display: "flex", gap: 2, alignItems: "center" }}>
			{Array.from({ length: total }, (_, i) => {
				const isDimmed = dimmed.includes(i);
				const isHighlighted = highlighted.includes(i);
				const isInGap = isGap && i >= gapStart && i < gapEnd;

				return (
					<div
						key={i}
						style={{
							width: Math.max(8, Math.min(20, 200 / total)),
							height: 16,
							borderRadius: 2,
							background: isDimmed
								? "var(--color-text-muted)"
								: isHighlighted
									? "var(--color-accent)"
									: isInGap
										? "var(--color-bg)"
										: "var(--color-hp-bar)",
							opacity: isDimmed ? 0.2 : 1,
							border: isInGap && !isHighlighted ? "1px dashed var(--color-text-muted)" : "none",
							transition: "opacity 0.3s, background 0.3s",
							animation: isHighlighted ? "segmentPulse 0.6s ease-in-out" : "none",
						}}
					/>
				);
			})}
			<style>{`
				@keyframes segmentPulse {
					0%, 100% { transform: scaleY(1); }
					50% { transform: scaleY(1.3); }
				}
				@media (prefers-reduced-motion: reduce) {
					@keyframes segmentPulse { 0%, 100% { transform: none; } }
				}
			`}</style>
		</div>
	);
}
