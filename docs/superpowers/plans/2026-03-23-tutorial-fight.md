# Tutorial Fight System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a DI-aligned math tutorial fight at the start of every map that teaches through Model → Lead → Test using the game's own visual language, with adaptive depth based on student accuracy.

**Architecture:** New engine module (`tutorial-system.ts`) computes tutorial depth, generates tutorial config, and produces tutorial problems. New React components (`MathVisualization`, `SegmentedHPBar`, `TutorialFight`) render the teaching phases. The existing `BattlePage` gains a `"tutorial"` runPhase. The existing `AnswerOverlay` accepts an optional scaffold prop. A store flag `inTutorialLead` suppresses EC and accuracy tracking during Lead phase.

**Tech Stack:** Pure TypeScript engine module (Vitest tests), React components (CSS animations), Zustand store extensions.

**Spec:** `docs/superpowers/specs/2026-03-23-tutorial-fight-design.md`

**Spec deviations (improvements over spec):**
- `startTutorial` takes `TutorialConfig` (not just `TutorialDepth`) — the store needs the full config
- `applyTutorialDamage` and `tutorialEnemyHp/MaxHp` added — not in spec but necessary for BattleScene
- MIXED tier uses per-problem viz type lookup at render time (not a static `"per-problem"` type)
- `SegmentedHPBarProps` makes `highlighted`/`dimmed` optional (ergonomic improvement) and adds `animating` prop

**DI-1 exception:** The Model phase auto-plays cards without student input. This is a controlled exception implementing DI's own "Model" instructional step. Limited to 1-2 problems per tutorial, never during gameplay. Add code comment and ADR note.

---

## File Map

All paths relative to `packages/summon/`.

### New Files

| File | Responsibility |
|---|---|
| `src/engine/tutorial-system.ts` | Compute depth, generate config, produce tutorial problems |
| `src/engine/tutorial-system.test.ts` | Tests for depth, config, problem generation, EC/accuracy gating rules |
| `src/client/components/tutorial/MathVisualization.tsx` | Animated counting (star-count, hp-subtract, hp-gap) |
| `src/client/components/tutorial/SegmentedHPBar.tsx` | Individually addressable HP bar segments |
| `src/client/components/tutorial/TutorialFight.tsx` | Phase orchestrator (Model → Lead → Test → complete) |
| `src/client/components/tutorial/TutorialFight.test.ts` | Behavioral tests for phase transitions, EC suppression, accuracy gating |

### Modified Files

| File | Changes |
|---|---|
| `src/client/state/game-store.ts` | Add `"tutorial"` runPhase, tutorial state, `inTutorialLead` flag, tutorial actions |
| `src/client/pages/BattlePage.tsx` | Add `"tutorial"` phase branch, compute depth on session init |
| `src/client/components/battle/AnswerOverlay.tsx` | Accept optional `scaffold` ReactNode prop |
| `src/client/components/battle/BattleScene.tsx` | Swap enemy emoji when `runPhase === "tutorial"`, read tutorial HP |
| `src/client/components/battle/BattleOverlay.tsx` | Skip EC + accuracy tracking when `inTutorialLead` is true |

---

## Task 1: Tutorial Engine — Depth, Config, Problem Generation

**Files:**
- Create: `packages/summon/src/engine/tutorial-system.ts`
- Create: `packages/summon/src/engine/tutorial-system.test.ts`

- [ ] **Step 1: Write failing tests for depth computation**

```typescript
import { describe, expect, it } from "vitest";
import { computeTutorialDepth } from "./tutorial-system.js";

describe("computeTutorialDepth", () => {
  it("returns 'first' when window is empty", () => {
    expect(computeTutorialDepth([])).toBe("first");
  });
  it("returns 'first' when window has <20 entries", () => {
    expect(computeTutorialDepth(Array(15).fill(true))).toBe("first");
  });
  it("returns 'confident' when >80% on 20+ entries", () => {
    expect(computeTutorialDepth([...Array(17).fill(true), ...Array(3).fill(false)])).toBe("confident");
  });
  it("returns 'learning' when 50-80%", () => {
    expect(computeTutorialDepth([...Array(14).fill(true), ...Array(6).fill(false)])).toBe("learning");
  });
  it("returns 'struggling' when <50%", () => {
    expect(computeTutorialDepth([...Array(8).fill(true), ...Array(12).fill(false)])).toBe("struggling");
  });
});
```

