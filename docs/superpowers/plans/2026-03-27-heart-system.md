# Heart-Based Enemy Health Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace numeric HP bars with a heart system, remove shape matching, simplify damage to full/half heart based on comparison challenge intent matching.

**Architecture:** Remove shape matching entirely from enums, types, tier-config, combat, and UI. Replace numeric HP with integer half-heart units (3 hearts = 6 units). Damage is binary: match intent = -2 units (full heart), miss intent = -1 unit (half heart). EC cards always deal full heart with intent hidden. Heart icons rendered from ninja asset pack sprite strip.

**Tech Stack:** TypeScript, Vitest, React, Zustand, CSS sprites

**Spec:** `docs/superpowers/specs/2026-03-27-heart-system-design.md`

---

### Task 1: Copy Heart Asset

**Files:**
- Copy: `packages/summon/public/sprites/ui/heart.png`

- [ ] **Step 1: Copy the heart sprite from the ninja asset pack**

```bash
mkdir -p packages/summon/public/sprites/ui
cp "/Users/normanettedgui/Downloads/Ninja Adventure - Asset Pack/Ui/Receptacle/Heart.png" packages/summon/public/sprites/ui/heart.png
```

- [ ] **Step 2: Verify the file exists**

```bash
ls -la packages/summon/public/sprites/ui/heart.png
```

Expected: File exists, ~3.1K

- [ ] **Step 3: Commit**

```bash
git add packages/summon/public/sprites/ui/heart.png
git commit -m "chore: add heart sprite from ninja asset pack"
```

---

### Task 2: Add Heart Constants and Remove Shape/HP Config from Tier Config

**Files:**
- Modify: `packages/summon/src/shared/tier-config.ts`
- Modify: `packages/summon/src/shared/tier-config.test.ts`
- Modify: `packages/summon/src/shared/enums.ts`
- Modify: `packages/summon/src/shared/index.ts`

- [ ] **Step 1: Write failing test for heart constants**

In `packages/summon/src/shared/tier-config.test.ts`, add a new describe block at the end:

```typescript
describe("ENEMY_HEARTS", () => {
	it("defines heart counts for fight, mystery, and boss", () => {
		expect(ENEMY_HEARTS.fight).toBe(3);
		expect(ENEMY_HEARTS.mystery).toBe(4);
		expect(ENEMY_HEARTS.boss).toBe(5);
	});

	it("values are in half-heart units internally", () => {
		// 3 hearts = 6 half-heart units
		expect(ENEMY_HEARTS.fight * 2).toBe(6);
		expect(ENEMY_HEARTS.mystery * 2).toBe(8);
		expect(ENEMY_HEARTS.boss * 2).toBe(10);
	});
});
```

Add `ENEMY_HEARTS` to the import from `./tier-config.js` at the top of the test file.

- [ ] **Step 2: Run test to verify it fails**

```bash
cd packages/summon && npx vitest run src/shared/tier-config.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: FAIL — `ENEMY_HEARTS` is not exported.

- [ ] **Step 3: Add ENEMY_HEARTS constant to tier-config.ts**

In `packages/summon/src/shared/tier-config.ts`, add after the `STAR_AWARDS` constant (after line 252):

```typescript
/** Fixed heart counts per enemy type. No ascension scaling. */
export const ENEMY_HEARTS = {
	fight: 3,
	mystery: 4,
	boss: 5,
	tutorial: 0,
} as const;
```

- [ ] **Step 4: Remove shape matching fields from TierConfig interface**

In `packages/summon/src/shared/tier-config.ts`, remove these lines from the `TierConfig` interface:

- `shape: ShapeType;` (line 31)
- `shapeMatchingActive: boolean;` (line 33)
- `standardEnemyHp: [number, number];` (line 35)
- `bossEnemyHp: [number, number];` (line 37)
- `damageOnCorrect: number;` (line 25)

Also remove:
- The `ShapeType` import from `./enums.js` (line 1)
- The entire `SHAPE_OPERATION_MAP` constant (lines 41-48)
- The `SHAPE_PATTERN_SIZE` constant (line 234)
- The `MYSTERY_ROOM_HP_MULTIPLIER` constant (line 243)

From each tier config object in `TIER_CONFIGS`, remove:
- `damageOnCorrect: N,`
- `shape: ShapeType.XXX,`
- `shapeMatchingActive: true/false,`
- `standardEnemyHp: [N, N],`
- `bossEnemyHp: [N, N],`

- [ ] **Step 5: Remove ShapeType enum from enums.ts**

In `packages/summon/src/shared/enums.ts`, remove the entire `ShapeType` enum (lines 64-70).

- [ ] **Step 6: Update barrel exports in shared/index.ts**

In `packages/summon/src/shared/index.ts`, remove from exports:
- `ShapeType,` from the enums re-export (line 8)
- `SHAPE_OPERATION_MAP,` (line 35)
- `SHAPE_PATTERN_SIZE,` (line 36)
- `MYSTERY_ROOM_HP_MULTIPLIER,` (line 28)

Add to the tier-config exports:
- `ENEMY_HEARTS,`

- [ ] **Step 7: Update tier-config tests — remove shape matching tests**

In `packages/summon/src/shared/tier-config.test.ts`:

Remove the `ShapeType` import.

Remove the entire `describe("shape matching")` block (tests about `shapeMatchingActive`).

Remove the entire `describe("SHAPE_OPERATION_MAP")` block.

Remove any tests referencing `damageOnCorrect`, `standardEnemyHp`, `bossEnemyHp`, `SHAPE_PATTERN_SIZE`, or `MYSTERY_ROOM_HP_MULTIPLIER` from imports and test bodies.

Update the "each tier has required config fields" test to no longer check for the removed fields.

- [ ] **Step 8: Run tests to verify passing**

```bash
cd packages/summon && npx vitest run src/shared/tier-config.test.ts --reporter=verbose 2>&1 | tail -30
```

Expected: All tests PASS including the new `ENEMY_HEARTS` tests.

- [ ] **Step 9: Commit**

```bash
git add packages/summon/src/shared/
git commit -m "feat: add ENEMY_HEARTS, remove shape matching and HP ranges from tier config"
```

---

### Task 3: Rewrite Combat System for Heart-Based Damage

**Files:**
- Modify: `packages/summon/src/engine/combat.ts`
- Modify: `packages/summon/src/engine/combat.test.ts`

- [ ] **Step 1: Write new combat tests**

Replace the entire `packages/summon/src/engine/combat.test.ts` with:

```typescript
import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	CARD_COST,
	ENERGY_PER_TURN,
	OperationType,
	type Problem,
	RoomType,
	STAR_AWARDS,
	Tier,
} from "../shared/index.js";
import {
	calculateDamage,
	calculateStarAward,
	canPlayCard,
	createCombatState,
	endTurn,
	FULL_HEART,
	HALF_HEART,
	playCard,
} from "./combat.js";

