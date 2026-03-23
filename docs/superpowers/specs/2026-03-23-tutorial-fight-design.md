# Tutorial Fight System — Design Spec

## Summary

Every map in an ascension begins with a tutorial fight that teaches the math concept for that ascension's tier. The tutorial uses the game's own visual language (stars, damage, HP bars) rather than external metaphors. Tutorial depth adapts to the student's demonstrated competence — deeper for struggling students, lighter for confident ones, and always full-depth when a new math concept is introduced.

## Core Principles

1. **The game IS the teaching tool.** No external visuals (apples, abstract number lines). Stars are counting objects, HP bars show subtraction, damage numbers connect answers to consequences.
2. **DI sequence: Model → Lead → Test.** The student watches, then tries with help, then tries alone.
3. **Adaptive depth.** Tutorial intensity scales with performance, not map position. A first-time student gets full teaching; a returning expert gets a quick warm-up; a struggling student gets re-engagement.
4. **No new interaction patterns.** The student always types answers in the same input. The visual scaffolding IS the hint — no ghost answers, no special tap mechanics.

## Relationship to Existing Tutorial

The existing `TutorialOverlay` + `useTutorial` hook teaches **game mechanics** (tap a card, type answer, enemy intent). The new tutorial fight teaches **math concepts**. They serve different purposes:

- **Game mechanics tutorial** (existing): runs once globally on first-ever fight. Stored in `localStorage`. Teaches interaction.
- **Math tutorial fight** (this spec): runs at the start of every map. Depth adapts per tier. Teaches math.

The game mechanics tutorial fires during the first tutorial fight's Lead/Test phases (they overlap naturally — the student is tapping cards and typing answers for the first time). After the mechanics tutorial completes (localStorage flag), only the math tutorial remains.

## DI-1 Exception: Model Phase

GOLDEN.md DI-1 states: "A card cannot be played without the student correctly solving its attached problem." The Model phase intentionally violates this by auto-playing a card with the answer pre-filled. This is a controlled exception implementing DI's own "Model" instructional step — the student must watch, not solve. The exception is limited to 1-2 problems per tutorial and never occurs during actual gameplay.

## Structure

### Where It Appears

- **Every map** in every ascension starts with a tutorial fight before node 0.
- The tutorial fight has its own enemy (visually distinct — friendly/training vibe).
- Defeating the tutorial enemy unlocks the map.
- Confident students finish in ~15 seconds. No skip button — the tutorial IS the teaching.

### Tutorial Completion Tracking

Tutorial depth is tracked **per tier** using the existing `accuracyWindow` in `TierMasteryState`. No new persistent state is needed.

- Per tier: uses `accuracyWindow.length` to detect first encounter, accuracy to detect depth level.
- No localStorage for math tutorial — it recomputes depth each time from the mastery data.

### Three Phases

#### Phase 1: MODEL — "Watch This!"

No student input. A card auto-plays:

1. Card lifts and centers (same animation as normal card play).
2. Problem revealed: e.g., `3 + 5 = ?`
3. **Visual counting animation** (component name: `MathVisualization`):
   - **Addition (Tier 1, 2):** 3 stars appear on the left, 5 stars slide in from the right. Stars merge and a counter pulses: 1, 2, 3... 8. Answer fills in.
   - **Subtraction (Tier 4, 5):** Segmented HP bar shows 9 segments. Card shows `9 - 4 = ?`. 4 segments flash and disappear. Remaining segments count: 1, 2... 5.
   - **Missing addend (Tier 3):** Segmented HP bar shows 7 total, 3 segments already dark. Gap pulses. `? + 3 = 7`. Count the gap: 1, 2, 3, 4. Answer = 4.
   - **Mixed (Tier 6):** Uses whichever visualization matches the operation type.
4. Hero attacks, enemy HP drops — connecting the math to the game consequence.

**Duration:** ~4-6 seconds per model problem. Student watches. Auto-advances.

#### Phase 2: LEAD — "Your Turn, With Help!"

Student taps a card and types the answer, but with visual scaffolding:

1. Card opens the answer overlay (normal flow).
2. Above the input field, the `MathVisualization` animation plays — same visuals as Model.
3. The animation counts at a pace the student can follow along with.
4. **Student types the answer themselves.** The visual is the scaffold, not the answer.
5. If wrong: the counting animation replays with the correct grouping highlighted. Max 3 retries per problem, then the answer is shown (mini-Model) and the student types it to confirm.
6. Animation speed adapts: slower on first attempt, faster on repeats within the same session.

**Error handling during Lead phase:** Wrong answers do NOT trigger the standard DI-3 error correction protocol (model→test→delayed test). Lead phase has its own lighter correction: replay counting → retry. The EC protocol only activates during normal gameplay (Test phase and map fights). This is because Lead-phase errors are expected — the student is still learning.

**Accuracy tracking:** Lead-phase answers are NOT counted in the `accuracyWindow`. Only Test-phase and normal gameplay answers feed the adaptive system.

**Count:** 2 problems per Lead phase (at full depth).

#### Phase 3: TEST — "Now You!"

Student solves independently. No counting animation. Standard gameplay.

1. 1-2 problems, no scaffolding.
2. The tutorial enemy's remaining HP is calibrated so these problems defeat it.
3. Correct → brief celebration → map unlocks.
4. Wrong → brief re-model of that specific problem (mini Model: counting animation replays with answer), then student retries. Max 2 re-models per problem.
5. Test-phase answers ARE counted in `accuracyWindow` — they feed the adaptive system for next tutorial.

### Tutorial Enemy HP Formula

Tutorial enemy HP is computed to match the total problems across all phases:

```
tutorialEnemyHp = totalProblems * tierConfig.damageOnCorrect
```

| Depth | Model | Lead | Test | Total Problems | HP (Tier 1, dmg=3) |
|---|---|---|---|---|---|
| Confident | 1 | 0 | 1 | 2 | 6 |
| Learning | 1 | 2 | 2 | 5 | 15 |
| Struggling | 2 | 3 | 2 | 7 | 21 |
| First | 2 | 2 | 2 | 6 | 18 |

Model-phase problems deal damage automatically. Lead/Test problems deal damage on correct answers. If the student gets a Lead/Test problem wrong and retries, the retry deals damage on success — so the enemy always dies by the end.

### Adaptive Depth

Based on `accuracyWindow` for the current tier:

| Level | Trigger | Model | Lead | Test |
|---|---|---|---|---|
| **Confident** | ≥20 entries AND >80% accuracy | 1 quick model (2s, fast animation) | Skipped | 1 problem |
| **Learning** | ≥20 entries AND 50–80% accuracy | 1 model | 2 guided problems | 2 problems |
| **Struggling** | ≥20 entries AND <50% accuracy | 2 models | 3 guided problems | 2 problems + re-model on errors |
| **First encounter** | <20 entries for this tier | 2 models | 2 guided problems | 2 problems |

**Partial window:** If fewer than 20 entries exist but more than 0, treat as "First encounter" — the student has started but doesn't have enough data for a reliable accuracy read.

**Re-engagement:** Transitions happen silently. No UI indication of depth change.

**Constants:**
```typescript
const TUTORIAL_CONFIDENT_THRESHOLD = 0.8;
const TUTORIAL_STRUGGLING_THRESHOLD = 0.5;
const TUTORIAL_MIN_WINDOW = 20; // MASTERY_WINDOW_SIZE
```

## Visual Design

### Tutorial Enemy

- Placeholder: 🎯 (target dummy) emoji. Will be replaced with a sprite.
- Lower HP than standard fights (see formula above).
- Same `BattleScene` component, different emoji/sprite.

### MathVisualization Component (NEW)

The core visual teaching element. Named `MathVisualization` (not `StarCounter`, which is the existing HUD element).

```typescript
interface MathVisualizationProps {
  type: "star-count" | "hp-subtract" | "hp-gap";
  operandA: number;
  operandB: number;
  answer: number;
  speed: "slow" | "normal" | "fast"; // slow=first model, fast=confident
  onComplete: () => void;
}
```

