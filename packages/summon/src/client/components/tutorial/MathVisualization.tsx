/**
 * MathVisualization — pure display component for counting animations.
 *
 * Three modes:
 * - star-count: two groups of stars merge, counter counts up (addition)
 * - hp-subtract: segmented bar, segments fade out, count remainder (subtraction)
 * - hp-gap: segmented bar with gap, count the gap (missing addend)
 *
 * This component owns ZERO state, effects, or audio. The parent controls
 * `count` and `done` — this just renders them.
 */

import { useMemo } from "react";
import { SegmentedHPBar } from "./SegmentedHPBar.js";

export interface MathVisualizationProps {
	type: "star-count" | "hp-subtract" | "hp-gap";
	operandA: number;
	operandB: number;
	answer: number;
	count: number;
	done: boolean;
}

export function MathVisualization({
	type,
	operandA,
	operandB,
	answer,
	count,
	done,
}: MathVisualizationProps) {
	if (type === "star-count") {
		return <StarCountViz operandA={operandA} operandB={operandB} count={count} done={done} />;
	}

	if (type === "hp-subtract") {
		return (
			<SubtractViz total={operandA} remove={operandB} count={count} answer={answer} done={done} />
		);
	}

	if (type === "hp-gap") {
		return <GapViz total={operandA} known={operandB} count={count} answer={answer} done={done} />;
	}

	return null;
}

/** Addition visualization: two groups of stars with numbers underneath. */
function StarCountViz({
	operandA,
	operandB,
	count,
	done,
}: { operandA: number; operandB: number; count: number; done: boolean }) {
	const totalStars = operandA + operandB;

	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
			{/* Problem equation — solved when done */}
			<div
				style={{
					fontSize: "1.5rem",
					fontWeight: 700,
					color: "var(--color-text)",
				}}
			>
				{operandA} + {operandB} ={" "}
				<span style={{ color: done ? "var(--color-correct)" : "var(--color-text-muted)" }}>
					{done ? totalStars : "?"}
				</span>
			</div>

			{/* Star groups with numbers under each star */}
			<div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
				<div style={{ display: "flex", gap: 4 }}>
					{Array.from({ length: operandA }, (_, i) => {
						const starNum = i + 1;
						const lit = starNum <= count;
						return (
							<div
								key={`a-${i}`}
								style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
							>
								<span
									style={{
										fontSize: "1.25rem",
										opacity: lit ? 1 : 0.3,
										transition: "opacity 0.2s",
									}}
								>
									⭐
								</span>
								<span
									style={{
										fontSize: "0.75rem",
										fontWeight: 700,
										color: lit ? "var(--color-accent)" : "transparent",
										transition: "color 0.2s",
									}}
								>
									{starNum}
								</span>
							</div>
						);
					})}
				</div>
				<span style={{ color: "var(--color-text-muted)", fontSize: "1.25rem", marginTop: 2 }}>
					+
				</span>
				<div style={{ display: "flex", gap: 4 }}>
					{Array.from({ length: operandB }, (_, i) => {
						const starNum = operandA + i + 1;
						const lit = starNum <= count;
						return (
							<div
								key={`b-${i}`}
								style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
							>
								<span
									style={{
										fontSize: "1.25rem",
										opacity: lit ? 1 : 0.3,
										transition: "opacity 0.2s",
									}}
								>
									⭐
								</span>
								<span
									style={{
										fontSize: "0.75rem",
										fontWeight: 700,
										color: lit ? "var(--color-accent)" : "transparent",
										transition: "color 0.2s",
									}}
								>
									{starNum}
								</span>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

/** Subtraction visualization: segments fade out, count remainder. */
function SubtractViz({
	total,
	remove,
	count,
	answer,
	done,
}: { total: number; remove: number; count: number; answer: number; done: boolean }) {
	const dimmed = useMemo(() => {
		const d: number[] = [];
		for (let i = 0; i < Math.min(count, remove); i++) {
			d.push(total - 1 - i);
		}
		return d;
	}, [count, remove, total]);

	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
			<div style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
				{total} - {remove} = ?
			</div>
			<SegmentedHPBar total={total} dimmed={dimmed} />
			<div
				style={{
					fontSize: "2rem",
					fontWeight: 700,
					color: done ? "var(--color-accent)" : "var(--color-text)",
				}}
			>
				{done ? `= ${answer}` : count > 0 ? `${total - Math.min(count, remove)} remaining` : ""}
			</div>
		</div>
	);
}

/** Missing addend visualization: gap in bar, count the gap. */
function GapViz({
	total,
	known,
	count,
	answer,
	done,
}: { total: number; known: number; count: number; answer: number; done: boolean }) {
	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
			<div style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
				? + {known} = {total}
			</div>
			<SegmentedHPBar
				total={total}
				gapStart={0}
				gapEnd={answer}
				highlighted={Array.from({ length: Math.min(count, answer) }, (_, i) => i)}
			/>
			<div
				style={{
					fontSize: "2rem",
					fontWeight: 700,
					color: done ? "var(--color-accent)" : "var(--color-text)",
				}}
			>
				{done ? `? = ${answer}` : count > 0 ? count : ""}
			</div>
		</div>
	);
}