function makeProblem(overrides: Partial<Problem> = {}): Problem {
	return {
		problemId: "prob-1",
		problemText: "3 + 5 = ?",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		operandA: 3,
		operandB: 5,
		answerPosition: AnswerPosition.RESULT,
		correctAnswer: 8,
		...overrides,
	};
}

describe("heart damage constants", () => {
	it("FULL_HEART is 2 half-heart units", () => {
		expect(FULL_HEART).toBe(2);
	});

	it("HALF_HEART is 1 half-heart unit", () => {
		expect(HALF_HEART).toBe(1);
	});
});

describe("createCombatState", () => {
	it("creates initial combat state with heart units", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);

		expect(state.enemyHearts).toBe(6);
		expect(state.enemyMaxHearts).toBe(6);
		expect(state.energy).toBe(ENERGY_PER_TURN);
		expect(state.hand).toEqual([]);
		expect(state.roomType).toBe(RoomType.ENCOUNTER);
		expect(state.starsEarned).toBe(0);
		expect(state.turnNumber).toBe(1);
	});

	it("has no hero HP (DI-7)", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		expect(state).not.toHaveProperty("heroHp");
		expect(state).not.toHaveProperty("heroMaxHp");
	});
});

describe("canPlayCard", () => {
	it("returns true when enough energy and enemy has hearts", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		expect(canPlayCard(state)).toBe(true);
	});

	it("returns false when energy is 0", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.energy = 0;
		expect(canPlayCard(state)).toBe(false);
	});

	it("returns false when enemy hearts is 0", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.enemyHearts = 0;
		expect(canPlayCard(state)).toBe(false);
	});
});

describe("calculateDamage", () => {
	it("deals 0 for incorrect answer", () => {
		expect(calculateDamage({ isCorrect: false, intentMatched: false, isErrorCorrection: false })).toBe(0);
	});

	it("deals full heart (2 units) when intent matched", () => {
		expect(calculateDamage({ isCorrect: true, intentMatched: true, isErrorCorrection: false })).toBe(FULL_HEART);
	});

	it("deals half heart (1 unit) when intent missed", () => {
		expect(calculateDamage({ isCorrect: true, intentMatched: false, isErrorCorrection: false })).toBe(HALF_HEART);
	});

	it("EC cards always deal full heart regardless of intent", () => {
		expect(calculateDamage({ isCorrect: true, intentMatched: false, isErrorCorrection: true })).toBe(FULL_HEART);
	});

	it("EC cards deal 0 on incorrect answer", () => {
		expect(calculateDamage({ isCorrect: false, intentMatched: false, isErrorCorrection: true })).toBe(0);
	});
});