- [ ] **Step 2: Run test — expect FAIL (module not found)**

Run: `cd packages/summon && npx vitest run src/engine/tutorial-system.test.ts`

- [ ] **Step 3: Implement `computeTutorialDepth`**

```typescript
import { MASTERY_WINDOW_SIZE } from "../shared/index.js";

export type TutorialDepth = "confident" | "learning" | "struggling" | "first";

const TUTORIAL_CONFIDENT_THRESHOLD = 0.8;
const TUTORIAL_STRUGGLING_THRESHOLD = 0.5;

export function computeTutorialDepth(accuracyWindow: boolean[]): TutorialDepth {
  if (accuracyWindow.length < MASTERY_WINDOW_SIZE) return "first";
  const recent = accuracyWindow.slice(-MASTERY_WINDOW_SIZE);
  const accuracy = recent.filter(Boolean).length / recent.length;
  if (accuracy > TUTORIAL_CONFIDENT_THRESHOLD) return "confident";
  if (accuracy < TUTORIAL_STRUGGLING_THRESHOLD) return "struggling";
  return "learning";
}
```

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Write failing tests for config generation**

```typescript
import { getTutorialConfig } from "./tutorial-system.js";
import { Tier, TIER_CONFIGS } from "../shared/index.js";

describe("getTutorialConfig", () => {
  it("confident: 1 model, 0 lead, 1 test", () => {
    const c = getTutorialConfig("confident", Tier.ADDITION_BASIC);
    expect(c.modelCount).toBe(1);
    expect(c.leadCount).toBe(0);
    expect(c.testCount).toBe(1);
  });
  it("first: 2 model, 2 lead, 2 test", () => {
    const c = getTutorialConfig("first", Tier.ADDITION_BASIC);
    expect(c.modelCount).toBe(2);
    expect(c.leadCount).toBe(2);
    expect(c.testCount).toBe(2);
  });
  it("HP = total problems * damageOnCorrect", () => {
    const c = getTutorialConfig("learning", Tier.ADDITION_BASIC);
    const total = c.modelCount + c.leadCount + c.testCount;
    expect(c.enemyHp).toBe(total * TIER_CONFIGS[Tier.ADDITION_BASIC].damageOnCorrect);
  });
  it("star-count for addition tiers", () => {
    expect(getTutorialConfig("first", Tier.ADDITION_BASIC).vizType).toBe("star-count");
  });
  it("hp-subtract for subtraction tiers", () => {
    expect(getTutorialConfig("first", Tier.SUBTRACTION_BASIC).vizType).toBe("hp-subtract");
  });
  it("hp-gap for missing addend", () => {
    expect(getTutorialConfig("first", Tier.MISSING_ADDEND).vizType).toBe("hp-gap");
  });
});
```

- [ ] **Step 6: Implement `getTutorialConfig`**

```typescript
export type VizType = "star-count" | "hp-subtract" | "hp-gap";

export interface TutorialConfig {
  depth: TutorialDepth;
  modelCount: number;
  leadCount: number;
  testCount: number;
  enemyHp: number;
  vizType: VizType;
  tier: Tier;
}

const DEPTH_PARAMS: Record<TutorialDepth, { model: number; lead: number; test: number }> = {
  confident: { model: 1, lead: 0, test: 1 },
  learning: { model: 1, lead: 2, test: 2 },
  struggling: { model: 2, lead: 3, test: 2 },
  first: { model: 2, lead: 2, test: 2 },
};

const TIER_VIZ: Record<Tier, VizType> = {
  [Tier.ADDITION_BASIC]: "star-count",
  [Tier.ADDITION_ADVANCED]: "star-count",
  [Tier.MISSING_ADDEND]: "hp-gap",
  [Tier.SUBTRACTION_BASIC]: "hp-subtract",
  [Tier.SUBTRACTION_ADVANCED]: "hp-subtract",
  [Tier.MIXED]: "star-count", // MIXED uses per-problem lookup at render time
};

export function getTutorialConfig(depth: TutorialDepth, tier: Tier): TutorialConfig {
  const params = DEPTH_PARAMS[depth];
  const total = params.model + params.lead + params.test;
  return {
    depth, tier, vizType: TIER_VIZ[tier],
    modelCount: params.model, leadCount: params.lead, testCount: params.test,
    enemyHp: total * TIER_CONFIGS[tier].damageOnCorrect,
  };
}
```

