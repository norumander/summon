# Polish Phase Design — Pixel Art RPG Aesthetic

**Date:** 2026-03-26
**Status:** Approved
**Scope:** Sprites, backgrounds, VFX, SFX, music, answer overlay visualization

---

## Overview

Replace all placeholder visuals (emoji characters, CSS gradient backgrounds, synthesized SFX) with a cohesive pixel art RPG aesthetic. The battle scene moves from CSS/DOM to a Pixi.js canvas with a DOM overlay for cards and UI. Audio gets chiptune SFX and background music. The answer overlay gains pixel art object visualizations that reinforce number sense.

## Art Direction

- **Style:** Pixel art, retro RPG (GBA-era)
- **Sprite resolution:** 32x32 base, rendered at 2-4x scale with nearest-neighbor interpolation
- **Palette:** Dark dungeon tones with bright accents per tier. Consistent with existing CSS variables (`--color-bg: #0f0f1a`, `--color-accent: #f0c040`)
- **Asset source:** Free asset packs (itch.io, OpenGameArt). Designed for easy replacement with custom art later.

---

## 1. Battle Scene — Pixi.js Canvas

### Layout: Pokemon-Style First-Person

The battle canvas renders:
- **Enemy front sprite** — center-top, 32x32 scaled to ~128x128 (4x). The focal point.
- **Hero back sprite** — bottom-center, 32x32 scaled to ~96px wide. Partial view (cropped at bottom edge). Kid wizard character.
- **Background** — full-canvas pixel art environment, scaled to fill.
- **VFX layer** — particles, damage floats, screen shake rendered in Pixi.

The existing DOM overlay sits on top of the canvas unchanged:
- Card hand (bottom)
- Star counter (top-left)
- Energy pips
- End turn button
- Answer overlay (modal, on top of everything)

### Replacing BattleScene.tsx

The current `BattleScene.tsx` (emoji-based, CSS transitions, `window.__showDamage` global, 50ms polling interval) is replaced entirely by a Pixi.js `Application` mounted in a React wrapper component. This resolves code review issues C-3 (global coupling) and I-3 (polling interval).

**Communication pattern:** Replace `window.__showDamage` and module-level `pendingAnim` with a typed event emitter or Zustand slice. The React overlay dispatches animation commands; the Pixi canvas consumes them. No globals, no polling.

### Pixi.js Integration Pattern

```
<BattleCanvas>          ← React wrapper, creates Pixi Application
  ├── Background        ← Pixi Sprite (full-canvas, per-tier)
  ├── EnemySprite       ← Pixi AnimatedSprite (idle, hit, defeat)
  ├── HeroSprite        ← Pixi Sprite (back view, bob animation)
  ├── VFXContainer      ← Pixi Container (particles, damage floats)
  └── (DOM overlay is a sibling div, positioned over canvas via CSS)
```

The `@pixi-engine/core` AnimationFSM drives enemy sprite states (idle → hit → defeat). It's already implemented and tested but currently unused — this is where it gets wired in.

---

## 2. Sprite System

### Sprite Manifest

A JSON config file maps game entities to sprite assets. No sprite references in code — all config-driven.

```
public/sprites/
  manifest.json          ← maps entity IDs to sprite sheets + animation defs
  enemies/
    slime.png            ← sprite sheet (idle 4 frames, hit 2 frames, defeat 3 frames)
    goblin.png
    skeleton.png
    bat.png
    crystal-golem.png    ← mystery room enemy
    boss-tier1.png       ← through boss-tier6.png
  hero/
    wizard-back.png      ← hero back sprite (idle 2 frames)
  backgrounds/
    tier1-forest.png
    tier2-cave.png
    tier3-castle.png
    tier4-swamp.png
    tier5-volcano.png
    tier6-tower.png
  vfx/
    hit-spark.png        ← small sprite sheet for particle effects
    star-burst.png
    defeat-poof.png
  objects/               ← answer overlay visualization items
    potion.png           ← tier 1
    coin.png             ← tier 2
    gem.png              ← tier 3
    crystal.png          ← tier 4
    flame.png            ← tier 5
    star.png             ← tier 6
```