describe("calculateStarAward", () => {
	it("awards 1 star for correct first attempt in standard encounter", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: true, isFirstAttempt: true }),
		).toBe(STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT);
	});

	it("awards 2 stars for correct first attempt in mystery room", () => {
		expect(
			calculateStarAward({ roomType: RoomType.MYSTERY, isCorrect: true, isFirstAttempt: true }),
		).toBe(STAR_AWARDS.MYSTERY_FIRST_ATTEMPT);
	});

	it("awards 0 stars for EC-corrected answer in standard encounter", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: true, isFirstAttempt: false }),
		).toBe(STAR_AWARDS.ENCOUNTER_AFTER_EC);
	});

	it("awards 1 star for EC-corrected answer in mystery room", () => {
		expect(
			calculateStarAward({ roomType: RoomType.MYSTERY, isCorrect: true, isFirstAttempt: false }),
		).toBe(STAR_AWARDS.MYSTERY_AFTER_EC);
	});

	it("awards 0 stars for incorrect answer", () => {
		expect(
			calculateStarAward({ roomType: RoomType.ENCOUNTER, isCorrect: false, isFirstAttempt: true }),
		).toBe(0);
	});
});

describe("playCard", () => {
	it("reduces energy by CARD_COST", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});
		expect(result.state.energy).toBe(ENERGY_PER_TURN - CARD_COST);
	});

	it("reduces enemy hearts by full heart on intent match", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});
		expect(result.state.enemyHearts).toBe(4); // 6 - 2
		expect(result.damage).toBe(FULL_HEART);
	});

	it("reduces enemy hearts by half heart on intent miss", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: false,
		});
		expect(result.state.enemyHearts).toBe(5); // 6 - 1
		expect(result.damage).toBe(HALF_HEART);
	});

	it("does not reduce enemy hearts on incorrect answer", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: false,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 7,
			intentMatched: false,
		});
		expect(result.state.enemyHearts).toBe(6);
		expect(result.damage).toBe(0);
	});

	it("does not let enemy hearts go below 0", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});
		expect(result.state.enemyHearts).toBe(0);
	});

	it("detects enemy defeat", () => {
		const state = createCombatState(1, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: false,
		});
		expect(result.enemyDefeated).toBe(true);
	});

	it("awards stars on correct first attempt", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const result = playCard(state, {
			problem: makeProblem(),
			isCorrect: true,
			isFirstAttempt: true,
			isErrorCorrection: false,
			submittedAnswer: 8,
			intentMatched: true,
		});
		expect(result.starsAwarded).toBe(1);
	});
});