- [ ] **Step 7: Write failing tests for tutorial problem generation**

```typescript
import { generateTutorialProblems } from "./tutorial-system.js";

describe("generateTutorialProblems", () => {
  it("generates the requested number of problems", () => {
    const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 5);
    expect(problems).toHaveLength(5);
  });
  it("all problems match the requested tier", () => {
    const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 3);
    for (const p of problems) {
      expect(p.tier).toBe(Tier.ADDITION_BASIC);
    }
  });
  it("produces valid answers", () => {
    const problems = generateTutorialProblems(Tier.ADDITION_BASIC, 10);
    for (const p of problems) {
      expect(p.correctAnswer).toBeGreaterThanOrEqual(0);
      expect(p.correctAnswer).toBeLessThanOrEqual(20);
    }
  });
});
```

- [ ] **Step 8: Implement `generateTutorialProblems`**

Uses the existing `generateProblem` with a minimal snapshot:

```typescript
import { generateProblem } from "./problem-generator.js";

export function generateTutorialProblems(tier: Tier, count: number): Problem[] {
  const problems: Problem[] = [];
  const progress: StudentProgressState = {
    studentId: "tutorial",
    tierMastery: { [tier]: { accuracyWindow: [], isMastered: false, masteredAt: null, regressionFlag: false } },
    currentActiveTier: tier,
    totalProblemsAttempted: 0, totalSessions: 0, updatedAt: new Date().toISOString(),
  };
  for (let i = 0; i < count; i++) {
    const snapshot: LearningStateSnapshot = {
      progress, errorCorrectionQueue: [], srsDueItems: [],
      sessionProblemCounts: new Map(), currentHand: problems,
      massedPracticeActive: false, massedPracticeRemaining: 0,
      massedPracticeDrawCount: 0, recentDrawCount: 0, recentAnswers: [],
      enemyShapePattern: null, matchedShapes: [],
    };
    problems.push(generateProblem(snapshot));
  }
  return problems;
}
```

- [ ] **Step 9: Run all tests — expect PASS**

- [ ] **Step 10: Lint and commit**

```bash
pnpm lint:fix && pnpm lint
git add packages/summon/src/engine/tutorial-system.ts packages/summon/src/engine/tutorial-system.test.ts
git commit -m "feat: tutorial engine — depth computation, config generation, problem generation"
```

---

## Task 2: MathVisualization Component

**Files:**
- Create: `packages/summon/src/client/components/tutorial/MathVisualization.tsx`

- [ ] **Step 1: Create MathVisualization**

```typescript
interface MathVisualizationProps {
  type: "star-count" | "hp-subtract" | "hp-gap";
  operandA: number;
  operandB: number;
  answer: number;
  speed: "slow" | "normal" | "fast";
  onComplete: () => void;
}
```

Three rendering modes, all CSS-animated:
- `star-count`: two groups of ⭐, merge, counter counts up. For addition.
- `hp-subtract`: `SegmentedHPBar` with segments fading out. For subtraction.
- `hp-gap`: `SegmentedHPBar` with gap counting. For missing addend.

`prefers-reduced-motion` fallback: show static layout with all elements visible, final count shown, spatial grouping preserved. Call `onComplete()` after 500ms.

- [ ] **Step 2: Lint and commit**

```bash
git add packages/summon/src/client/components/tutorial/MathVisualization.tsx
git commit -m "feat: MathVisualization — animated counting for tutorial phases"
```

---

## Task 3: SegmentedHPBar Component

**Files:**
- Create: `packages/summon/src/client/components/tutorial/SegmentedHPBar.tsx`

- [ ] **Step 1: Create SegmentedHPBar**

```typescript
interface SegmentedHPBarProps {
  total: number;
  highlighted?: number[];
  dimmed?: number[];
  gapStart?: number;
  gapEnd?: number;
  animating?: boolean;
}
```

Renders `total` individually styled segment divs. Used by MathVisualization for `hp-subtract` and `hp-gap`.

- [ ] **Step 2: Lint and commit**

```bash
git add packages/summon/src/client/components/tutorial/SegmentedHPBar.tsx
git commit -m "feat: SegmentedHPBar — addressable segments for tutorial teaching"
```

---

## Task 4: Store Extensions

**Files:**
- Modify: `packages/summon/src/client/state/game-store.ts`
- Modify: `packages/summon/src/client/state/game-store.test.ts`

- [ ] **Step 1: Add tutorial state fields**

