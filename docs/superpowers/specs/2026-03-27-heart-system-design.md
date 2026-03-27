# Heart-Based Enemy Health System

> Replaces numeric HP bars with a heart-based system. Removes shape matching. Simplifies damage to a binary full/half heart mechanic driven by comparison challenge (intent) matching.

## Core Mechanics

### Heart Counts (Fixed Per Enemy Type)

| Enemy Type | Hearts | Internal Units (half-hearts) |
|-----------|--------|------------------------------|
| Standard  | 3      | 6                            |
| Mystery   | 4      | 8                            |
| Boss      | 5      | 10                           |

Heart counts do **not** scale with ascension. Difficulty increases come from pedagogical content (harder math), not inflated game mechanics.

### Damage Rules

| Condition | Damage | Internal |
|-----------|--------|----------|
| Correct answer + match intent | 1 full heart | -2 units |
| Correct answer + miss intent | 0.5 heart | -1 unit |
| Wrong answer | 0 | EC triggers |
| Error correction card (correct) | 1 full heart | -2 units (intent hidden) |

### Internal Representation

Hearts stored as half-heart integer units. No floats.

- 3-heart enemy = 6 half-heart units
- Full heart hit = -2 units
- Half heart hit = -1 unit
- Enemy defeated when units reach 0

### Error Correction Interaction

When an error correction (EC) card is active:
- Comparison challenge display is **hidden** (no intent text shown)
- Correct EC answer always deals **1 full heart** regardless of any intent state
- This keeps the student focused on the correction, not the bonus mechanic

## UI Rendering

### Heart Display

- Row of heart icons positioned above the enemy sprite (where HP bar currently sits), below comparison challenge text
- Uses `Heart.png` from the Ninja Adventure asset pack — sprite strip with states: full (red), half (half-red), empty (dark)
- Hearts render left-to-right, filling from left
- Max 5 hearts on screen (boss) — fits within the ~120px width currently allocated

### Asset Source

- Source: `/Users/normanettedgui/Downloads/Ninja Adventure - Asset Pack/Ui/Receptacle/Heart.png`
- Destination: `packages/summon/public/sprites/ui/heart.png`
- Sprite strip with multiple heart states — slice into 3 frames: full, half, empty
- Render via CSS `background-position` or pre-sliced individual images

### Damage Animation

- On hit: rightmost non-empty heart pulses (brief scale + color flash) before updating to half or empty state
- Floating damage indicator: heart icon (full or half) floats up from enemy — replaces numeric floating text
- All animations under 800ms (GOLDEN QA-1)
- No animation during answer input overlay (GOLDEN QA-1)

## Removal Scope

### Shape Matching — Full Removal

Remove the entire shape matching mechanic:
- `shapePattern` arrays from all tier configs
- `shapeMatchingActive` flag and all checks
- `ShapeType` and related types
- Shape matching logic in `calculateDamage()`
- All shape matching test cases
- Shape-related UI rendering (if any)

Keep historical references in ADRs/decisions docs noting it was removed.

### Numeric HP System — Full Replacement

| Remove | Replace With |
|--------|-------------|
| `enemyHp: number` | `enemyHearts: number` (half-heart units) |
| `enemyMaxHp: number` | `enemyMaxHearts: number` (half-heart units) |
| `damageOnCorrect` per tier | Fixed 2 or 1 (full/half heart in units) |
| `standardEnemyHp: [min, max]` ranges | Fixed heart count per enemy type |
| `bossEnemyHp: [min, max]` ranges | Fixed heart count per enemy type |
| `hpScale` ascension multiplier | Removed (no scaling) |
| `MYSTERY_ROOM_HP_MULTIPLIER` | Removed (mystery = 4 hearts, fixed) |
| HP bar div + numeric display | Heart row component |
| Floating damage number | Floating heart icon |

### Comparison Challenge — Simplified

| Remove | Keep/Change |
|--------|------------|
| +50% bonus damage multiplier | Binary: match = full heart, miss = half heart |
| — | Generation logic (unchanged) |
| — | Matching logic (unchanged) |
| — | Adaptive hint system (unchanged) |
| — | Audio narration (unchanged) |
| — | Hide display when EC card is active (new) |

## Files Affected

### Engine Layer

| File | Changes |
|------|---------|
| `engine/combat.ts` | Replace `calculateDamage()` with heart-based damage. Remove shape matching. |
| `engine/combat.test.ts` | Rewrite damage tests for 1/0.5 heart system. Remove shape tests. |
| `engine/comparison-challenge.ts` | Remove +50% bonus. Add EC suppression logic. |
| `engine/run-map.ts` | Replace HP generation with fixed heart assignment. Remove `hpScale`, `MYSTERY_ROOM_HP_MULTIPLIER`. |

### Shared Layer

| File | Changes |
|------|---------|
| `shared/tier-config.ts` | Remove `damageOnCorrect`, `shapePattern`, `shapeMatchingActive`, HP ranges. |
| `shared/types.ts` | Replace `enemyHp`/`enemyMaxHp` with `enemyHearts`/`enemyMaxHearts`. Remove shape types. |

### Client Layer

| File | Changes |
|------|---------|
| `client/components/battle/BattleScene.tsx` | Replace HP bar with heart row component. |
| `client/components/battle/BattleOverlay.tsx` | Remove shape matching from answer processing. Remove +50% bonus calc. Hide comparison during EC. |
| `client/state/game-store.ts` | Update state shape and damage application logic. |
| `client/components/tutorial/SegmentedHPBar.tsx` | Keep — used for subtraction/missing-addend visualization in tutorials, not enemy HP. Unaffected by this change. |

### Assets

| Action | Path |
|--------|------|
| Copy | Ninja pack `Heart.png` → `packages/summon/public/sprites/ui/heart.png` |

## What Stays Unchanged

- Comparison challenge generation and display (drives full/half heart mechanic)
- Adaptive hint system (still based on intent match rate)
- Error correction 3-step protocol (DI-3 — unchanged, just always full heart + hidden intent)
- All audio narration for comparisons
- Star system (sole consequence model, unaffected)
- Energy system (3 per turn)
- Hand size (5 cards)
- All DI constraints (DI-1 through DI-7)

## GOLDEN Requirements Compliance

| Constraint | Impact |
|-----------|--------|
| DI-1 (math IS the action) | Unchanged — still must solve to play |
| DI-2 (no multiple choice/hints) | Unchanged |
| DI-3 (error correction protocol) | Unchanged — EC cards now always deal full heart, intent hidden |
| DI-7 (no lose state) | Unchanged — hearts are enemy health, not player health |
| QA-1 (animations < 800ms) | Heart animations designed within limit |
| PF-2 (100ms visual response) | Heart update is local state, no server dependency |