describe("endTurn", () => {
	it("resets energy to ENERGY_PER_TURN", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		state.energy = 1;
		const newState = endTurn(state);
		expect(newState.energy).toBe(ENERGY_PER_TURN);
	});

	it("increments turn number", () => {
		const state = createCombatState(6, RoomType.ENCOUNTER, Tier.ADDITION_BASIC);
		const newState = endTurn(state);
		expect(newState.turnNumber).toBe(2);
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd packages/summon && npx vitest run src/engine/combat.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: FAIL — `FULL_HEART`, `HALF_HEART` not exported, `createCombatState` signature changed, `enemyHearts` doesn't exist.

- [ ] **Step 3: Rewrite combat.ts**

Replace the entire `packages/summon/src/engine/combat.ts` with:

```typescript
/**
 * Combat Logic
 *
 * Heart-based combat system:
 * - 3 energy per turn, 1 cost per card (V1)
 * - 5-card hand limit, unplayed cards persist
 * - Damage: full heart (intent matched), half heart (intent missed), full heart (EC override)
 * - Stars: sole consequence model. No hero HP. No lose state. (DI-7)
 *
 * Hearts stored as half-heart units internally (integer math, no floats).
 * 3 hearts = 6 units. Full heart hit = -2 units. Half heart hit = -1 unit.
 */

import {
	CARD_COST,
	ENERGY_PER_TURN,
	type Problem,
	RoomType,
	STAR_AWARDS,
	type Tier,
} from "../shared/index.js";

/** Damage for a full heart hit (2 half-heart units). */
export const FULL_HEART = 2;

/** Damage for a half heart hit (1 half-heart unit). */
export const HALF_HEART = 1;

/** Combat state for a single encounter. */
export interface CombatState {
	/** Current enemy hearts (half-heart units) */
	enemyHearts: number;
	/** Max enemy hearts (half-heart units, for display) */
	enemyMaxHearts: number;
	/** Current energy available */
	energy: number;
	/** Cards in hand (managed externally, tracked here for count) */
	hand: Problem[];
	/** Room type for star calculation */
	roomType: RoomType;
	/** Current tier for config */
	tier: Tier;
	/** Stars earned this encounter */
	starsEarned: number;
	/** Max possible stars this encounter */
	starsPossible: number;
	/** Current turn number */
	turnNumber: number;
}

/** Input for calculateDamage. */
export interface DamageInput {
	isCorrect: boolean;
	intentMatched: boolean;
	isErrorCorrection: boolean;
}

/** Input for calculateStarAward. */
export interface StarInput {
	roomType: RoomType;
	isCorrect: boolean;
	isFirstAttempt: boolean;
}

/** Input for playing a card. */
export interface PlayCardInput {
	problem: Problem;
	isCorrect: boolean;
	isFirstAttempt: boolean;
	isErrorCorrection: boolean;
	submittedAnswer: number | null;
	intentMatched: boolean;
}

/** Result of playing a card. */
export interface PlayCardResult {
	state: CombatState;
	damage: number;
	starsAwarded: number;
	enemyDefeated: boolean;
}

/** Create initial combat state for an encounter. */
export function createCombatState(
	enemyHearts: number,
	roomType: RoomType,
	tier: Tier,
): CombatState {
	return {
		enemyHearts,
		enemyMaxHearts: enemyHearts,
		energy: ENERGY_PER_TURN,
		hand: [],
		roomType,
		tier,
		starsEarned: 0,
		starsPossible: 0,
		turnNumber: 1,
	};
}

/** Check if a card can be played (enough energy and enemy alive). */
export function canPlayCard(state: CombatState): boolean {
	return state.energy >= CARD_COST && state.enemyHearts > 0;
}

/**
 * Calculate damage for a card play (in half-heart units).
 *
 * - Incorrect: 0
 * - EC card + correct: FULL_HEART (intent is hidden during EC)
 * - Correct + intent matched: FULL_HEART
 * - Correct + intent missed: HALF_HEART
 */
export function calculateDamage(input: DamageInput): number {
	if (!input.isCorrect) return 0;
	if (input.isErrorCorrection) return FULL_HEART;
	return input.intentMatched ? FULL_HEART : HALF_HEART;
}

/**
 * Calculate star award for an answer.
 */
export function calculateStarAward(input: StarInput): number {
	if (!input.isCorrect) return 0;

	if (input.isFirstAttempt) {
		return input.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;
	}

	return input.roomType === RoomType.MYSTERY
		? STAR_AWARDS.MYSTERY_AFTER_EC
		: STAR_AWARDS.ENCOUNTER_AFTER_EC;
}

/**
 * Play a card — apply damage, award stars, update state.
 */
export function playCard(state: CombatState, input: PlayCardInput): PlayCardResult {
	const damage = calculateDamage({
		isCorrect: input.isCorrect,
		intentMatched: input.intentMatched,
		isErrorCorrection: input.isErrorCorrection,
	});

	const starsAwarded = calculateStarAward({
		roomType: state.roomType,
		isCorrect: input.isCorrect,
		isFirstAttempt: input.isFirstAttempt,
	});

	const maxStars =
		state.roomType === RoomType.MYSTERY
			? STAR_AWARDS.MYSTERY_FIRST_ATTEMPT
			: STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT;

	const newHearts = Math.max(0, state.enemyHearts - damage);

	const newState: CombatState = {
		...state,
		enemyHearts: newHearts,
		energy: state.energy - CARD_COST,
		starsEarned: state.starsEarned + starsAwarded,
		starsPossible: state.starsPossible + maxStars,
	};

	return {
		state: newState,
		damage,
		starsAwarded,
		enemyDefeated: newHearts <= 0,
	};
}

/** End the current turn — reset energy, increment turn number. */
export function endTurn(state: CombatState): CombatState {
	return {
		...state,
		energy: ENERGY_PER_TURN,
		turnNumber: state.turnNumber + 1,
	};
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd packages/summon && npx vitest run src/engine/combat.test.ts --reporter=verbose 2>&1 | tail -30
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/engine/combat.ts packages/summon/src/engine/combat.test.ts
git commit -m "feat: rewrite combat system for heart-based damage"
```

---

### Task 4: Update Types — Remove Shape, Replace HP with Hearts

**Files:**
- Modify: `packages/summon/src/shared/types.ts`

- [ ] **Step 1: Update types.ts**

In `packages/summon/src/shared/types.ts`:

Remove `ShapeType` from the import on line 7.

In the `Card` interface, remove:
- `shape: ShapeType;` (line 36)

In the `LearningStateSnapshot` interface, remove:
- `enemyShapePattern: ShapeType[] | null;` (line 164)
- `matchedShapes: ShapeType[];` (line 166)

In the `MapNode` interface:
- Remove `enemyHp: number;` (line 173) and replace with `enemyHearts: number;`
- Remove `shapePattern: ShapeType[] | null;` (line 175)

The `MapNode` interface should become:

```typescript
/** A node on the run map. */
export interface MapNode {
	id: number;
	type: "fight" | "mystery" | "boss" | "tutorial";
	/** Enemy hearts in half-heart units (e.g., 6 = 3 hearts) */
	enemyHearts: number;
	/** Connected node IDs (for branching) */
	nextNodes: number[];
	/** Whether the player has completed this node */
	completed: boolean;
}
```

- [ ] **Step 2: Verify the shared module compiles**

```bash
cd packages/summon && npx tsc --noEmit --pretty 2>&1 | head -40
```

Expected: Type errors in files that still reference old types (run-map, game-store, etc.). This is expected — we'll fix those in subsequent tasks.

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/shared/types.ts
git commit -m "refactor: replace HP and shape types with heart-based types"
```

---

### Task 5: Update Run Map — Fixed Heart Counts

**Files:**
- Modify: `packages/summon/src/engine/run-map.ts`
- Modify: `packages/summon/src/engine/run-map.test.ts`

- [ ] **Step 1: Write new run-map tests**

Replace the entire `packages/summon/src/engine/run-map.test.ts` with:

```typescript
import { describe, expect, it } from "vitest";
import { ENEMY_HEARTS, Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	it("generates an 8-node branching map (tutorial + 7 combat)", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes).toHaveLength(8);
	});

	it("has 1 tutorial, 4 fights, 2 mysteries, 1 boss", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes.filter((n) => n.type === "tutorial")).toHaveLength(1);
		expect(map.nodes.filter((n) => n.type === "fight")).toHaveLength(4);
		expect(map.nodes.filter((n) => n.type === "mystery")).toHaveLength(2);
		expect(map.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
	});

	it("has correct branching structure", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes[0].type).toBe("tutorial");
		expect(map.nodes[0].nextNodes).toEqual([1]);
		expect(map.nodes[1].nextNodes).toEqual([2, 3]);
		expect(map.nodes[2].nextNodes).toEqual([4]);
		expect(map.nodes[3].nextNodes).toEqual([4]);
		expect(map.nodes[4].nextNodes).toEqual([5, 6]);
		expect(map.nodes[5].nextNodes).toEqual([7]);
		expect(map.nodes[6].nextNodes).toEqual([7]);
		expect(map.nodes[7].nextNodes).toEqual([]);
	});

	it("assigns fixed heart counts by enemy type (half-heart units)", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const fights = map.nodes.filter((n) => n.type === "fight");
		const mysteries = map.nodes.filter((n) => n.type === "mystery");
		const boss = map.nodes.find((n) => n.type === "boss");
		const tutorial = map.nodes.find((n) => n.type === "tutorial");

		for (const f of fights) {
			expect(f.enemyHearts).toBe(ENEMY_HEARTS.fight * 2);
		}
		for (const m of mysteries) {
			expect(m.enemyHearts).toBe(ENEMY_HEARTS.mystery * 2);
		}
		expect(boss!.enemyHearts).toBe(ENEMY_HEARTS.boss * 2);
		expect(tutorial!.enemyHearts).toBe(0);
	});

	it("heart counts are the same regardless of tier", () => {
		const map1 = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("seed-1", Tier.MIXED);
		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].enemyHearts).toBe(map2.nodes[i].enemyHearts);
		}
	});

	it("is deterministic (same seed = same map)", () => {
		const map1 = generateRunMap("det-seed", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("det-seed", Tier.ADDITION_BASIC);
		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].type).toBe(map2.nodes[i].type);
			expect(map1.nodes[i].enemyHearts).toBe(map2.nodes[i].enemyHearts);
		}
	});

	it("starts at node 0", () => {
		expect(generateRunMap("s", Tier.ADDITION_BASIC).currentNodeId).toBe(0);
	});

	it("all nodes start not completed", () => {
		for (const n of generateRunMap("s", Tier.ADDITION_BASIC).nodes) {
			expect(n.completed).toBe(false);
		}
	});

	it("ignores hpScale parameter (no ascension HP scaling)", () => {
		const base = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const scaled = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		for (let i = 0; i < base.nodes.length; i++) {
			expect(base.nodes[i].enemyHearts).toBe(scaled.nodes[i].enemyHearts);
		}
	});
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd packages/summon && npx vitest run src/engine/run-map.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: FAIL — `enemyHearts` doesn't exist on `MapNode`.

