# Placement Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an optional placement test after onboarding that lets new students skip ahead to their skill level by testing through Tiers 1-6.

**Architecture:** A pure TypeScript engine module (`placement-test.ts`) drives the test state machine. A new React page (`PlacementPage.tsx`) renders the clean assessment UI. A choice screen (`PlacementOfferPage.tsx`) routes to either the test or home. The store gets a `seedPlacementMastery` action to mark passed tiers as mastered and unlock corresponding ascensions.

**Tech Stack:** TypeScript, React, Zustand, Vitest

**Spec:** `docs/superpowers/specs/2026-03-26-placement-test-design.md`

---

## File Map

### New Files

| File | Responsibility |
|------|---------------|
| `src/engine/placement-test.ts` | Test state machine: create, generate problem, submit answer, get results |
| `src/engine/placement-test.test.ts` | Tests for all placement scenarios |
| `src/client/pages/PlacementOfferPage.tsx` | "Skip ahead?" choice screen after onboarding |
| `src/client/pages/PlacementPage.tsx` | Placement test UI with progress bar |

### Modified Files

| File | Changes |
|------|---------|
| `src/client/pages/OnboardingPage.tsx` | Navigate to `/placement-offer` instead of `/home` |
| `src/client/state/game-store.ts` | Add `seedPlacementMastery(passedTiers)` and `resetPlacement()` actions |
| `src/client/pages/HomePage.tsx` | Add "Retake Placement Test" button (demo flag only) |
| `src/client/App.tsx` | Add `/placement-offer` and `/placement` routes |

All paths below are relative to `packages/summon/`.

---

## Task 1: Placement Test Engine

The pure TypeScript state machine. No React, no store — just functions that take state in and return state out.

**Files:**
- Create: `src/engine/placement-test.ts`
- Test: `src/engine/placement-test.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
// src/engine/placement-test.test.ts
import { describe, expect, it } from "vitest";
import {
	createPlacementTest,
	generatePlacementProblem,
	submitPlacementAnswer,
	getPlacementResults,
	PROBLEMS_PER_TIER,
	PASS_THRESHOLD,
} from "./placement-test.js";
import { Tier } from "../shared/index.js";

describe("placement-test", () => {
	it("initializes at Tier 1 with clean state", () => {
		const state = createPlacementTest();
		expect(state.currentTier).toBe(Tier.ADDITION_BASIC);
		expect(state.problemIndex).toBe(0);
		expect(state.correctCount).toBe(0);
		expect(state.isComplete).toBe(false);
		expect(state.results.size).toBe(0);
	});

	it("generates a problem for the current tier", () => {
		const state = createPlacementTest();
		const problem = generatePlacementProblem(state);
		expect(problem.tier).toBe(Tier.ADDITION_BASIC);
		expect(problem.correctAnswer).toBeGreaterThanOrEqual(0);
	});

	it("does not repeat problems within a tier", () => {
		let state = createPlacementTest();
		const ids = new Set<string>();
		for (let i = 0; i < PROBLEMS_PER_TIER; i++) {
			const problem = generatePlacementProblem(state);
			expect(ids.has(problem.problemId)).toBe(false);
			ids.add(problem.problemId);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer);
		}
	});

	it("advances to next tier when passing (3/4 correct)", () => {
		let state = createPlacementTest();
		// Answer 3 correct, 1 wrong for Tier 1
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			const answer = i < 3 ? problem.correctAnswer : problem.correctAnswer + 1;
			state = submitPlacementAnswer(state, problem, answer);
		}

		expect(state.results.get(Tier.ADDITION_BASIC)).toBe(true);
		expect(state.currentTier).toBe(Tier.ADDITION_ADVANCED);
		expect(state.problemIndex).toBe(0);
		expect(state.correctCount).toBe(0);
		expect(state.isComplete).toBe(false);
	});

	it("stops when failing a tier (2/4 correct)", () => {
		let state = createPlacementTest();
		// Answer 2 correct, 2 wrong for Tier 1
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			const answer = i < 2 ? problem.correctAnswer : problem.correctAnswer + 1;
			state = submitPlacementAnswer(state, problem, answer);
		}

		expect(state.results.get(Tier.ADDITION_BASIC)).toBe(false);
		expect(state.isComplete).toBe(true);
	});

	it("completes after passing all 6 tiers", () => {
		let state = createPlacementTest();
		// Pass all tiers: always answer correctly
		for (let tier = 1; tier <= 6; tier++) {
			for (let i = 0; i < PROBLEMS_PER_TIER; i++) {
				const problem = generatePlacementProblem(state);
				state = submitPlacementAnswer(state, problem, problem.correctAnswer);
			}
		}

		expect(state.isComplete).toBe(true);
		expect(state.results.size).toBe(6);
		for (const passed of state.results.values()) {
			expect(passed).toBe(true);
		}
	});

	it("getPlacementResults returns correct passed tiers", () => {
		let state = createPlacementTest();
		// Pass Tier 1, fail Tier 2
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer);
		}
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer + 1);
		}

		const results = getPlacementResults(state);
		expect(results.passedTiers).toEqual([Tier.ADDITION_BASIC]);
		expect(results.highestTierPassed).toBe(Tier.ADDITION_BASIC);
	});

	it("getPlacementResults returns empty when failing Tier 1", () => {
		let state = createPlacementTest();
		for (let i = 0; i < 4; i++) {
			const problem = generatePlacementProblem(state);
			state = submitPlacementAnswer(state, problem, problem.correctAnswer + 1);
		}

		const results = getPlacementResults(state);
		expect(results.passedTiers).toEqual([]);
		expect(results.highestTierPassed).toBeNull();
	});

	it("constants are correct", () => {
		expect(PROBLEMS_PER_TIER).toBe(4);
		expect(PASS_THRESHOLD).toBe(3);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx pnpm --filter summon test -- src/engine/placement-test.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the implementation**

```ts
// src/engine/placement-test.ts
import { type Problem, Tier, TIER_CONFIGS, type OperationType, type AnswerPosition } from "../shared/index.js";

