/**
 * Answer Input Overlay (TASK-023, STORY-006)
 *
 * DI-2: No multiple choice. No hint. No skip. Single text input.
 * DI-6: No visible timer.
 *
 * - Card animates to center (150ms), background dims to 40%
 * - Problem displayed ≥48px
 * - Single numeric input, auto-focused, numeric keypad on mobile
 * - Submit via Enter or submit button
 * - Input: digits 0–9 only, max 3 characters
 * - No cancel — answer must be submitted
 * - Timeout silent (45s default, 60s Tier 3)
 */

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { TIER_CONFIGS, type Tier } from "../../../shared/index.js";
import { useNarration } from "../../hooks/use-narration.js";
import { useGameStore } from "../../state/game-store.js";

interface AnswerOverlayProps {
	onSubmit: (
		answer: number | null,
		responseTimeMs: number,
		hadInputActivity: boolean,
		wasTimeout: boolean,
	) => void;
	/** Optional scaffold content rendered above the problem (tutorial Lead phase). */
	scaffold?: React.ReactNode;
}

export function AnswerOverlay({ onSubmit, scaffold }: AnswerOverlayProps) {
	const narration = useNarration();
	const currentProblem = useGameStore((s) => s.currentProblem);
	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);
	const currentTier = useGameStore((s) => s.currentTier);
	const [inputValue, setInputValue] = useState("");
	const [hadActivity, setHadActivity] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const startTimeRef = useRef<number>(0);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const tierConfig = TIER_CONFIGS[currentTier as Tier];
	const timeoutMs = (tierConfig?.timeoutSeconds ?? 45) * 1000;

	// Auto-focus and start timer when overlay opens
	useEffect(() => {
		if (answerOverlayOpen && currentProblem) {
			setInputValue("");
			setHadActivity(false);
			startTimeRef.current = Date.now();

			// Read problem aloud
			const isSub = currentProblem.operationType?.includes("SUB");
			const isMissing = currentProblem.operationType === "MISSING_ADDEND";
			const op = isSub ? "minus" : "plus";
			const clipId = isMissing
				? `problems/what_${op}_${currentProblem.operandB}_equals_${currentProblem.operandA + currentProblem.operandB}`
				: `problems/${currentProblem.operandA}_${op}_${currentProblem.operandB}`;
			narration.play(`/audio/${clipId}.mp3`).catch(() => {});

			// Focus after a brief delay for animation
			const focusTimer = setTimeout(() => {
				inputRef.current?.focus();
			}, 160);

			// Silent timeout (DI-6: no visible timer)
			timeoutRef.current = setTimeout(() => {
				const elapsed = Date.now() - startTimeRef.current;
				onSubmit(null, elapsed, hadActivity, true);
			}, timeoutMs);

			return () => {
				clearTimeout(focusTimer);
				if (timeoutRef.current) clearTimeout(timeoutRef.current);
			};
		}
	}, [answerOverlayOpen, currentProblem, timeoutMs, onSubmit, hadActivity]);

	const handleInput = useCallback((value: string) => {
		// Digits only, max 3 characters
		const cleaned = value.replace(/[^0-9]/g, "").slice(0, 3);
		setInputValue(cleaned);
		if (cleaned.length > 0) setHadActivity(true);
	}, []);

	const handleSubmit = useCallback(
		(e?: FormEvent) => {
			e?.preventDefault();
			if (!currentProblem) return;

			narration.stop();
			if (timeoutRef.current) clearTimeout(timeoutRef.current);

			const elapsed = Date.now() - startTimeRef.current;
			const answer = inputValue.length > 0 ? Number.parseInt(inputValue, 10) : null;
			onSubmit(answer, elapsed, hadActivity, false);
		},
		[currentProblem, inputValue, hadActivity, onSubmit],
	);

	if (!answerOverlayOpen || !currentProblem) return null;

	// Format problem text for display
	const problemDisplay = currentProblem.problemText;

	return (
		<div
			style={{
				position: "absolute",
				inset: 0,
				background: "rgba(0, 0, 0, 0.6)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				zIndex: 100,
			}}
		>
			<form
				onSubmit={handleSubmit}
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: "var(--space-lg)",
					padding: "var(--space-xl)",
					background: "var(--color-bg-surface)",
					borderRadius: "var(--radius-lg)",
					minWidth: 300,
				}}
			>
				{/* Tutorial scaffold (Lead phase counting animation) */}
				{scaffold && <div style={{ marginBottom: "var(--space-md)" }}>{scaffold}</div>}

				{/* Problem display — ≥48px per PRD */}
				<div
					style={{
						fontSize: "var(--font-size-problem)",
						fontWeight: 700,
						fontFamily: "var(--font-mono)",
						letterSpacing: "0.05em",
						textAlign: "center",
					}}
				>
					{problemDisplay}
				</div>

				{/* Answer input — single field, numeric, auto-focused */}
				<input
					ref={inputRef}
					type="text"
					inputMode="numeric"
					pattern="[0-9]*"
					value={inputValue}
					onChange={(e) => handleInput(e.target.value)}
					onKeyDown={(e) => {
						if (
							e.key !== "Backspace" &&
							e.key !== "Tab" &&
							e.key !== "Enter" &&
							!/[0-9]/.test(e.key)
						) {
							e.preventDefault();
						}
						setHadActivity(true);
					}}
					maxLength={3}
					autoComplete="off"
					aria-label="Your answer"
					style={{
						width: 120,
						padding: "var(--space-md)",
						fontSize: "2rem",
						fontWeight: 700,
						textAlign: "center",
						borderRadius: "var(--radius-md)",
						border: "2px solid var(--color-text-muted)",
						background: "var(--color-bg)",
						color: "var(--color-text)",
						fontFamily: "var(--font-mono)",
					}}
				/>

				{/* Submit button */}
				<button
					type="submit"
					disabled={inputValue.length === 0}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background: inputValue.length > 0 ? "var(--color-accent)" : "var(--color-bg)",
						color: inputValue.length > 0 ? "var(--color-bg)" : "var(--color-text-muted)",
						border: "2px solid var(--color-accent)",
						transition: "background var(--duration-fast), color var(--duration-fast)",
					}}
				>
					Submit
				</button>

				{/* No cancel, no hint, no skip — DI-2 */}
			</form>
		</div>
	);
}