### Manifest Format

```json
{
  "enemies": {
    "slime": {
      "sheet": "enemies/slime.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.1, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.12, "loop": false }
      }
    }
  },
  "standardEnemyPool": ["slime", "goblin", "skeleton", "bat"],
  "mysteryEnemy": "crystal-golem",
  "tierBosses": {
    "1": "boss-tier1",
    "2": "boss-tier2"
  }
}
```

### Enemy Assignment

- **Standard fights:** Randomly pick from `standardEnemyPool` (3-4 enemies). No repeats within a single run map.
- **Mystery rooms:** Always `mysteryEnemy` (visually distinct — glowing/enchanted aesthetic).
- **Bosses:** `tierBosses[currentTier]`. Each tier has a unique boss. Bosses are visually larger (rendered at 5x scale instead of 4x) and more menacing.

### Enemy Count

| Type | Count | Notes |
|------|-------|-------|
| Standard enemies | 3-4 | Rotate per map, no repeats within a run |
| Mystery enemy | 1 | Visually distinct from standard |
| Tier bosses | 6 | One per tier, escalating design |
| **Total** | **10-11** | |

### Hero

Single character: kid wizard (young adventurer with wizard hat and robe). Only the back sprite is needed for the Pokemon-style view. 2-frame idle bob animation.

---

## 3. Backgrounds

Six pixel art battle backgrounds, one per tier:

| Tier | Environment | Mood |
|------|-------------|------|
| 1 | Forest clearing | Friendly, bright greens |
| 2 | Cave entrance | Slightly darker, earth tones |
| 3 | Castle courtyard | Stone walls, banners |
| 4 | Swamp | Murky greens, fog |
| 5 | Volcano | Reds, lava glow |
| 6 | Dark tower | Purple/black, ominous |

Backgrounds are static pixel art images, scaled to fill the canvas with nearest-neighbor interpolation. No parallax or animation needed for V1 (but the Pixi.js container structure supports adding it later).

**Fallback:** If suitable free assets can't be found for all 6, fall back to a single high-quality background with per-tier color tinting (hue rotation via Pixi.js ColorMatrixFilter).

---

## 4. Cards

### Hand (Unchanged)

Cards in the hand remain clean DOM elements with math text. No pixel art on card faces. Current styling is preserved:
- Shape icon (top, small)
- Math operation text (centered, large)
- EC cards: amber border highlight
- Hinted cards: green glow

The math text must be instantly readable — it IS the core gameplay mechanic (DI-1).

### Answer Overlay Enhancement

When the answer overlay opens, the problem is visualized with pixel art objects:

- Two groups of themed items corresponding to the two operands
- Items are 32x32 pixel art sprites from `public/sprites/objects/`
- Tier determines the object type (potions for Tier 1, coins for Tier 2, etc.)
- For addition: left group + right group, "how many total?"
- For subtraction: one group with some crossed out / removed
- For missing addend: one group + "?" group, total shown

This extends the existing `MathVisualization` component used in tutorials. The scaffold counting animation can optionally play over the pixel art objects.

**Example:** Problem "3 + 5" at Tier 1 shows 3 potions on the left, 5 potions on the right, with a "+" between them.

**Constraint:** Objects are supplementary visualization. The numeric text input and problem text remain dominant. Objects must not obscure or distract from the math (DI-1, DI-2).

---

## 5. VFX — Pixi.js Pipeline

### Architecture

```
VFXManager (class)
  ├── particleContainer   ← pooled particle sprites
  ├── damageFloatContainer ← floating damage numbers
  ├── screenShake()       ← camera offset oscillation
  ├── flash()             ← full-screen color flash
  └── emit(effect, pos)   ← fire-and-forget particle burst
```

VFXManager is instantiated by the BattleCanvas component and receives animation commands via a Zustand slice or event emitter (not globals).

### Effects Catalog (Initial — Lightweight)