export const PROBLEMS_PER_TIER = 4;
export const PASS_THRESHOLD = 3;

const TIER_ORDER: Tier[] = [
	Tier.ADDITION_BASIC,
	Tier.ADDITION_ADVANCED,
	Tier.MISSING_ADDEND,
	Tier.SUBTRACTION_BASIC,
	Tier.SUBTRACTION_ADVANCED,
	Tier.MIXED,
];

export interface PlacementTestState {
	currentTier: Tier;
	problemIndex: number;
	correctCount: number;
	results: Map<Tier, boolean>;
	isComplete: boolean;
	usedProblemIds: Set<string>;
}

export interface PlacementResults {
	passedTiers: Tier[];
	highestTierPassed: Tier | null;
}

export function createPlacementTest(): PlacementTestState {
	return {
		currentTier: Tier.ADDITION_BASIC,
		problemIndex: 0,
		correctCount: 0,
		results: new Map(),
		isComplete: false,
		usedProblemIds: new Set(),
	};
}

/**
 * Generate a problem for the current placement tier.
 * Simplified version of the full problem generator — no EC, no SRS, no draw priority.
 */
export function generatePlacementProblem(state: PlacementTestState): Problem {
	const config = TIER_CONFIGS[state.currentTier];
	let operandA: number;
	let operandB: number;
	let correctAnswer: number;
	let problemId: string;

	// Generate until we get a non-duplicate
	let attempts = 0;
	do {
		operandA = randInt(config.minOperandA, config.maxOperandA);
		operandB = randInt(config.minOperandB, config.maxOperandB);

		// Enforce tier-specific constraints
		switch (state.currentTier) {
			case Tier.ADDITION_BASIC:
				// Sum must be ≤ 10
				if (operandA + operandB > 10) {
					operandB = randInt(config.minOperandB, Math.max(config.minOperandB, 10 - operandA));
				}
				correctAnswer = operandA + operandB;
				break;
			case Tier.ADDITION_ADVANCED:
				// Sum must be 11-18
				if (operandA + operandB < 11) {
					operandB = randInt(Math.max(config.minOperandB, 11 - operandA), config.maxOperandB);
				}
				if (operandA + operandB > 18) {
					operandB = randInt(config.minOperandB, Math.max(config.minOperandB, 18 - operandA));
				}
				correctAnswer = operandA + operandB;
				break;
			case Tier.MISSING_ADDEND:
				// ? + B = total, total ≤ 20, A is the answer
				if (operandA + operandB > 20) {
					operandB = randInt(config.minOperandB, Math.max(config.minOperandB, 20 - operandA));
				}
				correctAnswer = operandA; // The missing addend
				break;
			case Tier.SUBTRACTION_BASIC:
				// A - B, ensure A >= B, result ≤ 10
				if (operandA < operandB) [operandA, operandB] = [operandB, operandA];
				if (operandA - operandB > 10) operandB = operandA - randInt(1, 10);
				correctAnswer = operandA - operandB;
				break;
			case Tier.SUBTRACTION_ADVANCED:
				// A - B, larger values
				operandA = randInt(11, 18);
				operandB = randInt(config.minOperandB, Math.min(config.maxOperandB, operandA - 2));
				correctAnswer = operandA - operandB;
				break;
			case Tier.MIXED: {
				// Random add or subtract
				const isAdd = Math.random() < 0.5;
				if (isAdd) {
					correctAnswer = operandA + operandB;
				} else {
					if (operandA < operandB) [operandA, operandB] = [operandB, operandA];
					correctAnswer = operandA - operandB;
				}
				break;
			}
			default:
				correctAnswer = operandA + operandB;
		}

		problemId = `placement-${state.currentTier}-${operandA}-${operandB}`;
		attempts++;
	} while (state.usedProblemIds.has(problemId) && attempts < 50);

	const isSub = state.currentTier === Tier.SUBTRACTION_BASIC ||
		state.currentTier === Tier.SUBTRACTION_ADVANCED;
	const isMixed = state.currentTier === Tier.MIXED;
	const isMissing = state.currentTier === Tier.MISSING_ADDEND;

	let problemText: string;
	if (isMissing) {
		problemText = `? + ${operandB} = ${operandA + operandB}`;
	} else if (isSub || (isMixed && correctAnswer === operandA - operandB)) {
		problemText = `${operandA} - ${operandB}`;
	} else {
		problemText = `${operandA} + ${operandB}`;
	}

	return {
		problemId,
		problemText,
		operationType: config.operationType as OperationType,
		tier: state.currentTier,
		operandA,
		operandB,
		answerPosition: config.answerPosition as AnswerPosition,
		correctAnswer,
	};
}