```typescript
// GameStoreState additions:
runPhase: "map" | "fight" | "victory" | "tutorial";
tutorialPhase: "model" | "lead" | "test" | "complete";
tutorialDepth: "confident" | "learning" | "struggling" | "first";
tutorialProblemIndex: number;
tutorialProblemsInPhase: number;
tutorialEnemyHp: number;
tutorialEnemyMaxHp: number;
inTutorialLead: boolean; // suppresses EC + accuracy tracking
```

- [ ] **Step 2: Add tutorial actions**

```typescript
startTutorial: (config: TutorialConfig) => void;
advanceTutorialProblem: () => void;
advanceTutorialPhase: () => void;
completeTutorial: () => void;
applyTutorialDamage: (damage: number) => void;
```

`startTutorial`: sets `runPhase: "tutorial"`, `tutorialPhase: "model"`, `inTutorialLead: false`, enemy HP from config, `tutorialProblemsInPhase: config.modelCount`.

`advanceTutorialPhase`: model→lead (sets `inTutorialLead: true`) OR model→test (if `leadCount === 0`, skips lead for confident depth), lead→test (sets `inTutorialLead: false`), test→complete.

`completeTutorial`: sets `tutorialPhase: "complete"`, `runPhase: "map"`, `inTutorialLead: false`.

- [ ] **Step 3: Write tests for tutorial store actions**

```typescript
describe("tutorial actions", () => {
  it("startTutorial sets runPhase to tutorial", () => { ... });
  it("advanceTutorialPhase goes model→lead→test→complete", () => { ... });
  it("inTutorialLead is true only during lead phase", () => { ... });
  it("completeTutorial transitions to map phase", () => { ... });
  it("applyTutorialDamage decrements tutorial enemy HP", () => { ... });
});
```

- [ ] **Step 4: Run tests, lint, commit**

```bash
pnpm --filter summon test && pnpm lint:fix && pnpm lint
git add packages/summon/src/client/state/game-store.ts packages/summon/src/client/state/game-store.test.ts
git commit -m "feat: tutorial state and actions in game store — includes inTutorialLead flag"
```

---

## Task 5: EC Suppression and Accuracy Gating in BattleOverlay

**Files:**
- Modify: `packages/summon/src/client/components/battle/BattleOverlay.tsx`

- [ ] **Step 1: Read `inTutorialLead` from store**

```typescript
const inTutorialLead = useGameStore((s) => s.inTutorialLead);
```

- [ ] **Step 2: Skip EC recording when `inTutorialLead` is true**

In `handleAnswerSubmit`, wrap the error correction calls:

```typescript
// Only trigger EC protocol during normal gameplay and Test phase
if (!inTutorialLead) {
  // existing EC logic (recordWrongAnswer, etc.)
}
```

- [ ] **Step 3: Skip accuracy window updates when `inTutorialLead` is true**

If `updateTierMastery` is called from the answer flow, guard it:

```typescript
// Only update accuracy during Test phase and normal gameplay
if (!inTutorialLead) {
  // update accuracyWindow
}
```

- [ ] **Step 4: Lint and commit**

```bash
git add packages/summon/src/client/components/battle/BattleOverlay.tsx
git commit -m "feat: suppress EC and accuracy tracking during tutorial Lead phase"
```

---

## Task 6: AnswerOverlay Scaffold Support

**Files:**
- Modify: `packages/summon/src/client/components/battle/AnswerOverlay.tsx`

- [ ] **Step 1: Add `scaffold` prop**

```typescript
interface AnswerOverlayProps {
  onSubmit: (...) => void;
  scaffold?: React.ReactNode;
}
```

- [ ] **Step 2: Render scaffold above problem display when present**

Insert `{scaffold && <div style={{ marginBottom: "var(--space-md)" }}>{scaffold}</div>}` before the problem `<div>` in the form.

- [ ] **Step 3: Lint and commit**

```bash
git add packages/summon/src/client/components/battle/AnswerOverlay.tsx
git commit -m "feat: AnswerOverlay accepts scaffold prop for tutorial Lead phase"
```

---

## Task 7: TutorialFight Orchestrator

**Files:**
- Create: `packages/summon/src/client/components/tutorial/TutorialFight.tsx`

- [ ] **Step 1: Build the orchestrator component**

`TutorialFight` reads tutorial state from store and renders the appropriate phase:

