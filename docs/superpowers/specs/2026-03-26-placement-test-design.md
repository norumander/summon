# Placement Test Design — Adaptive Skill Assessment

**Date:** 2026-03-26
**Status:** Approved
**Scope:** Optional first-login placement test with up-only adaptive staircase

---

## Overview

An optional placement test offered to new users after onboarding. Runs an up-only adaptive staircase through Tiers 1-6 with 4 problems per tier. Students who pass a tier (≥3/4 correct) advance to the next. The test stops at the first failed tier. Passing tiers are seeded as mastered in `StudentProgress`, and corresponding ascensions are unlocked.

Based on Direct Instruction placement methodology from NIFDI / Engelmann's *Connecting Math Concepts*: assess skill proficiency (not age), place at the highest level the student can handle, never place too high (discouraging), allow advancement through mastery.

---

## User Flow

```
Onboarding complete (name, avatar, grade saved)
  → Placement offer screen:
    "Want to take a quick test to skip ahead? Or start from the beginning?"
    [Take the Test]  [Start from the Beginning]

  → [Start from the Beginning]
    → Navigate to /home, Tier 1 / Ascension 1 (existing behavior)

  → [Take the Test]
    → Navigate to /placement
    → Tier 1: 4 problems (sums ≤ 10)
      → ≥3 correct → advance to Tier 2
      → <3 correct → STOP
    → Tier 2: 4 problems (sums 11-18)
      → ≥3 correct → advance to Tier 3
      → <3 correct → STOP
    → Tier 3: 4 problems (missing addend)
      → ≥3 correct → advance to Tier 4
      → <3 correct → STOP
    → Tier 4: 4 problems (subtraction ≤ 10)
      → ≥3 correct → advance to Tier 5
      → <3 correct → STOP
    → Tier 5: 4 problems (subtraction 11-18)
      → ≥3 correct → advance to Tier 6
      → <3 correct → STOP
    → Tier 6: 4 problems (mixed operations)
      → ≥3 correct → all tiers passed
      → <3 correct → STOP

    → Results screen:
      "You placed into [Ascension Name]!"
      Shows which tiers were passed with checkmarks
      [Start Playing] → Navigate to /home
```

---

## Placement Test Screen (Route: `/placement`)

Clean assessment UI — no game chrome:

- **Problem display**: Large text (≥48px, same as answer overlay), centered
- **Input**: Single numeric text field, auto-focused, numeric keypad on mobile
- **Progress indicator**: Step bar showing Tiers 1-6, current tier highlighted, passed tiers checked
- **Tier label**: Current tier name shown (e.g., "Addition: Sums to 10")
- **Problem counter**: "Problem 3 of 4" within current tier
- **Feedback**: Brief correct/wrong indicator (checkmark or X, 500ms delay) then auto-advance to next problem
- **No timer visible** (DI-6)
- **No error correction** (assessment, not instruction)
- **No stars, HP, enemy, cards, or battle canvas**
- **No narration** (fast flow — test should take ~2 minutes)
- **Submit**: Enter key or submit button

### DI-7 Compliance (No Failure Language)

- When the test stops at a failed tier, the results screen says:
  - "This is where your adventure begins!" (not "You failed Tier N")
  - Passed tiers shown with checkmarks and tier names
  - The failed tier is not highlighted or called out

---

## Scoring and Placement Logic

### Per-Tier Assessment

- **Problems per tier**: 4
- **Pass threshold**: ≥3 correct (75%)
- **Max problems total**: 24 (4 × 6 tiers)
- **Minimum problems**: 4 (if student fails Tier 1)

### Placement Rules

- Test advances tier-by-tier in order (1 → 2 → 3 → 4 → 5 → 6)
- First tier with <3/4 correct: test stops
- Student is placed at the **highest tier they passed**
- If student fails Tier 1: placed at Tier 1 (same as skipping the test)
- If student passes all 6 tiers: all ascensions unlocked

### Problem Generation

Reuse the existing `generateProblem` function with a minimal snapshot:
- No error correction queue (empty)
- No SRS items (empty)
- No massed practice state
- No hand deduplication needed (problems shown one at a time)
- Tier is explicitly set to the tier being tested
- Same operand constraints apply per `TIER_CONFIGS`

Problems within a tier should not repeat (track used `problemId`s per tier).

---

## Mastery Seeding

When the test completes, for each tier the student **passed**:

1. `tier_mastery[tier].is_mastered = true`
2. `tier_mastery[tier].mastered_at = new Date().toISOString()`
3. `tier_mastery[tier].accuracy_window = Array(20).fill(true)` — synthetic 100% accuracy so the rolling window gate reads as mastered
4. `tier_mastery[tier].regression_flag = false`
5. Create an SRS entry for the tier (triggers distributed practice in future sessions)