/**
 * Submit an answer and advance the placement test state.
 */
export function submitPlacementAnswer(
	state: PlacementTestState,
	problem: Problem,
	answer: number | null,
): PlacementTestState {
	if (state.isComplete) return state;

	const isCorrect = answer === problem.correctAnswer;
	const newCorrectCount = state.correctCount + (isCorrect ? 1 : 0);
	const newProblemIndex = state.problemIndex + 1;
	const newUsedIds = new Set(state.usedProblemIds);
	newUsedIds.add(problem.problemId);

	// Tier not yet complete
	if (newProblemIndex < PROBLEMS_PER_TIER) {
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			usedProblemIds: newUsedIds,
		};
	}

	// Tier complete — evaluate
	const passed = newCorrectCount >= PASS_THRESHOLD;
	const newResults = new Map(state.results);
	newResults.set(state.currentTier, passed);

	if (!passed) {
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			results: newResults,
			isComplete: true,
			usedProblemIds: newUsedIds,
		};
	}

	// Passed — advance to next tier or complete
	const currentIndex = TIER_ORDER.indexOf(state.currentTier);
	if (currentIndex >= TIER_ORDER.length - 1) {
		// Passed all tiers
		return {
			...state,
			problemIndex: newProblemIndex,
			correctCount: newCorrectCount,
			results: newResults,
			isComplete: true,
			usedProblemIds: newUsedIds,
		};
	}

	// Advance to next tier
	return {
		currentTier: TIER_ORDER[currentIndex + 1],
		problemIndex: 0,
		correctCount: 0,
		results: newResults,
		isComplete: false,
		usedProblemIds: new Set(), // Reset per tier
	};
}

