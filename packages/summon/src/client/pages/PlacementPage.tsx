import { useCallback, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
	PROBLEMS_PER_TIER,
	createPlacementTest,
	generatePlacementProblem,
	getPlacementResults,
	submitPlacementAnswer,
	type PlacementTestState,
} from "../../engine/placement-test.js";
import { Tier } from "../../shared/index.js";
import { useGameStore } from "../state/game-store.js";

const TIER_LABELS: Record<number, string> = {
	[Tier.ADDITION_BASIC]: "Addition: Sums to 10",
	[Tier.ADDITION_ADVANCED]: "Addition: Sums to 18",
	[Tier.MISSING_ADDEND]: "Missing Numbers",
	[Tier.SUBTRACTION_BASIC]: "Subtraction: Differences to 10",
	[Tier.SUBTRACTION_ADVANCED]: "Subtraction: Larger Numbers",
	[Tier.MIXED]: "Mixed Operations",
};

const TIER_ORDER = [
	Tier.ADDITION_BASIC,
	Tier.ADDITION_ADVANCED,
	Tier.MISSING_ADDEND,
	Tier.SUBTRACTION_BASIC,
	Tier.SUBTRACTION_ADVANCED,
	Tier.MIXED,
];

type Phase = "testing" | "feedback" | "results";

export function PlacementPage() {
	const navigate = useNavigate();
	const initialState = createPlacementTest();
	const [testState, setTestState] = useState<PlacementTestState>(initialState);
	const [currentProblem, setCurrentProblem] = useState(() =>
		generatePlacementProblem(initialState),
	);
	const [inputValue, setInputValue] = useState("");
	const [phase, setPhase] = useState<Phase>("testing");
	const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	const handleSubmit = useCallback(
		(e?: FormEvent) => {
			e?.preventDefault();
			if (phase !== "testing" || inputValue.length === 0) return;

			const answer = Number.parseInt(inputValue, 10);
			const isCorrect = answer === currentProblem.correctAnswer;
			setLastCorrect(isCorrect);
			setPhase("feedback");

			const newState = submitPlacementAnswer(
				testState,
				currentProblem,
				answer,
			);
			setTestState(newState);

			setTimeout(() => {
				if (newState.isComplete) {
					const results = getPlacementResults(newState);
					if (results.passedTiers.length > 0) {
						useGameStore
							.getState()
							.seedPlacementMastery(results.passedTiers);
					}
					setPhase("results");
				} else {
					const nextProblem = generatePlacementProblem(newState);
					setCurrentProblem(nextProblem);
					setInputValue("");
					setLastCorrect(null);
					setPhase("testing");
					setTimeout(() => inputRef.current?.focus(), 50);
				}
			}, 600);
		},
		[phase, inputValue, currentProblem, testState],
	);

	// ─── Results screen ───
	if (phase === "results") {
		const results = getPlacementResults(testState);
		const allPassed = results.passedTiers.length === 6;

		return (
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					height: "100vh",
					gap: "var(--space-lg)",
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
					{results.passedTiers.length > 0
						? "Great job!"
						: "This is where your adventure begins!"}
				</h1>

				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: "var(--space-sm)",
						minWidth: 280,
					}}
				>
					{TIER_ORDER.map((tier) => {
						const passed = testState.results.get(tier);
						const tested = passed !== undefined;
						return (
							<div
								key={tier}
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									padding: "var(--space-sm) var(--space-md)",
									borderRadius: "var(--radius-sm)",
									background: tested
										? passed
											? "rgba(64, 192, 96, 0.1)"
											: "rgba(224, 64, 64, 0.1)"
										: "transparent",
									opacity: tested ? 1 : 0.3,
								}}
							>
								<span style={{ color: "var(--color-text)" }}>
									{TIER_LABELS[tier]}
								</span>
								<span style={{ fontSize: "1.25rem" }}>
									{tested ? (passed ? "✓" : "✗") : "—"}
								</span>
							</div>
						);
					})}
				</div>

				{results.passedTiers.length > 0 && (
					<p
						style={{
							color: "var(--color-text-muted)",
							textAlign: "center",
						}}
					>
						{allPassed
							? "You've unlocked all ascensions!"
							: `You've unlocked up to Ascension ${results.passedTiers.length + 1}!`}
					</p>
				)}

				<button
					type="button"
					onClick={() => navigate("/home")}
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
					Start Playing
				</button>
			</div>
		);
	}

	// ─── Testing screen ───
	const tierIndex = TIER_ORDER.indexOf(testState.currentTier);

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
			{/* Progress bar */}
			<div style={{ width: 320 }}>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						marginBottom: "var(--space-xs)",
					}}
				>
					<span
						style={{
							fontSize: "var(--font-size-small)",
							color: "var(--color-text-muted)",
						}}
					>
						{TIER_LABELS[testState.currentTier]}
					</span>
					<span
						style={{
							fontSize: "var(--font-size-small)",
							color: "var(--color-text-muted)",
						}}
					>
						Problem {testState.problemIndex + 1} of {PROBLEMS_PER_TIER}
					</span>
				</div>
				<div style={{ display: "flex", gap: 4 }}>
					{TIER_ORDER.map((tier, i) => (
						<div
							key={tier}
							style={{
								flex: 1,
								height: 6,
								borderRadius: 3,
								background:
									i < tierIndex
										? "var(--color-correct)"
										: i === tierIndex
											? "var(--color-accent)"
											: "var(--color-bg-surface)",
							}}
						/>
					))}
				</div>
			</div>

			{/* Problem display */}
			<div
				style={{
					fontSize: "var(--font-size-problem, 3rem)",
					fontWeight: 700,
					fontFamily: "var(--font-mono)",
					letterSpacing: "0.05em",
					textAlign: "center",
					minHeight: 80,
				}}
			>
				{phase === "feedback" ? (
					<span
						style={{
							color: lastCorrect
								? "var(--color-correct)"
								: "var(--color-incorrect)",
						}}
					>
						{lastCorrect ? "✓" : "✗"}
					</span>
				) : (
					currentProblem.problemText
				)}
			</div>

			{/* Input */}
			<form
				onSubmit={handleSubmit}
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: "var(--space-md)",
				}}
			>
				<input
					ref={inputRef}
					type="text"
					inputMode="numeric"
					pattern="[0-9]*"
					value={inputValue}
					onChange={(e) => {
						const cleaned = e.target.value
							.replace(/[^0-9]/g, "")
							.slice(0, 3);
						setInputValue(cleaned);
					}}
					onKeyDown={(e) => {
						if (
							e.key !== "Backspace" &&
							e.key !== "Tab" &&
							e.key !== "Enter" &&
							!/[0-9]/.test(e.key)
						) {
							e.preventDefault();
						}
					}}
					disabled={phase !== "testing"}
					maxLength={3}
					autoFocus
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

				<button
					type="submit"
					disabled={phase !== "testing" || inputValue.length === 0}
					style={{
						padding: "var(--space-md) var(--space-xl)",
						fontSize: "1.25rem",
						fontWeight: 700,
						borderRadius: "var(--radius-md)",
						background:
							inputValue.length > 0
								? "var(--color-accent)"
								: "var(--color-bg)",
						color:
							inputValue.length > 0
								? "var(--color-bg)"
								: "var(--color-text-muted)",
						border: "2px solid var(--color-accent)",
						cursor: inputValue.length > 0 ? "pointer" : "default",
					}}
				>
					Submit
				</button>
			</form>
		</div>
	);
}
