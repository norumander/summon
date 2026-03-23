/**
 * MathVisualization — animated counting for tutorial phases.
 *
 * Three modes:
 * - star-count: two groups of stars merge, counter counts up (addition)
 * - hp-subtract: segmented bar, segments fade out, count remainder (subtraction)
 * - hp-gap: segmented bar with gap, count the gap (missing addend)
 *
 * Respects prefers-reduced-motion: static layout with final count.
 */

import { useEffect, useMemo, useState } from "react";
import { SegmentedHPBar } from "./SegmentedHPBar.js";

export interface MathVisualizationProps {
	type: "star-count" | "hp-subtract" | "hp-gap";
	operandA: number;
	operandB: number;
	answer: number;
	speed: "slow" | "normal" | "fast";
	onComplete: () => void;
}

const SPEED_MS: Record<string, number> = {
	slow: 500,
	normal: 350,
	fast: 200,
};

export function MathVisualization({
	type,
	operandA,
	operandB,
	answer,
	speed,
	onComplete,
}: MathVisualizationProps) {
	const stepMs = SPEED_MS[speed] ?? 350;
	const [count, setCount] = useState(0);
	const [phase, setPhase] = useState<"counting" | "done">("counting");
	const [prefersReduced] = useState(() =>
		typeof window !== "undefined"
			? window.matchMedia("(prefers-reduced-motion: reduce)").matches
			: false,
	);

	// Reduced motion: show final state immediately
	useEffect(() => {
		if (prefersReduced) {
			setCount(answer);
			setPhase("done");
			const timer = setTimeout(onComplete, 500);
			return () => clearTimeout(timer);
		}
	}, [prefersReduced, answer, onComplete]);

	// Animated counting
	useEffect(() => {
		if (prefersReduced) return;
		if (phase !== "counting") return;

		const target = answer;
		if (count >= target) {
			setPhase("done");
			const timer = setTimeout(onComplete, stepMs * 2);
			return () => clearTimeout(timer);
		}

		const timer = setTimeout(() => setCount((c) => c + 1), stepMs);
		return () => clearTimeout(timer);
	}, [count, answer, phase, stepMs, prefersReduced, onComplete]);

	if (type === "star-count") {
		return (
			<StarCountViz operandA={operandA} operandB={operandB} count={count} done={phase === "done"} />
		);
	}

	if (type === "hp-subtract") {
		return (
			<SubtractViz
				total={operandA}
				remove={operandB}
				count={count}
				answer={answer}
				done={phase === "done"}
			/>
		);
	}

	if (type === "hp-gap") {
		return (
			<GapViz
				total={operandA}
				known={operandB}
				count={count}
				answer={answer}
				done={phase === "done"}
			/>
		);
	}

	return null;
}

/** Addition visualization: two groups of stars merge and count. */
function StarCountViz({
	operandA,
	operandB,
	count,
	done,
}: { operandA: number; operandB: number; count: number; done: boolean }) {
	const totalStars = operandA + operandB;

	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
			{/* Star groups */}
			<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
				<div style={{ display: "flex", gap: 2 }}>
					{Array.from({ length: operandA }, (_, i) => (
						<span
							key={`a-${i}`}
							style={{
								fontSize: "1.25rem",
								opacity: i < count ? 1 : 0.3,
								transition: "opacity 0.2s",
							}}
						>
							⭐
						</span>
					))}
				</div>
				<span style={{ color: "var(--color-text-muted)", fontSize: "1.25rem" }}>+</span>
				<div style={{ display: "flex", gap: 2 }}>
					{Array.from({ length: operandB }, (_, i) => (
						<span
							key={`b-${i}`}
							style={{
								fontSize: "1.25rem",
								opacity: operandA + i < count ? 1 : 0.3,
								transition: "opacity 0.2s",
							}}
						>
							⭐
						</span>
					))}
				</div>
			</div>

			{/* Counter */}
			<div
				style={{
					fontSize: "2rem",
					fontWeight: 700,
					color: done ? "var(--color-accent)" : "var(--color-text)",
					transition: "color 0.3s",
				}}
			>
				{count > 0 ? count : ""}
				{done && (
					<span style={{ color: "var(--color-correct)", marginLeft: 8 }}>= {totalStars}</span>
				)}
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
	// Highlight the segments being removed, dim them as count progresses
	const dimmed = useMemo(() => {
		const d: number[] = [];
		for (let i = 0; i < Math.min(count, remove); i++) {
			d.push(total - 1 - i); // Remove from the end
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