| Effect | Trigger | Description | Duration |
|--------|---------|-------------|----------|
| **Hit spark** | Correct answer, damage dealt | Small burst of pixel sparks at enemy position | 300ms |
| **Damage float** | Damage dealt | "-5" floats upward from enemy, pixel font | 600ms |
| **Enemy shake** | Damage dealt | Enemy sprite oscillates horizontally | 200ms |
| **Enemy flash** | Damage dealt | Enemy sprite flashes white for 1 frame | 100ms |
| **Enemy defeat** | HP reaches 0 | Poof particle burst + sprite fade | 500ms |
| **Hero dodge** | Correct matched answer | Hero sprite slides left briefly | 350ms |
| **Hero step-aside** | Correct unmatched answer | Hero sprite shifts slightly | 250ms |
| **Hero flinch** | Wrong answer | Hero sprite shakes + "Ouch" text | 350ms |
| **Star burst** | Star awarded | Small star particles from star counter | 400ms |
| **Screen shake** | Boss entrance, enemy attack | Whole canvas oscillates | 300ms |
| **Screen flash** | Tier unlock, boss defeat | Brief white flash overlay | 200ms |
| **Confetti** | Tier unlock, run complete | Falling pixel confetti particles | 1000ms |

All effects stay under the 800ms QA-1 constraint (confetti is decorative background, doesn't obscure gameplay).

### Particle Pool

Pre-allocate ~50 particle sprites. Reuse from pool on emit. Simple physics: velocity + gravity + fade. No particle library dependency — hand-rolled in ~100 lines using Pixi.js sprites and the Pixi ticker.

### Accessibility

- `prefers-reduced-motion`: disable particles, screen shake, and flash. Keep sprite-swap animations (they convey game state).
- Sound is never the sole indicator (unchanged from current).

---

## 6. Audio

### SFX — Chiptune Pack

Replace all 7 synthesized oscillator sounds with sourced chiptune WAV/MP3 files:

| Sound | Current (synthesized) | Replacement |
|-------|----------------------|-------------|
| card-play | sine whoosh 200→400Hz | 8-bit whoosh |
| correct | C5→E5→G5 chime | 8-bit success jingle |
| wrong | square bonk 300→100Hz | 8-bit error buzz |
| shape-match | 800Hz click | 8-bit click/ding |
| enemy-defeat | sawtooth poof | 8-bit explosion/poof |
| tier-unlock | C5→G5→C6 fanfare | 8-bit fanfare (longer, triumphant) |
| boss-entrance | sawtooth rumble | 8-bit dramatic sting |

Additional SFX to add:
- **enemy-hit** — short impact when damage is dealt
- **star-collect** — when a star is awarded
- **turn-start** — subtle chime at turn start (draw cards)

Files go in `public/audio/sfx/`. AudioManager already supports file-based playback — just change the paths in `use-sound.ts`.

### Background Music

| Track | When | Behavior |
|-------|------|----------|
| `battle-loop.mp3` | Standard fights + mystery rooms | Loop continuously |
| `boss-tier1.mp3` through `boss-tier6.mp3` | Boss encounters | Replace battle loop, loop until boss defeated |

**Volume management:**
- Music plays at ~40% volume (background layer)
- When answer overlay opens: fade music to ~15% over 200ms (narration clarity)
- When answer overlay closes: fade music back to ~40% over 200ms
- When muted: all audio stops (existing global mute toggle)
- On boss encounter start: crossfade from battle loop to boss track over 500ms
- On boss defeat: stop boss music, play victory fanfare SFX

**Implementation:** Add a `MusicManager` (or extend `AudioManager`) with `playLoop(track)`, `crossfade(newTrack, durationMs)`, and `setVolume(level)`. Music uses a separate GainNode from SFX/narration so volumes are independent.

### Audio Loading Strategy

- SFX: preload all on battle screen mount (~10 small files)
- Music: stream via `<audio>` element or AudioBuffer (battle loop preloads during map screen)
- Boss tracks: preload when approaching boss node on map
- No audio loading blocks TTI (PF-1)

---

## 7. Asset Loading & Performance

### Loading Strategy

All sprite and background assets load lazily — the battle screen is functional (DOM overlay, math problems) before pixel art finishes loading. This preserves PF-1 (TTI < 3s).

```
Phase 1 (blocking): DOM overlay renders, cards draw, game logic ready
Phase 2 (async): Pixi canvas initializes, background loads
Phase 3 (async): Enemy + hero sprites load, VFX pool preallocates
Phase 4 (async): SFX + music preload
```

A loading shimmer or the existing CSS gradient shows while Pixi assets load. Transition to pixel art is a single swap — no progressive loading flicker.

### Asset Budget

| Category | Estimated Size | Notes |
|----------|---------------|-------|
| Enemy sprites (11) | ~100-200 KB | 32x32 sheets, PNG |
| Hero sprite | ~10 KB | Single back sprite |
| Backgrounds (6) | ~200-400 KB | Larger but compressible |
| VFX sprites | ~20 KB | Small particle sheets |
| Object sprites (6) | ~15 KB | 32x32 items |
| SFX files (10) | ~50-100 KB | Short chiptune clips |
| Music (7 tracks) | ~2-4 MB | Compressed MP3/OGG |
| **Total** | **~3-5 MB** | Loaded progressively, not blocking TTI |

This stays well within the PF-1 budget. Initial bundle (JS) is unaffected — assets are runtime-loaded.

---

## 8. Migration Plan — What Gets Replaced

| Current | Replaced By | Review Issue Resolved |
|---------|------------|----------------------|
| `BattleScene.tsx` (emoji + CSS transitions) | Pixi.js `BattleCanvas` component | C-3 (window global), I-3 (polling) |
| `AnimationLayer.tsx` (CSS keyframes) | Pixi.js VFX pipeline | — |
| `EnemyDisplay.tsx` (dead code, returns null) | Deleted | S-2 |
| `window.__showDamage` global | Zustand slice or event emitter | C-3 |
| `pendingAnim` polling interval | Pixi ticker + event-driven commands | I-3 |
| CSS gradient background | Pixel art background sprite | — |
| Synthesized SFX (oscillators) | Chiptune audio files | — |
| `MathVisualization` (abstract dots) | Pixel art object visualization | — |

### What Stays

- Card hand rendering (DOM) — clean math text
- Answer overlay layout (DOM) — form, input, submit
- Star counter, energy pips, end turn button (DOM)
- AudioManager singleton — extended, not replaced
- useNarration hook — unchanged
- All 632 narration clips — unchanged
- All engine logic — unchanged
- All server code — unchanged

---

## 9. Golden Requirements Check

| Constraint | Impact | Status |
|-----------|--------|--------|
| DI-1: Math IS game action | Cards stay math-only. Object visualization is supplementary. | Safe |
| DI-2: No hints/skip/multiple-choice | Answer overlay unchanged. Objects don't provide answer. | Safe |
| DI-3: Error correction protocol | Engine logic unchanged. EC cards still amber-highlighted. | Safe |
| DI-6: No visible timer | Unchanged. | Safe |
| DI-7: No lose state | No hero HP added. No failure visuals. | Safe |
| QA-1: Animations < 800ms | All VFX durations specified under 800ms. Confetti is decorative. | Safe |
| PF-1: TTI < 3s | Assets load async after DOM is interactive. | Safe |
| PF-2: 100ms answer response | Local state update is synchronous, unaffected by Pixi rendering. | Safe |
| AR-1: Engine separation | Pixi-engine gets no game imports. Sprite rendering is in summon. | Safe |

---

## 10. Out of Scope

- Overworld / map screen visual overhaul (map stays DOM-based)
- Home screen / onboarding pixel art redesign
- Hero front sprite (not needed for Pokemon-style layout)
- Animated backgrounds (parallax, weather) — structure supports it later
- Custom sprite creation — using asset packs only
- Run map pixel art — stays as current DOM implementation