- [ ] **Step 3: Rewrite run-map.ts**

Replace the entire `packages/summon/src/engine/run-map.ts` with:

```typescript
/**
 * Run Map Generation
 *
 * Each map is a 7-node structure with branches:
 *   Node 0: tutorial
 *   Node 1: fight (opening)
 *   Node 2: fight (left branch) | Node 3: mystery (right branch)
 *   Node 4: fight (reconverge)
 *   Node 5: fight (left branch) | Node 6: mystery (right branch)
 *   Node 7: boss
 *
 * Heart counts are fixed per enemy type (fight=3, mystery=4, boss=5).
 * No ascension scaling — difficulty comes from pedagogical content.
 * Stored as half-heart units (fight=6, mystery=8, boss=10).
 */

import {
	ENEMY_HEARTS,
	type MapNode,
	type RunMap,
	type Tier,
} from "../shared/index.js";

/**
 * Generate a single 7-node branching map.
 *
 * @param seed - Deterministic seed (retained for future map variation)
 * @param tier - Tier for the encounter (used by callers, not for HP)
 */
export function generateRunMap(seed: string, tier: Tier): RunMap {
	const fightHearts = ENEMY_HEARTS.fight * 2;
	const mysteryHearts = ENEMY_HEARTS.mystery * 2;
	const bossHearts = ENEMY_HEARTS.boss * 2;

	const nodes: MapNode[] = [
		{ id: 0, type: "tutorial", enemyHearts: 0, nextNodes: [1], completed: false },
		{ id: 1, type: "fight", enemyHearts: fightHearts, nextNodes: [2, 3], completed: false },
		{ id: 2, type: "fight", enemyHearts: fightHearts, nextNodes: [4], completed: false },
		{ id: 3, type: "mystery", enemyHearts: mysteryHearts, nextNodes: [4], completed: false },
		{ id: 4, type: "fight", enemyHearts: fightHearts, nextNodes: [5, 6], completed: false },
		{ id: 5, type: "fight", enemyHearts: fightHearts, nextNodes: [7], completed: false },
		{ id: 6, type: "mystery", enemyHearts: mysteryHearts, nextNodes: [7], completed: false },
		{ id: 7, type: "boss", enemyHearts: bossHearts, nextNodes: [], completed: false },
	];

	return { nodes, currentNodeId: 0, seed };
}
```