- **star-count:** Renders two groups of star emojis, merges them, counts total. For addition.
- **hp-subtract:** Renders a segmented bar, removes N segments with animation. For subtraction.
- **hp-gap:** Renders a segmented bar with a gap, counts the gap. For missing addend.

**Accessibility (prefers-reduced-motion):** When reduced motion is preferred, the counting animation is replaced with a static display: all stars shown at once with the counter showing the final number. The grouping is still visible (3 | 5 → 8) but without sequential animation. The teaching is preserved through spatial grouping rather than temporal sequencing.

### Segmented HP Bar Component (NEW)

A new component for tutorial use (does not replace the existing percentage-based HP bar in normal gameplay):

```typescript
interface SegmentedHPBarProps {
  total: number;
  highlighted: number[]; // indices of highlighted segments
  dimmed: number[];      // indices of dimmed/removed segments
  gapStart?: number;     // for missing addend: where the "?" gap starts
  gapEnd?: number;
}
```

Used only during tutorial Model/Lead phases for subtraction and missing addend visualization.

### Answer Overlay — Scaffold Mode

When in Lead phase, the answer overlay gains the `MathVisualization` above the input:

```
┌─────────────────────────┐
│     ⭐⭐⭐ + ⭐⭐⭐⭐⭐   │  ← MathVisualization
│        1 2 3 4 5 6 7 8  │  ← counter pulses
│                          │
│       3 + 5 = ?          │  ← problem (same as normal)
│        [  8  ]           │  ← input (same as normal)
│       [ Submit ]         │
└─────────────────────────┘
```

The scaffold section is only present during Lead phase. During Test phase and normal gameplay, the overlay is unchanged.

## Integration Points

### Run Map Flow

Current: Session init → `advanceToNode(0)` → `startEncounter(node 0)`.
New: Session init → `runPhase: "tutorial"` → tutorial fight → tutorial complete → `goToMap()` → player selects node.

The tutorial fight renders in `BattlePage` when `runPhase === "tutorial"`. It uses the same `BattleScene` component with a different enemy emoji.

### State Changes

```typescript
// New additions to GameStoreState
tutorialPhase: "model" | "lead" | "test" | "complete";
tutorialDepth: "confident" | "learning" | "struggling" | "first";
tutorialProblemIndex: number;
tutorialProblemsInPhase: number; // how many problems in current phase
```

New actions:
```typescript
startTutorial: (depth: TutorialDepth) => void;
advanceTutorialPhase: () => void;
advanceTutorialProblem: () => void;
completeTutorial: () => void;
```

### Tier-Specific Visualization Config

```typescript
const TIER_VISUALIZATION: Record<Tier, MathVisualizationProps["type"]> = {
  [Tier.ADDITION_BASIC]: "star-count",
  [Tier.ADDITION_ADVANCED]: "star-count",
  [Tier.MISSING_ADDEND]: "hp-gap",
  [Tier.SUBTRACTION_BASIC]: "hp-subtract",
  [Tier.SUBTRACTION_ADVANCED]: "hp-subtract",
  [Tier.MIXED]: "per-problem", // determined by operation type
};
```

## What's Deferred

- Sound effects synced to counting animations (add after visual is working)
- Sprite-based tutorial enemy (emoji placeholder first)
- Analytics on tutorial completion rates
- Per-problem timing data for adaptive speed tuning
- Localization of the minimal text strings ("Watch This!", "Your Turn!", "Now You!")

## Success Criteria

1. A first-time student can complete the tutorial and understand what to do in the first real fight without external help.
2. A returning confident student gets through the tutorial in under 15 seconds.
3. A struggling student gets additional modeling without feeling punished or singled out.
4. The tutorial uses only game elements — no external metaphors that break immersion.
5. All teaching connects math operations to visible game consequences (damage, HP, stars).
6. Lead-phase errors don't trigger the DI-3 error correction protocol.
7. Only Test-phase answers feed the accuracy tracking for adaptive depth.