For the tier where the student stopped (failed or not reached): leave mastery state empty. Normal gameplay begins there.

### Server Persistence

Mastery seeding is applied client-side to `StudentProgress` state and synced to the server via the existing `/game/sync` endpoint or a dedicated `PUT /users/me/progress` call. The server validates that the placement was legitimate (anti-cheat is not a V1 concern but the seeding should go through the normal persistence path).

---

## Ascension Unlocking

Ascensions map 1:1 to tiers:

| Tiers Passed | Ascensions Unlocked | Starting Point |
|---|---|---|
| None (failed Tier 1) | Ascension 1 only | Same as skipping test |
| Tier 1 | Ascensions 1-2 | Can start at Ascension 2 |
| Tiers 1-2 | Ascensions 1-3 | Can start at Ascension 3 |
| Tiers 1-3 | Ascensions 1-4 | Can start at Ascension 4 |
| Tiers 1-4 | Ascensions 1-5 | Can start at Ascension 5 |
| Tiers 1-5 | Ascensions 1-6 | Can start at Ascension 6 |
| Tiers 1-6 | All unlocked | All content available |

The student chooses which ascension to play from the home screen. They can always go back to earlier ascensions.

---

## Placement Test Engine (`placement-test.ts`)

Pure TypeScript module (no React, no Pixi) — follows the same pattern as other engine modules.

### State

```typescript
interface PlacementTestState {
  currentTier: Tier;           // Which tier is being tested
  problemIndex: number;        // 0-3 within current tier
  correctCount: number;        // Correct answers in current tier
  results: Map<Tier, boolean>; // Pass/fail per tier
  currentProblem: Problem | null;
  isComplete: boolean;
  usedProblemIds: Set<string>; // No repeats within a tier
}
```

### Functions

- `createPlacementTest(): PlacementTestState` — Initialize at Tier 1
- `generatePlacementProblem(state): Problem` — Generate next problem for current tier
- `submitPlacementAnswer(state, answer): PlacementTestState` — Process answer, advance problem/tier, or complete
- `getPlacementResults(state): { passedTiers: Tier[], placedAt: Tier }` — Final results

### Advancement Logic

```
On answer submit:
  increment problemIndex
  if correct: increment correctCount

  if problemIndex >= 4:  // Tier complete
    if correctCount >= 3:  // Passed
      record tier as passed
      if currentTier < 6:
        advance to next tier, reset problemIndex and correctCount
      else:
        complete (all tiers passed)
    else:  // Failed
      complete (place at last passed tier)
```

---

## Demo Retake

When `DEMO_SKIP_FIGHT` flag is true, add a "Retake Placement Test" button on the home screen. This:
1. Resets the student's `tier_mastery` to empty (all tiers unmastered)
2. Resets ascension unlock state to Ascension 1 only
3. Navigates to `/placement`

This allows testing the placement flow repeatedly without creating new accounts.

---

## What Changes

| Component | Change |
|---|---|
| **New**: `src/engine/placement-test.ts` | Placement test state machine and scoring |
| **New**: `src/engine/placement-test.test.ts` | Tests for all placement scenarios |
| **New**: `src/client/pages/PlacementPage.tsx` | Placement test UI (route: `/placement`) |
| **New**: `src/client/pages/PlacementOfferPage.tsx` | "Skip ahead?" choice screen (route: `/placement-offer`) |
| **Modify**: `src/client/pages/OnboardingPage.tsx` | Navigate to `/placement-offer` instead of `/home` after profile save |
| **Modify**: `src/client/state/game-store.ts` | `seedPlacementMastery(passedTiers)` action |
| **Modify**: `src/client/pages/HomePage.tsx` | "Retake Placement Test" button (demo flag only) |
| **Modify**: Router config | Add `/placement` and `/placement-offer` routes |

---

## DI Compliance

| Constraint | Impact | Status |
|---|---|---|
| DI-1: Math IS game action | Typed numeric answer required in placement | Safe |
| DI-2: No hints/skip/MC | Single text input, no assistance | Safe |
| DI-3: Error correction | Skipped during placement (assessment only) — EC activates in normal gameplay | Safe |
| DI-4: Compound mastery gate | Placement seeds synthetic mastery; normal gate applies going forward | Safe |
| DI-5: Preskill gating | Tiers tested in order; preskills inherently satisfied | Safe |
| DI-6: No visible timer | No timer shown | Safe |
| DI-7: No failure language | Results framed positively ("Your adventure begins here!") | Safe |

---

## Out of Scope

- Timed fluency measurement (response times recorded silently per DI-6 but not used for placement)
- Downward testing (students opted in voluntarily)
- Placement for returning users (first login only, plus demo retake)
- Server-side anti-cheat validation of placement results
- Analytics/reporting on placement outcomes