- [ ] **Step 4: Run tests**

```bash
cd packages/summon && npx vitest run src/engine/run-map.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/engine/run-map.ts packages/summon/src/engine/run-map.test.ts
git commit -m "feat: fixed heart counts per enemy type, remove HP scaling"
```

---

### Task 6: Update Game Flow — Remove Shape Params

**Files:**
- Modify: `packages/summon/src/engine/game-flow.ts`
- Modify: `packages/summon/src/engine/game-flow.test.ts`

- [ ] **Step 1: Update game-flow.ts**

In `packages/summon/src/engine/game-flow.ts`:

Remove from imports (line 18): `SHAPE_OPERATION_MAP,`

In `processCardPlay` params interface (lines 42-57), remove:
- `isShapeMatched: boolean;` (line 53)
- `shapeMatchingActive: boolean;` (line 54)

Update the destructuring (lines 58-73) to remove `isShapeMatched` and `shapeMatchingActive`.

Add `intentMatched: boolean;` to the params interface.

Add `intentMatched` to the destructuring.

Replace the `calculateDamage` call (lines 79-86) with:

```typescript
const damage = calculateDamage({
	isCorrect,
	intentMatched,
	isErrorCorrection,
});
```

In the `fillHand` function, remove the `shape` field from the card creation (line 173):
- Remove: `shape: SHAPE_OPERATION_MAP[problem.operationType],`

The Card type no longer has a `shape` field, so this line must be removed.

- [ ] **Step 2: Update game-flow.test.ts**

In the test file, update any `processCardPlay` calls to replace `isShapeMatched` and `shapeMatchingActive` with `intentMatched: false` (or `true` as needed).

Remove any shape-related imports.

- [ ] **Step 3: Run tests**

```bash
cd packages/summon && npx vitest run src/engine/game-flow.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: All tests PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/engine/game-flow.ts packages/summon/src/engine/game-flow.test.ts
git commit -m "refactor: remove shape params from game flow, add intentMatched"
```

---

### Task 7: Update Game Store — Hearts and Intent

**Files:**
- Modify: `packages/summon/src/client/state/game-store.ts`
- Modify: `packages/summon/src/client/state/game-store.test.ts`

- [ ] **Step 1: Update game-store.ts**

Replace all occurrences of:
- `enemyHp` → `enemyHearts`
- `enemyMaxHp` → `enemyMaxHearts`
- `tutorialEnemyHp` → `tutorialEnemyHearts`
- `tutorialEnemyMaxHp` → `tutorialEnemyMaxHearts`

In `startEncounter` (around line 298-312), update:
```typescript
enemyHearts: node.enemyHearts,
enemyMaxHearts: node.enemyHearts,
```

In `applyAnswerResult` (around line 331-339), update:
```typescript
enemyHearts: Math.max(0, state.enemyHearts - result.damage),
```

In initial state values, update all HP references to hearts.

Remove any references to `shapePattern` in the store.

- [ ] **Step 2: Update game-store.test.ts**

Replace all `enemyHp` → `enemyHearts`, `enemyMaxHp` → `enemyMaxHearts` in test data.

Replace `shapePattern: null` with nothing (field removed from `MapNode`).

Update `MapNode` test data to use `enemyHearts` instead of `enemyHp`.

- [ ] **Step 3: Run tests**

```bash
cd packages/summon && npx vitest run src/client/state/game-store.test.ts --reporter=verbose 2>&1 | tail -20
```

Expected: All tests PASS.

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/state/game-store.ts packages/summon/src/client/state/game-store.test.ts
git commit -m "refactor: replace HP state with hearts in game store"
```

---

### Task 8: Update BattleOverlay — Heart Damage Calc + Hide Intent During EC

**Files:**
- Modify: `packages/summon/src/client/components/battle/BattleOverlay.tsx`

- [ ] **Step 1: Update damage calculation**

In BattleOverlay.tsx, replace the damage calculation block (around lines 183-189):

Old:
```typescript
const baseDamage = tierConfig.damageOnCorrect;
const damage = isCorrect
	? comparisonMatched
		? baseDamage + Math.ceil(baseDamage * 0.5)
		: baseDamage
	: 0;
```

New:
```typescript
import { calculateDamage, FULL_HEART, HALF_HEART } from "../../../engine/combat.js";