/**
 * Get the final placement results.
 */
export function getPlacementResults(state: PlacementTestState): PlacementResults {
	const passedTiers: Tier[] = [];
	for (const tier of TIER_ORDER) {
		if (state.results.get(tier) === true) {
			passedTiers.push(tier);
		} else {
			break; // Stop at first non-passed tier
		}
	}

	return {
		passedTiers,
		highestTierPassed: passedTiers.length > 0 ? passedTiers[passedTiers.length - 1] : null,
	};
}

function randInt(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx pnpm --filter summon test -- src/engine/placement-test.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/engine/placement-test.ts packages/summon/src/engine/placement-test.test.ts
git commit -m "feat: placement test engine — adaptive staircase through Tiers 1-6"
```

---

## Task 2: Store Actions for Mastery Seeding

Add `seedPlacementMastery` and `resetPlacement` actions to the game store.

**Files:**
- Modify: `src/client/state/game-store.ts`
- Test: `src/client/state/game-store.test.ts` (new file — focused on placement actions)

- [ ] **Step 1: Write the failing test**

```ts
// src/client/state/game-store.test.ts
import { describe, expect, it, beforeEach } from "vitest";
import { useGameStore } from "./game-store.js";
import { Tier } from "../../shared/index.js";

describe("game-store placement actions", () => {
	beforeEach(() => {
		// Reset store to initial state
		useGameStore.setState({
			progress: {
				studentId: "test-student",
				tierMastery: {},
				currentActiveTier: Tier.ADDITION_BASIC,
				totalProblemsAttempted: 0,
				totalSessions: 0,
				updatedAt: new Date().toISOString(),
			},
			clearedAscensionIds: [],
		});
	});

	it("seedPlacementMastery marks passed tiers as mastered", () => {
		useGameStore.getState().seedPlacementMastery([
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
		]);

		const progress = useGameStore.getState().progress!;
		const t1 = progress.tierMastery[Tier.ADDITION_BASIC];
		const t2 = progress.tierMastery[Tier.ADDITION_ADVANCED];
		const t3 = progress.tierMastery[Tier.MISSING_ADDEND];

		expect(t1?.isMastered).toBe(true);
		expect(t1?.accuracyWindow).toHaveLength(20);
		expect(t1?.accuracyWindow.every(Boolean)).toBe(true);

		expect(t2?.isMastered).toBe(true);
		expect(t2?.accuracyWindow).toHaveLength(20);

		expect(t3).toBeUndefined();
	});

	it("seedPlacementMastery sets currentActiveTier to tier after highest passed", () => {
		useGameStore.getState().seedPlacementMastery([
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
			Tier.MISSING_ADDEND,
		]);

		const progress = useGameStore.getState().progress!;
		expect(progress.currentActiveTier).toBe(Tier.SUBTRACTION_BASIC);
	});

	it("seedPlacementMastery unlocks corresponding ascensions", () => {
		useGameStore.getState().seedPlacementMastery([
			Tier.ADDITION_BASIC,
			Tier.ADDITION_ADVANCED,
		]);

		const cleared = useGameStore.getState().clearedAscensionIds;
		expect(cleared).toContain(1); // Ascension 1 = Tier 1
		expect(cleared).toContain(2); // Ascension 2 = Tier 2
		expect(cleared).not.toContain(3);
	});

	it("resetPlacement clears mastery and ascension state", () => {
		useGameStore.getState().seedPlacementMastery([
			Tier.ADDITION_BASIC,
		]);
		expect(useGameStore.getState().clearedAscensionIds.length).toBeGreaterThan(0);

		useGameStore.getState().resetPlacement();

		const progress = useGameStore.getState().progress!;
		expect(progress.tierMastery).toEqual({});
		expect(progress.currentActiveTier).toBe(Tier.ADDITION_BASIC);
		expect(useGameStore.getState().clearedAscensionIds).toEqual([]);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/state/game-store.test.ts`
Expected: FAIL — `seedPlacementMastery` is not a function

- [ ] **Step 3: Add the actions to game-store.ts**

Add these two actions to the Zustand store. Find the actions section and add:

```ts
// Inside the store creation, add to the actions:

seedPlacementMastery(passedTiers: Tier[]) {
	const state = get();
	if (!state.progress) return;

	const newMastery = { ...state.progress.tierMastery };
	const syntheticWindow = Array(20).fill(true) as boolean[];

	for (const tier of passedTiers) {
		newMastery[tier] = {
			accuracyWindow: [...syntheticWindow],
			isMastered: true,
			masteredAt: new Date().toISOString(),
			regressionFlag: false,
		};
	}

	// Set active tier to the one after the highest passed
	const TIER_ORDER = [
		Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND,
		Tier.SUBTRACTION_BASIC, Tier.SUBTRACTION_ADVANCED, Tier.MIXED,
	];
	const highestPassedIndex = Math.max(...passedTiers.map((t) => TIER_ORDER.indexOf(t)));
	const nextTier = TIER_ORDER[highestPassedIndex + 1] ?? TIER_ORDER[highestPassedIndex];

	// Unlock ascensions: tier N = ascension N
	const ascensionIds = passedTiers.map((t) => Number(t));
	const newCleared = [...new Set([...state.clearedAscensionIds, ...ascensionIds])];

	set({
		progress: {
			...state.progress,
			tierMastery: newMastery,
			currentActiveTier: nextTier,
		},
		clearedAscensionIds: newCleared,
	});
},

resetPlacement() {
	const state = get();
	if (!state.progress) return;

	set({
		progress: {
			...state.progress,
			tierMastery: {},
			currentActiveTier: Tier.ADDITION_BASIC,
		},
		clearedAscensionIds: [],
	});
},
```

Also add to the `GameStoreActions` interface:

```ts
seedPlacementMastery: (passedTiers: Tier[]) => void;
resetPlacement: () => void;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx pnpm --filter summon test -- src/client/state/game-store.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Run full test suite**

Run: `npx pnpm --filter summon test`
Expected: All existing tests still pass

- [ ] **Step 6: Commit**

```bash
git add packages/summon/src/client/state/game-store.ts packages/summon/src/client/state/game-store.test.ts
git commit -m "feat: seedPlacementMastery and resetPlacement store actions"
```

---

## Task 3: Placement Offer Page

The "Want to skip ahead?" choice screen shown after onboarding.

**Files:**
- Create: `src/client/pages/PlacementOfferPage.tsx`

- [ ] **Step 1: Create the component**

```tsx
// src/client/pages/PlacementOfferPage.tsx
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

			<div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)", width: 300 }}>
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/client/pages/PlacementOfferPage.tsx
git commit -m "feat: PlacementOfferPage — skip ahead or start from beginning"
```

---

## Task 4: Placement Test Page

The actual test UI — clean assessment screen with progress bar.

**Files:**
- Create: `src/client/pages/PlacementPage.tsx`

- [ ] **Step 1: Create the component**

```tsx
// src/client/pages/PlacementPage.tsx
import { useCallback, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
	createPlacementTest,
	generatePlacementProblem,
	getPlacementResults,
	PROBLEMS_PER_TIER,
	submitPlacementAnswer,
	type PlacementTestState,
} from "../../engine/placement-test.js";
import { Tier, TIER_CONFIGS } from "../../shared/index.js";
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
	const [testState, setTestState] = useState<PlacementTestState>(createPlacementTest);
	const [currentProblem, setCurrentProblem] = useState(() => {
		const state = createPlacementTest();
		return generatePlacementProblem(state);
	});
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

			const newState = submitPlacementAnswer(testState, currentProblem, answer);
			setTestState(newState);

			// Brief feedback then advance
			setTimeout(() => {
				if (newState.isComplete) {
					// Seed mastery and show results
					const results = getPlacementResults(newState);
					if (results.passedTiers.length > 0) {
						useGameStore.getState().seedPlacementMastery(results.passedTiers);
					}
					setPhase("results");
				} else {
					// Next problem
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
		const placedAscension = results.passedTiers.length > 0
			? results.passedTiers.length + 1
			: 1;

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

				{/* Tier results */}
				<div style={{ display: "flex", flexDirection: "column", gap: "var(--space-sm)", minWidth: 280 }}>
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
					<p style={{ color: "var(--color-text-muted)", textAlign: "center" }}>
						You've unlocked up to Ascension {placedAscension}!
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
				<div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--space-xs)" }}>
					<span style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
						{TIER_LABELS[testState.currentTier]}
					</span>
					<span style={{ fontSize: "var(--font-size-small)", color: "var(--color-text-muted)" }}>
						Problem {testState.problemIndex + 1} of {PROBLEMS_PER_TIER}
					</span>
				</div>
				{/* Tier steps */}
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
					<span style={{ color: lastCorrect ? "var(--color-correct)" : "var(--color-incorrect)" }}>
						{lastCorrect ? "✓" : "✗"}
					</span>
				) : (
					currentProblem.problemText
				)}
			</div>

			{/* Input */}
			<form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-md)" }}>
				<input
					ref={inputRef}
					type="text"
					inputMode="numeric"
					pattern="[0-9]*"
					value={inputValue}
					onChange={(e) => {
						const cleaned = e.target.value.replace(/[^0-9]/g, "").slice(0, 3);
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
						background: inputValue.length > 0 ? "var(--color-accent)" : "var(--color-bg)",
						color: inputValue.length > 0 ? "var(--color-bg)" : "var(--color-text-muted)",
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
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/client/pages/PlacementPage.tsx
git commit -m "feat: PlacementPage — clean assessment UI with progress bar"
```

---

## Task 5: Wire Routes and Navigation

Connect the placement flow: onboarding → offer → test → home.

**Files:**
- Modify: `src/client/App.tsx` (add routes)
- Modify: `src/client/pages/OnboardingPage.tsx` (change navigation target)
- Modify: `src/client/pages/HomePage.tsx` (add demo retake button)

- [ ] **Step 1: Add routes to App.tsx**

Add imports at the top:

```tsx
import { PlacementOfferPage } from "./pages/PlacementOfferPage.js";
import { PlacementPage } from "./pages/PlacementPage.js";
```

Add routes inside the `<AuthGuard>` `<Routes>` block, after the `/onboarding` route:

```tsx
<Route path="/placement-offer" element={<PlacementOfferPage />} />
<Route path="/placement" element={<PlacementPage />} />
```

- [ ] **Step 2: Change OnboardingPage navigation**

In `OnboardingPage.tsx`, find the `handleSubmit` function where it navigates after successful profile save. Change:

```tsx
navigate("/home");
```

to:

```tsx
navigate("/placement-offer");
```

- [ ] **Step 3: Add demo retake button to HomePage**

In `HomePage.tsx`, add at the top with other imports:

```tsx
import { DEMO_SKIP_FIGHT } from "../../shared/feature-flags.js";
```

Then add a button near the bottom of the component (before the sign-out button):

```tsx
{DEMO_SKIP_FIGHT && (
	<button
		type="button"
		onClick={() => {
			useGameStore.getState().resetPlacement();
			navigate("/placement");
		}}
		style={{
			padding: "var(--space-sm) var(--space-md)",
			fontSize: "var(--font-size-small)",
			background: "rgba(255, 255, 255, 0.05)",
			color: "var(--color-text-muted)",
			borderRadius: "var(--radius-sm)",
			border: "1px solid var(--color-text-muted)",
			opacity: 0.6,
			cursor: "pointer",
		}}
	>
		Retake Placement Test (demo)
	</button>
)}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Run full test suite**

Run: `npx pnpm --filter summon test`
Expected: All tests pass

- [ ] **Step 6: Commit**

```bash
git add packages/summon/src/client/App.tsx \
  packages/summon/src/client/pages/OnboardingPage.tsx \
  packages/summon/src/client/pages/HomePage.tsx
git commit -m "feat: wire placement test routes — onboarding → offer → test → home"
```

---

## Task Dependency Graph

```
Task 1 (engine) ──────────────┐
Task 2 (store actions) ───────┤
Task 3 (offer page) ──────────┤
                               ↓
Task 4 (test page) ←── Tasks 1, 2
Task 5 (wiring) ←── Tasks 3, 4
```

Tasks 1, 2, 3 can run in parallel. Task 4 depends on 1+2. Task 5 depends on 3+4.