**Model phase:**
- Pre-generates problems via `generateTutorialProblems`
- Renders `BattleScene` with tutorial enemy (🎯)
- Displays problem card auto-animated to center
- Renders `MathVisualization` showing the counting
- Auto-fills answer, triggers `applyTutorialDamage`, auto-advances
- After all Model problems: calls `advanceTutorialPhase()` (→ Lead, or → Test if Lead is 0)

**Lead phase:**
- Renders `BattleScene` + card hand + answer overlay with `MathVisualization` as scaffold prop
- On correct: `applyTutorialDamage`, advance to next Lead problem
- On wrong: replay MathVisualization, max 3 retries, then show answer (mini-model)
- After all Lead problems: calls `advanceTutorialPhase()` → Test

**Test phase:**
- Renders full `BattleOverlay` (reused as child component) — standard gameplay
- `inTutorialLead` is false, so EC and accuracy work normally
- On wrong: brief re-model (MathVisualization), then student retries. Max 2 re-models per problem, then show answer and advance
- After all Test problems (or enemy HP depleted): calls `completeTutorial()` → map

**Phase labels:** "Watch This!", "Your Turn!", "Now You!" — fade after 1.5s.

- [ ] **Step 2: Lint and commit**

```bash
git add packages/summon/src/client/components/tutorial/TutorialFight.tsx
git commit -m "feat: TutorialFight orchestrator — Model→Lead→Test with phase management"
```

---

## Task 8: BattlePage and BattleScene Integration

**Files:**
- Modify: `packages/summon/src/client/pages/BattlePage.tsx`
- Modify: `packages/summon/src/client/components/battle/BattleScene.tsx`

- [ ] **Step 1: BattlePage — start tutorial on session init**

Replace the auto-start of node 0 with tutorial start:

```typescript
import { computeTutorialDepth, getTutorialConfig } from "../../engine/tutorial-system.js";

// In session init useEffect, after creating session:
const mastery = progress.tierMastery[currentTier as Tier];
const depth = computeTutorialDepth(mastery?.accuracyWindow ?? []);
const config = getTutorialConfig(depth, currentTier);
useGameStore.getState().startTutorial(config);
// Do NOT call advanceToNode(0) or startEncounter here
```

Add `runPhase === "tutorial"` render branch:

```typescript
if (runPhase === "tutorial") {
  return (
    <div style={{ position: "relative", width: "100%", height: "100vh", overflow: "hidden" }}>
      <TutorialFight />
    </div>
  );
}
```

After tutorial completes (`runPhase` transitions to `"map"`), the existing map phase renders normally.

- [ ] **Step 2: BattleScene — tutorial enemy emoji and HP**

```typescript
const runPhase = useGameStore((s) => s.runPhase);
const tutorialEnemyHp = useGameStore((s) => s.tutorialEnemyHp);
const tutorialEnemyMaxHp = useGameStore((s) => s.tutorialEnemyMaxHp);
const isTutorial = runPhase === "tutorial";

const displayHp = isTutorial ? tutorialEnemyHp : enemyHp;
const displayMaxHp = isTutorial ? tutorialEnemyMaxHp : enemyMaxHp;
const enemyEmoji = isTutorial ? "🎯" : (displayHp <= 0 ? "💥" : "👾");
```

- [ ] **Step 3: Lint, test, commit**

```bash
pnpm lint:fix && pnpm lint && pnpm --filter summon test
git add packages/summon/src/client/pages/BattlePage.tsx packages/summon/src/client/components/battle/BattleScene.tsx
git commit -m "feat: integrate tutorial into BattlePage — tutorial phase before map start"
```

---

## Task 9: End-to-End Verification

- [ ] **Step 1: First encounter test** — clear localStorage, play. Verify full Model→Lead→Test at "first" depth.
- [ ] **Step 2: Confident test** — fill accuracy window >80%, verify quick tutorial (~15s).
- [ ] **Step 3: Struggling test** — fill accuracy window <50%, verify deep tutorial with re-modeling.
- [ ] **Step 4: Lead-phase wrong answer** — verify NO EC protocol triggers, accuracy window unchanged.
- [ ] **Step 5: Test-phase wrong answer** — verify accuracy window IS updated.
- [ ] **Step 6: Full test suite**

```bash
pnpm -r test && pnpm lint && pnpm --filter summon build
```

- [ ] **Step 7: Final commit**

```bash
git add -A && git commit -m "feat: tutorial fight system complete — adaptive math teaching per map"
```