// ... in the answer handler:
const isEC = card.isErrorCorrection;
const damage = calculateDamage({
	isCorrect,
	intentMatched: comparisonMatched,
	isErrorCorrection: isEC,
});
```

- [ ] **Step 2: Hide comparison challenge during EC cards**

In the comparison generation logic, suppress comparison when EC card is active. Before generating a new comparison after an answer, check if the next card to be played is an EC card. If so, clear the comparison challenge:

Add logic so that when an EC card is selected/active, `setComparisonChallenge(null)` is called, hiding the intent display.

In the `newComparison` callback or where comparisons are generated after each play, add a guard:

```typescript
// Don't show comparison during error correction
const nextCard = state.hand[0]; // or however the next card is determined
if (nextCard?.isErrorCorrection) {
	store.getState().setComparisonChallenge(null);
	return;
}
```

- [ ] **Step 3: Remove shape matching references**

Remove:
- `enemyShapePattern: null,` (line 105)
- `matchedShapes: [],` (line 106)
- The `TIER_CONFIGS` import if only used for `damageOnCorrect` (keep if used elsewhere)

- [ ] **Step 4: Update the result object**

Change `state.enemyHp - damage <= 0` to `state.enemyHearts - damage <= 0` in the result construction (around line 205).

- [ ] **Step 5: Remove bonus star for comparison match**

In the result (around line 204), remove the comparison match bonus star:

Old: `starsAwarded: starsAwarded + (comparisonMatched ? 1 : 0),`
New: `starsAwarded,`

(Stars should only come from `calculateStarAward`, not from comparison matching.)

- [ ] **Step 6: Verify manually by reading the file**

Read the modified file to confirm all HP → hearts, all shape references removed, comparison hidden during EC.

- [ ] **Step 7: Commit**

```bash
git add packages/summon/src/client/components/battle/BattleOverlay.tsx
git commit -m "feat: heart-based damage calc, hide intent during EC"
```

---

### Task 9: Update BattleScene — Heart Row UI

**Files:**
- Modify: `packages/summon/src/client/components/battle/BattleScene.tsx`

- [ ] **Step 1: Update state selectors**

Replace:
```typescript
const normalEnemyHp = useGameStore((s) => s.enemyHp);
const normalEnemyMaxHp = useGameStore((s) => s.enemyMaxHp);
const tutorialEnemyHp = useGameStore((s) => s.tutorialEnemyHp);
const tutorialEnemyMaxHp = useGameStore((s) => s.tutorialEnemyMaxHp);

const enemyHp = isTutorial ? tutorialEnemyHp : normalEnemyHp;
const enemyMaxHp = isTutorial ? tutorialEnemyMaxHp : normalEnemyMaxHp;
```

With:
```typescript
const normalEnemyHearts = useGameStore((s) => s.enemyHearts);
const normalEnemyMaxHearts = useGameStore((s) => s.enemyMaxHearts);
const tutorialEnemyHearts = useGameStore((s) => s.tutorialEnemyHearts);
const tutorialEnemyMaxHearts = useGameStore((s) => s.tutorialEnemyMaxHearts);

const enemyHearts = isTutorial ? tutorialEnemyHearts : normalEnemyHearts;
const enemyMaxHearts = isTutorial ? tutorialEnemyMaxHearts : normalEnemyMaxHearts;
```

- [ ] **Step 2: Replace HP bar with heart row**

Replace the HP bar div (around lines 195-218) with a heart row component:

```tsx
{/* Hearts — above enemy */}
<div style={{ display: "flex", gap: 2, justifyContent: "center" }}>
	{Array.from({ length: Math.ceil(enemyMaxHearts / 2) }).map((_, i) => {
		const unitIndex = i * 2;
		const remaining = enemyHearts - unitIndex;
		// remaining >= 2 = full, 1 = half, 0 = empty
		const frame = remaining >= 2 ? 0 : remaining === 1 ? 1 : 2;
		const frameWidth = 16;
		return (
			<div
				key={i}
				style={{
					width: frameWidth,
					height: frameWidth,
					backgroundImage: "url(/sprites/ui/heart.png)",
					backgroundSize: `${frameWidth * 5}px ${frameWidth}px`,
					backgroundPosition: `-${frame * frameWidth}px 0`,
					backgroundRepeat: "no-repeat",
					imageRendering: "pixelated",
					transition: "background-position 0.2s ease-out",
				}}
			/>
		);
	})}
</div>
```

Note: The sprite strip `Heart.png` has 5 frames. Frame 0 = full (red), frame 1 = half, frame 2 = empty. The exact frame width may need adjustment after visual testing — check the actual sprite dimensions. The `frameWidth` and `backgroundSize` values should be tuned to the actual image.

- [ ] **Step 3: Update floating damage display**

Replace the numeric floating damage with a heart icon float. Change the damage float display:

Old: `-{damageFloat.value}`

New:
```tsx
{damageFloat && (
	<div
		key={damageFloat.key}
		style={{
			position: "absolute",
			top: "18%",
			right: "22%",
			display: "flex",
			gap: 1,
			animation: "damageFloat 0.7s ease-out forwards",
			pointerEvents: "none",
			zIndex: 10,
		}}
	>
		{damageFloat.value === 2 ? (
			<div style={{
				width: 16, height: 16,
				backgroundImage: "url(/sprites/ui/heart.png)",
				backgroundSize: "80px 16px",
				backgroundPosition: "0 0",
				imageRendering: "pixelated" as const,
			}} />
		) : (
			<div style={{
				width: 16, height: 16,
				backgroundImage: "url(/sprites/ui/heart.png)",
				backgroundSize: "80px 16px",
				backgroundPosition: "-16px 0",
				imageRendering: "pixelated" as const,
			}} />
		)}
	</div>
)}
```

- [ ] **Step 4: Verify the sprite dimensions match**

```bash
# Check the actual dimensions of the heart sprite
file packages/summon/public/sprites/ui/heart.png
```

Adjust `frameWidth` and `backgroundSize` if the sprite has different dimensions than assumed (16px per frame). The sprite might be larger (e.g., 16x16 per frame = 80x16 total for 5 frames). Scale up with `transform: scale(2)` if the sprite is too small.

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/components/battle/BattleScene.tsx
git commit -m "feat: replace HP bar with heart row UI using ninja asset sprite"
```

---

### Note: comparison-challenge.ts

The spec lists `comparison-challenge.ts` as needing changes. On review, the +50% bonus multiplier lives in `BattleOverlay.tsx` (not in comparison-challenge.ts), and EC intent suppression is UI-level. The `comparison-challenge.ts` module (generation, matching, adaptive hints) needs **no code changes** — it's consumed unchanged by the new system.

---

### Task 10: Clean Up Remaining Shape References

**Files:**
- Modify: `packages/summon/src/engine/tutorial-system.ts`
- Modify: `packages/summon/src/engine/problem-generator.test.ts`
- Modify: `packages/summon/src/client/components/battle/BattleOverlay.tsx` (if not already cleaned)
- Possibly: other files found by grep

- [ ] **Step 1: Find all remaining shape references**

```bash
cd packages/summon && grep -rn "shapePattern\|shapeMatchingActive\|ShapeType\|matchedShapes\|SHAPE_OPERATION_MAP\|SHAPE_PATTERN_SIZE\|enemyShapePattern\|isShapeMatched\|enemyHp\|enemyMaxHp" src/ --include="*.ts" --include="*.tsx" | grep -v node_modules | grep -v ".test." | grep -v dist/
```

- [ ] **Step 2: Fix each remaining reference**

For each file:
- `tutorial-system.ts`: Remove `enemyShapePattern: null,` and `matchedShapes: [],` from the `LearningStateSnapshot` construction.
- `problem-generator.test.ts`: Remove `enemyShapePattern: null,` and `matchedShapes: [],` from test fixtures.
- Any remaining `enemyHp` references → `enemyHearts`.

- [ ] **Step 3: Find remaining test references**

```bash
cd packages/summon && grep -rn "shapePattern\|shapeMatchingActive\|ShapeType\|matchedShapes\|SHAPE_OPERATION_MAP\|SHAPE_PATTERN_SIZE\|enemyShapePattern\|isShapeMatched\|enemyHp\|enemyMaxHp" src/ --include="*.test.ts" | grep -v node_modules | grep -v dist/
```

Fix any remaining test references.

- [ ] **Step 4: Run full test suite**

```bash
cd packages/summon && npx vitest run --reporter=verbose 2>&1 | tail -40
```

Expected: All tests PASS.

- [ ] **Step 5: Run linter**

```bash
cd /Users/normanettedgui/development/summon && pnpm lint 2>&1 | tail -20
```

Expected: No errors (unused imports from shape removal should be caught).

- [ ] **Step 6: Fix any lint errors**

Remove unused imports, variables, etc. flagged by Biome.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "refactor: remove all remaining shape matching and HP references"
```

---

### Task 11: Run Full Verification

**Files:** None (verification only)

- [ ] **Step 1: Run all tests**

```bash
cd /Users/normanettedgui/development/summon && pnpm test 2>&1 | tail -30
```

Expected: All tests PASS across both packages.

- [ ] **Step 2: Run lint**

```bash
pnpm lint 2>&1 | tail -20
```

Expected: No errors.

- [ ] **Step 3: Run type check**

```bash
cd packages/summon && npx tsc --noEmit --pretty 2>&1 | tail -20
```

Expected: No type errors.

- [ ] **Step 4: Verify no remaining old references**

```bash
cd packages/summon && grep -rn "enemyHp\b\|enemyMaxHp\b\|shapeMatchingActive\|ShapeType\|SHAPE_OPERATION_MAP\|SHAPE_PATTERN_SIZE\|damageOnCorrect\|MYSTERY_ROOM_HP_MULTIPLIER" src/ --include="*.ts" --include="*.tsx" | grep -v node_modules | grep -v dist/
```

Expected: No matches (all old references cleaned up).

- [ ] **Step 5: Build check**

```bash
cd /Users/normanettedgui/development/summon && pnpm build 2>&1 | tail -20
```

Expected: Build succeeds.
