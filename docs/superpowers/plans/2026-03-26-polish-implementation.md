# Polish Phase Implementation Plan — Pixel Art RPG Aesthetic

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all placeholder visuals and audio with a cohesive pixel art RPG aesthetic, powered by Pixi.js canvas rendering, chiptune SFX, and background music.

**Architecture:** The battle scene moves from CSS/DOM emoji rendering to a Pixi.js `Application` canvas. A Zustand animation command slice replaces the `window.__showDamage` global hack and polling interval. Sprites, backgrounds, and VFX are config-driven via a JSON manifest. Audio gets file-based chiptune SFX and a MusicManager for background loops. The DOM overlay (cards, answer input, UI) sits on top of the canvas unchanged.

**Tech Stack:** Pixi.js 8, @pixi-engine/core AnimationFSM, Zustand, Web Audio API, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-26-polish-design.md`

---

## File Map

### New Files

| File | Responsibility |
|------|---------------|
| `src/client/battle/canvas/BattleCanvas.tsx` | React wrapper for Pixi.js Application |
| `src/client/battle/canvas/SpriteLoader.ts` | Loads sprite sheets + manifest, caches textures |
| `src/client/battle/canvas/EnemyRenderer.ts` | Pixi enemy sprite with AnimationFSM |
| `src/client/battle/canvas/HeroRenderer.ts` | Pixi hero back sprite with idle bob |
| `src/client/battle/canvas/BackgroundRenderer.ts` | Pixi background sprite, per-tier |
| `src/client/battle/canvas/VFXManager.ts` | Particle pool, damage floats, screen effects |
| `src/client/battle/canvas/types.ts` | Shared types for canvas module |
| `src/client/state/animation-store.ts` | Zustand slice for animation commands |
| `src/client/audio/music-manager.ts` | Background music loops, crossfade, volume |
| `src/client/components/battle/ObjectVisualization.tsx` | Pixel art object groups in answer overlay |
| `public/sprites/manifest.json` | Sprite sheet + animation config |
| `public/sprites/placeholder/` | Generated placeholder sprites for dev |

### Modified Files

| File | Changes |
|------|---------|
| `src/client/pages/BattlePage.tsx` | Replace `<BattleScene>` with `<BattleCanvas>`, remove AnimationLayer |
| `src/client/components/battle/BattleOverlay.tsx` | Use animation store instead of `triggerBattleAnim()`, add music fade |
| `src/client/components/battle/AnswerOverlay.tsx` | Add `<ObjectVisualization>` above problem text |
| `src/client/hooks/use-sound.ts` | Replace synthesized SFX with file-based playback |
| `src/client/audio/audio-manager.ts` | Add `playFile()` method for SFX files, expose gain node |
| `src/client/state/game-store.ts` | Add `enemyType` field to encounter state |
| `src/engine/run-map.ts` | Assign enemy IDs from manifest pool |
| `vite.config.ts` | Remove unused GSAP manual chunk |

### Deleted Files

| File | Reason |
|------|--------|
| `src/client/components/battle/BattleScene.tsx` | Replaced by BattleCanvas |
| `src/client/components/battle/AnimationLayer.tsx` | Replaced by VFXManager |
| `src/client/components/battle/EnemyDisplay.tsx` | Dead code (returns null) |

All paths below are relative to `packages/summon/`.

---

## Task 1: Animation Command Store

Replace the `window.__showDamage` global and `pendingAnim` polling with a typed Zustand store for dispatching animation commands from the DOM overlay to the Pixi canvas.

**Files:**
- Create: `src/client/state/animation-store.ts`
- Test: `src/client/state/animation-store.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/client/state/animation-store.test.ts
import { describe, expect, it, vi } from "vitest";
import { useAnimationStore } from "./animation-store.js";

describe("animation-store", () => {
  beforeEach(() => {
    useAnimationStore.getState().reset();
  });

  it("dispatches an animation command and resolves when consumed", async () => {
    const promise = useAnimationStore.getState().dispatch({
      type: "hero-attack",
    });

    const pending = useAnimationStore.getState().pending;
    expect(pending).not.toBeNull();
    expect(pending!.command.type).toBe("hero-attack");

    // Canvas consumes it
    pending!.resolve();

    await expect(promise).resolves.toBeUndefined();
    expect(useAnimationStore.getState().pending).toBeNull();
  });

  it("dispatches a damage float command with value and position", async () => {
    const promise = useAnimationStore.getState().dispatch({
      type: "damage-float",
      value: 5,
    });

    const pending = useAnimationStore.getState().pending;
    expect(pending!.command.type).toBe("damage-float");
    expect(pending!.command.value).toBe(5);

    pending!.resolve();
    await promise;
  });

  it("queues commands when one is already pending", async () => {
    const p1 = useAnimationStore.getState().dispatch({ type: "hero-attack" });
    const p2 = useAnimationStore.getState().dispatch({ type: "enemy-hit" });

    // First is pending
    const first = useAnimationStore.getState().pending;
    expect(first!.command.type).toBe("hero-attack");

    // Consume first — second becomes pending
    first!.resolve();
    await p1;

    const second = useAnimationStore.getState().pending;
    expect(second!.command.type).toBe("enemy-hit");
    second!.resolve();
    await p2;
  });

  it("reset clears pending and queue", () => {
    useAnimationStore.getState().dispatch({ type: "hero-attack" });
    useAnimationStore.getState().dispatch({ type: "enemy-hit" });

    useAnimationStore.getState().reset();

    expect(useAnimationStore.getState().pending).toBeNull();
    expect(useAnimationStore.getState().queue).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/state/animation-store.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the implementation**

```ts
// src/client/state/animation-store.ts
import { create } from "zustand";

export type AnimationCommandType =
  | "hero-attack"
  | "hero-dodge"
  | "hero-step-aside"
  | "hero-flinch"
  | "enemy-hit"
  | "enemy-defeat"
  | "damage-float"
  | "screen-shake"
  | "screen-flash"
  | "star-burst"
  | "confetti";

export interface AnimationCommand {
  type: AnimationCommandType;
  /** Damage value for damage-float */
  value?: number;
}

export interface PendingAnimation {
  command: AnimationCommand;
  resolve: () => void;
}

interface AnimationStoreState {
  pending: PendingAnimation | null;
  queue: Array<{ command: AnimationCommand; resolve: () => void }>;
  dispatch: (command: AnimationCommand) => Promise<void>;
  consume: () => void;
  reset: () => void;
}

export const useAnimationStore = create<AnimationStoreState>((set, get) => ({
  pending: null,
  queue: [],

  dispatch(command) {
    return new Promise<void>((resolve) => {
      const state = get();
      if (state.pending === null) {
        set({ pending: { command, resolve } });
      } else {
        set({ queue: [...state.queue, { command, resolve }] });
      }
    });
  },

  consume() {
    const state = get();
    if (!state.pending) return;

    state.pending.resolve();

    const [next, ...rest] = state.queue;
    if (next) {
      set({ pending: { command: next.command, resolve: next.resolve }, queue: rest });
    } else {
      set({ pending: null, queue: [] });
    }
  },

  reset() {
    const state = get();
    state.pending?.resolve();
    for (const item of state.queue) item.resolve();
    set({ pending: null, queue: [] });
  },
}));
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/state/animation-store.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/state/animation-store.ts packages/summon/src/client/state/animation-store.test.ts
git commit -m "feat: animation command store — replaces window.__showDamage global"
```

---

## Task 2: Sprite Manifest and Asset Loader

Create the config-driven sprite system. A JSON manifest maps entity IDs to sprite sheets and animation definitions. The SpriteLoader reads the manifest and loads textures into a cache. During development, placeholder sprites (colored rectangles) are generated programmatically.

**Files:**
- Create: `public/sprites/manifest.json`
- Create: `src/client/battle/canvas/types.ts`
- Create: `src/client/battle/canvas/SpriteLoader.ts`
- Test: `src/client/battle/canvas/SpriteLoader.test.ts`

- [ ] **Step 1: Create the canvas types file**

```ts
// src/client/battle/canvas/types.ts

export interface SpriteAnimationDef {
  frames: number[];
  speed: number;
  loop: boolean;
}

export interface EnemyManifestEntry {
  sheet: string;
  frameSize: [number, number];
  animations: {
    idle: SpriteAnimationDef;
    hit: SpriteAnimationDef;
    defeat: SpriteAnimationDef;
  };
}

export interface SpriteManifest {
  enemies: Record<string, EnemyManifestEntry>;
  standardEnemyPool: string[];
  mysteryEnemy: string;
  tierBosses: Record<string, string>;
  hero: {
    sheet: string;
    frameSize: [number, number];
    idleFrames: number[];
    idleSpeed: number;
  };
  backgrounds: Record<string, string>;
  objects: Record<string, string>;
  vfx: Record<string, { sheet: string; frameSize: [number, number]; frames: number[]; speed: number }>;
}
```

- [ ] **Step 2: Create the sprite manifest**

```json
// public/sprites/manifest.json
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
    },
    "goblin": {
      "sheet": "enemies/goblin.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.1, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.12, "loop": false }
      }
    },
    "skeleton": {
      "sheet": "enemies/skeleton.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.1, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.12, "loop": false }
      }
    },
    "bat": {
      "sheet": "enemies/bat.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.12, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.12, "loop": false }
      }
    },
    "crystal-golem": {
      "sheet": "enemies/crystal-golem.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.12, "loop": false }
      }
    },
    "boss-tier1": {
      "sheet": "enemies/boss-tier1.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    },
    "boss-tier2": {
      "sheet": "enemies/boss-tier2.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    },
    "boss-tier3": {
      "sheet": "enemies/boss-tier3.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    },
    "boss-tier4": {
      "sheet": "enemies/boss-tier4.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    },
    "boss-tier5": {
      "sheet": "enemies/boss-tier5.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    },
    "boss-tier6": {
      "sheet": "enemies/boss-tier6.png",
      "frameSize": [32, 32],
      "animations": {
        "idle": { "frames": [0, 1, 2, 3], "speed": 0.08, "loop": true },
        "hit": { "frames": [4, 5], "speed": 0.15, "loop": false },
        "defeat": { "frames": [6, 7, 8], "speed": 0.1, "loop": false }
      }
    }
  },
  "standardEnemyPool": ["slime", "goblin", "skeleton", "bat"],
  "mysteryEnemy": "crystal-golem",
  "tierBosses": {
    "1": "boss-tier1",
    "2": "boss-tier2",
    "3": "boss-tier3",
    "4": "boss-tier4",
    "5": "boss-tier5",
    "6": "boss-tier6"
  },
  "hero": {
    "sheet": "hero/wizard-back.png",
    "frameSize": [32, 32],
    "idleFrames": [0, 1],
    "idleSpeed": 0.05
  },
  "backgrounds": {
    "1": "backgrounds/tier1-forest.png",
    "2": "backgrounds/tier2-cave.png",
    "3": "backgrounds/tier3-castle.png",
    "4": "backgrounds/tier4-swamp.png",
    "5": "backgrounds/tier5-volcano.png",
    "6": "backgrounds/tier6-tower.png"
  },
  "objects": {
    "1": "objects/potion.png",
    "2": "objects/coin.png",
    "3": "objects/gem.png",
    "4": "objects/crystal.png",
    "5": "objects/flame.png",
    "6": "objects/star.png"
  },
  "vfx": {
    "hit-spark": { "sheet": "vfx/hit-spark.png", "frameSize": [16, 16], "frames": [0, 1, 2, 3], "speed": 0.2 },
    "defeat-poof": { "sheet": "vfx/defeat-poof.png", "frameSize": [32, 32], "frames": [0, 1, 2, 3, 4], "speed": 0.15 },
    "star-burst": { "sheet": "vfx/star-burst.png", "frameSize": [16, 16], "frames": [0, 1, 2], "speed": 0.2 }
  }
}
```

- [ ] **Step 3: Write the SpriteLoader test**

```ts
// src/client/battle/canvas/SpriteLoader.test.ts
import { describe, expect, it, vi } from "vitest";
import { SpriteLoader } from "./SpriteLoader.js";
import type { SpriteManifest } from "./types.js";

// Mock fetch for manifest loading
const MOCK_MANIFEST: SpriteManifest = {
  enemies: {
    slime: {
      sheet: "enemies/slime.png",
      frameSize: [32, 32],
      animations: {
        idle: { frames: [0, 1], speed: 0.1, loop: true },
        hit: { frames: [2], speed: 0.15, loop: false },
        defeat: { frames: [3, 4], speed: 0.12, loop: false },
      },
    },
  },
  standardEnemyPool: ["slime"],
  mysteryEnemy: "slime",
  tierBosses: { "1": "slime" },
  hero: { sheet: "hero/wizard-back.png", frameSize: [32, 32], idleFrames: [0, 1], idleSpeed: 0.05 },
  backgrounds: { "1": "backgrounds/tier1-forest.png" },
  objects: { "1": "objects/potion.png" },
  vfx: {},
};

describe("SpriteLoader", () => {
  it("loads and caches the manifest", async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(MOCK_MANIFEST),
    } as Response);

    const loader = new SpriteLoader("/sprites/");
    const manifest = await loader.loadManifest();

    expect(manifest.standardEnemyPool).toEqual(["slime"]);
    expect(fetch).toHaveBeenCalledWith("/sprites/manifest.json");

    // Second call returns cached
    const cached = await loader.loadManifest();
    expect(cached).toBe(manifest);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("getEnemyId returns correct enemy for node type and tier", async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(MOCK_MANIFEST),
    } as Response);

    const loader = new SpriteLoader("/sprites/");
    await loader.loadManifest();

    const bossId = loader.getEnemyId("boss", 1, 0);
    expect(bossId).toBe("slime"); // tierBosses["1"] = "slime" in mock

    const mysteryId = loader.getEnemyId("mystery", 1, 0);
    expect(mysteryId).toBe("slime"); // mysteryEnemy in mock

    const standardId = loader.getEnemyId("fight", 1, 0);
    expect(MOCK_MANIFEST.standardEnemyPool).toContain(standardId);
  });

  it("throws if manifest not loaded before getEnemyId", () => {
    const loader = new SpriteLoader("/sprites/");
    expect(() => loader.getEnemyId("boss", 1, 0)).toThrow("Manifest not loaded");
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/SpriteLoader.test.ts`
Expected: FAIL — module not found

- [ ] **Step 5: Write the SpriteLoader implementation**

```ts
// src/client/battle/canvas/SpriteLoader.ts
import type { SpriteManifest } from "./types.js";

export class SpriteLoader {
  private basePath: string;
  private manifest: SpriteManifest | null = null;

  constructor(basePath: string) {
    this.basePath = basePath.endsWith("/") ? basePath : `${basePath}/`;
  }

  async loadManifest(): Promise<SpriteManifest> {
    if (this.manifest) return this.manifest;

    const res = await fetch(`${this.basePath}manifest.json`);
    if (!res.ok) throw new Error(`Failed to load sprite manifest: ${res.status}`);

    this.manifest = (await res.json()) as SpriteManifest;
    return this.manifest;
  }

  getManifest(): SpriteManifest {
    if (!this.manifest) throw new Error("Manifest not loaded");
    return this.manifest;
  }

  getEnemyId(nodeType: "fight" | "mystery" | "boss", tier: number, seed: number): string {
    const m = this.getManifest();

    if (nodeType === "boss") {
      return m.tierBosses[String(tier)] ?? m.standardEnemyPool[0];
    }

    if (nodeType === "mystery") {
      return m.mysteryEnemy;
    }

    // Standard fight: deterministic pick from pool using seed
    const pool = m.standardEnemyPool;
    const index = Math.abs(seed) % pool.length;
    return pool[index];
  }

  getSheetUrl(sheetPath: string): string {
    return `${this.basePath}${sheetPath}`;
  }

  getBackgroundUrl(tier: number): string {
    const m = this.getManifest();
    const path = m.backgrounds[String(tier)];
    return path ? `${this.basePath}${path}` : "";
  }

  getObjectUrl(tier: number): string {
    const m = this.getManifest();
    const path = m.objects[String(tier)];
    return path ? `${this.basePath}${path}` : "";
  }
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/SpriteLoader.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 7: Commit**

```bash
git add packages/summon/src/client/battle/canvas/types.ts \
  packages/summon/src/client/battle/canvas/SpriteLoader.ts \
  packages/summon/src/client/battle/canvas/SpriteLoader.test.ts \
  packages/summon/public/sprites/manifest.json
git commit -m "feat: sprite manifest and asset loader — config-driven sprite system"
```

---

## Task 3: Placeholder Sprite Generator

Create a dev-time utility that generates colored rectangle sprite sheets so development can proceed before real assets are sourced. Each "sprite sheet" is a horizontal strip of colored frames.

**Files:**
- Create: `src/client/battle/canvas/placeholder-sprites.ts`
- Test: `src/client/battle/canvas/placeholder-sprites.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/client/battle/canvas/placeholder-sprites.test.ts
import { describe, expect, it } from "vitest";
import { generatePlaceholderSheet } from "./placeholder-sprites.js";

describe("placeholder-sprites", () => {
  it("generates a canvas with correct dimensions for given frame count", () => {
    const canvas = generatePlaceholderSheet({
      frameSize: 32,
      frameCount: 4,
      color: "#8040c0",
      label: "slime",
    });

    expect(canvas.width).toBe(32 * 4); // 4 frames horizontal
    expect(canvas.height).toBe(32);
  });

  it("generates different canvases for different colors", () => {
    const a = generatePlaceholderSheet({ frameSize: 32, frameCount: 2, color: "#ff0000", label: "A" });
    const b = generatePlaceholderSheet({ frameSize: 32, frameCount: 2, color: "#00ff00", label: "B" });

    // Both are valid canvases with same dimensions
    expect(a.width).toBe(b.width);
    // Content differs (can't easily compare pixel data in vitest, but dimensions confirm structure)
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/placeholder-sprites.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the implementation**

```ts
// src/client/battle/canvas/placeholder-sprites.ts

interface PlaceholderOptions {
  frameSize: number;
  frameCount: number;
  color: string;
  label: string;
}

/**
 * Generates a horizontal sprite sheet canvas with colored rectangle frames.
 * Each frame has slightly different brightness to simulate animation.
 * Used during development before real pixel art assets are sourced.
 */
export function generatePlaceholderSheet(opts: PlaceholderOptions): HTMLCanvasElement {
  const { frameSize, frameCount, color, label } = opts;
  const canvas = document.createElement("canvas");
  canvas.width = frameSize * frameCount;
  canvas.height = frameSize;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  for (let i = 0; i < frameCount; i++) {
    const x = i * frameSize;
    const brightness = 1 - i * 0.08; // Slight variation per frame

    ctx.fillStyle = color;
    ctx.globalAlpha = brightness;
    ctx.fillRect(x + 2, 2, frameSize - 4, frameSize - 4);
    ctx.globalAlpha = 1;

    // Border
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2, 2, frameSize - 4, frameSize - 4);

    // Label text
    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.floor(frameSize / 4)}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(label.slice(0, 4), x + frameSize / 2, frameSize / 2 + 2);

    // Frame number
    ctx.font = `${Math.floor(frameSize / 5)}px monospace`;
    ctx.fillText(String(i), x + frameSize / 2, frameSize - 4);
  }

  return canvas;
}

/** Color palette for placeholder enemy types */
export const PLACEHOLDER_COLORS: Record<string, string> = {
  slime: "#40c060",
  goblin: "#c06040",
  skeleton: "#c0c0c0",
  bat: "#6040a0",
  "crystal-golem": "#40a0c0",
  "boss-tier1": "#e06040",
  "boss-tier2": "#e08040",
  "boss-tier3": "#e0a040",
  "boss-tier4": "#c040e0",
  "boss-tier5": "#e04040",
  "boss-tier6": "#8020a0",
  hero: "#4080e0",
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/placeholder-sprites.test.ts`
Expected: All 2 tests PASS

Note: Tests use `document.createElement("canvas")` which may need `jsdom` environment. If it fails, add `// @vitest-environment jsdom` at top of test file.

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/battle/canvas/placeholder-sprites.ts \
  packages/summon/src/client/battle/canvas/placeholder-sprites.test.ts
git commit -m "feat: placeholder sprite generator for development"
```

---

## Task 4: BattleCanvas — Pixi.js Application Wrapper

Create the React component that hosts the Pixi.js Application. This is the foundation that replaces BattleScene.tsx. It creates the Pixi app, mounts it to a div, and provides context for child renderers.

**Files:**
- Create: `src/client/battle/canvas/BattleCanvas.tsx`
- Create: `src/client/battle/canvas/BackgroundRenderer.ts`

- [ ] **Step 1: Create BackgroundRenderer**

```ts
// src/client/battle/canvas/BackgroundRenderer.ts
import { Container, Sprite, Texture } from "pixi.js";

export class BackgroundRenderer {
  readonly container = new Container();
  private sprite: Sprite | null = null;

  /**
   * Set the background from a texture. Scales to fill the canvas
   * using nearest-neighbor interpolation for pixel art.
   */
  setBackground(texture: Texture, canvasWidth: number, canvasHeight: number): void {
    if (this.sprite) {
      this.container.removeChild(this.sprite);
      this.sprite.destroy();
    }

    const sprite = new Sprite(texture);
    sprite.texture.source.scaleMode = "nearest";
    sprite.width = canvasWidth;
    sprite.height = canvasHeight;
    this.container.addChild(sprite);
    this.sprite = sprite;
  }

  /**
   * Set a solid color fallback when no background image is available.
   */
  setFallback(canvasWidth: number, canvasHeight: number): void {
    if (this.sprite) {
      this.container.removeChild(this.sprite);
      this.sprite.destroy();
    }

    // Use a 1x1 white texture tinted dark
    const sprite = new Sprite(Texture.WHITE);
    sprite.tint = 0x0f0f2a;
    sprite.width = canvasWidth;
    sprite.height = canvasHeight;
    this.container.addChild(sprite);
    this.sprite = sprite;
  }

  destroy(): void {
    this.sprite?.destroy();
    this.container.destroy({ children: true });
  }
}
```

- [ ] **Step 2: Create BattleCanvas component**

```tsx
// src/client/battle/canvas/BattleCanvas.tsx
import { useEffect, useRef } from "react";
import { Application, Assets, Texture } from "pixi.js";
import { BackgroundRenderer } from "./BackgroundRenderer.js";
import { SpriteLoader } from "./SpriteLoader.js";

interface BattleCanvasProps {
  tier: number;
  enemyId: string;
  enemyHp: number;
  enemyMaxHp: number;
}

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 400;

export function BattleCanvas({ tier, enemyId, enemyHp, enemyMaxHp }: BattleCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const bgRef = useRef<BackgroundRenderer | null>(null);
  const loaderRef = useRef<SpriteLoader | null>(null);

  // Initialize Pixi Application
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const app = new Application();
    const initPromise = app.init({
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      backgroundAlpha: 0,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    }).then(() => {
      if (!containerRef.current) return; // unmounted during init

      container.appendChild(app.canvas as HTMLCanvasElement);

      // Background layer
      const bg = new BackgroundRenderer();
      bg.setFallback(CANVAS_WIDTH, CANVAS_HEIGHT);
      app.stage.addChild(bg.container);
      bgRef.current = bg;
      appRef.current = app;

      // Load manifest and background
      const loader = new SpriteLoader("/sprites/");
      loaderRef.current = loader;

      loader.loadManifest().then((manifest) => {
        const bgUrl = loader.getBackgroundUrl(tier);
        if (bgUrl) {
          Assets.load(bgUrl)
            .then((texture: Texture) => {
              bg.setBackground(texture, CANVAS_WIDTH, CANVAS_HEIGHT);
            })
            .catch(() => {
              // Keep fallback on load failure
            });
        }
      }).catch(() => {
        // Keep fallback if manifest fails
      });
    });

    return () => {
      initPromise.then(() => {
        bgRef.current?.destroy();
        app.destroy(true, { children: true });
        appRef.current = null;
      });
    };
  }, []); // Mount once

  // Update background when tier changes
  useEffect(() => {
    const loader = loaderRef.current;
    const bg = bgRef.current;
    if (!loader || !bg) return;

    const bgUrl = loader.getBackgroundUrl(tier);
    if (bgUrl) {
      Assets.load(bgUrl)
        .then((texture: Texture) => {
          bg.setBackground(texture, CANVAS_WIDTH, CANVAS_HEIGHT);
        })
        .catch(() => {});
    }
  }, [tier]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        imageRendering: "pixelated",
      }}
    />
  );
}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/battle/canvas/BattleCanvas.tsx \
  packages/summon/src/client/battle/canvas/BackgroundRenderer.ts
git commit -m "feat: BattleCanvas Pixi.js wrapper with background rendering"
```

---

## Task 5: Enemy Renderer with AnimationFSM

Create the enemy sprite renderer that uses `@pixi-engine/core` AnimationFSM to drive idle/hit/defeat animation states. Renders the enemy front sprite at center-top of the canvas (Pokemon-style).

**Files:**
- Create: `src/client/battle/canvas/EnemyRenderer.ts`
- Test: `src/client/battle/canvas/EnemyRenderer.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/client/battle/canvas/EnemyRenderer.test.ts
import { describe, expect, it, vi } from "vitest";
import { EnemyRenderer, ENEMY_SCALE, BOSS_SCALE } from "./EnemyRenderer.js";

// Mock Pixi.js — EnemyRenderer uses Pixi types but tests focus on state logic
vi.mock("pixi.js", () => ({
  Container: vi.fn().mockImplementation(() => ({
    addChild: vi.fn(),
    removeChild: vi.fn(),
    destroy: vi.fn(),
    position: { set: vi.fn() },
    children: [],
  })),
  AnimatedSprite: vi.fn().mockImplementation(() => ({
    anchor: { set: vi.fn() },
    scale: { set: vi.fn() },
    position: { set: vi.fn() },
    play: vi.fn(),
    stop: vi.fn(),
    gotoAndStop: vi.fn(),
    destroy: vi.fn(),
    width: 32,
    height: 32,
    tint: 0xffffff,
    alpha: 1,
    textures: [],
    animationSpeed: 0.1,
    loop: true,
    onComplete: null,
  })),
  Texture: { from: vi.fn().mockReturnValue({ frame: {} }) },
  Rectangle: vi.fn(),
}));

describe("EnemyRenderer", () => {
  it("has correct scale constants", () => {
    expect(ENEMY_SCALE).toBe(4);
    expect(BOSS_SCALE).toBe(5);
  });

  it("exposes container for adding to stage", () => {
    const renderer = new EnemyRenderer();
    expect(renderer.container).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/EnemyRenderer.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the EnemyRenderer**

```ts
// src/client/battle/canvas/EnemyRenderer.ts
import { AnimatedSprite, Container, Rectangle, Texture } from "pixi.js";
import { AnimationFSM } from "@pixi-engine/core";
import type { EnemyManifestEntry, SpriteAnimationDef } from "./types.js";

export const ENEMY_SCALE = 4;
export const BOSS_SCALE = 5;

export class EnemyRenderer {
  readonly container = new Container();
  private sprite: AnimatedSprite | null = null;
  private fsm: AnimationFSM | null = null;

  /**
   * Load an enemy from a spritesheet texture and manifest entry.
   * Creates AnimatedSprite frames and wires up AnimationFSM.
   */
  load(
    sheetTexture: Texture,
    entry: EnemyManifestEntry,
    isBoss: boolean,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    this.destroy();

    const [fw, fh] = entry.frameSize;
    const sheetWidth = sheetTexture.width;
    const cols = Math.floor(sheetWidth / fw);

    // Extract all frames from sheet
    const allFrames: Texture[] = [];
    const maxFrame = Math.max(
      ...entry.animations.idle.frames,
      ...entry.animations.hit.frames,
      ...entry.animations.defeat.frames,
    );
    for (let i = 0; i <= maxFrame; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const frame = new Texture({
        source: sheetTexture.source,
        frame: new Rectangle(col * fw, row * fh, fw, fh),
      });
      frame.source.scaleMode = "nearest";
      allFrames.push(frame);
    }

    // Create AnimatedSprite with idle frames initially
    const idleTextures = entry.animations.idle.frames.map((i) => allFrames[i]);
    const sprite = new AnimatedSprite(idleTextures);
    const scale = isBoss ? BOSS_SCALE : ENEMY_SCALE;
    sprite.anchor.set(0.5, 0.5);
    sprite.scale.set(scale);
    sprite.position.set(canvasWidth / 2, canvasHeight * 0.3);
    sprite.animationSpeed = entry.animations.idle.speed;
    sprite.loop = true;
    sprite.play();

    this.container.addChild(sprite);
    this.sprite = sprite;

    // Set up AnimationFSM
    this.fsm = new AnimationFSM({
      states: [
        { name: "idle", frames: entry.animations.idle.frames, fps: entry.animations.idle.speed * 60, loop: true },
        { name: "hit", frames: entry.animations.hit.frames, fps: entry.animations.hit.speed * 60, loop: false },
        { name: "defeat", frames: entry.animations.defeat.frames, fps: entry.animations.defeat.speed * 60, loop: false },
      ],
      transitions: [
        { from: "*", to: "idle" },
        { from: "idle", to: "hit" },
        { from: "idle", to: "defeat" },
        { from: "hit", to: "idle" },
        { from: "hit", to: "defeat" },
      ],
      initialState: "idle",
    });

    // Store frame textures for state changes
    this._allFrames = allFrames;
    this._entry = entry;
  }

  private _allFrames: Texture[] = [];
  private _entry: EnemyManifestEntry | null = null;

  /**
   * Transition to a new animation state. Returns a promise
   * that resolves when the animation completes (for non-looping states).
   */
  playState(state: "idle" | "hit" | "defeat"): Promise<void> {
    if (!this.sprite || !this.fsm || !this._entry) return Promise.resolve();

    this.fsm.transitionTo(state);
    const animDef = this._entry.animations[state];
    const textures = animDef.frames.map((i) => this._allFrames[i]);

    this.sprite.textures = textures;
    this.sprite.animationSpeed = animDef.speed;
    this.sprite.loop = animDef.loop;
    this.sprite.gotoAndStop(0);
    this.sprite.play();

    if (animDef.loop) return Promise.resolve();

    return new Promise<void>((resolve) => {
      this.sprite!.onComplete = () => {
        this.sprite!.onComplete = null;
        resolve();
      };
    });
  }

  /**
   * Flash white briefly (hit feedback).
   */
  flashWhite(durationMs: number = 100): Promise<void> {
    if (!this.sprite) return Promise.resolve();
    this.sprite.tint = 0xffffff;
    const originalTint = 0xffffff;
    this.sprite.tint = 0xffffcc;
    return new Promise((resolve) => {
      setTimeout(() => {
        if (this.sprite) this.sprite.tint = originalTint;
        resolve();
      }, durationMs);
    });
  }

  /**
   * Shake horizontally (damage feedback).
   */
  shake(durationMs: number = 200): Promise<void> {
    if (!this.sprite) return Promise.resolve();
    const originalX = this.sprite.position.x;
    const amplitude = 8;
    const startTime = performance.now();

    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          if (this.sprite) this.sprite.position.x = originalX;
          resolve();
          return;
        }
        const progress = elapsed / durationMs;
        const decay = 1 - progress;
        if (this.sprite) {
          this.sprite.position.x = originalX + Math.sin(elapsed * 0.05) * amplitude * decay;
        }
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  /**
   * Fade out (defeat).
   */
  fadeOut(durationMs: number = 500): Promise<void> {
    if (!this.sprite) return Promise.resolve();
    const startTime = performance.now();

    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          if (this.sprite) this.sprite.alpha = 0;
          resolve();
          return;
        }
        if (this.sprite) this.sprite.alpha = 1 - elapsed / durationMs;
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  destroy(): void {
    this.sprite?.destroy();
    this.sprite = null;
    this.fsm = null;
    this._allFrames = [];
    this._entry = null;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/EnemyRenderer.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/battle/canvas/EnemyRenderer.ts \
  packages/summon/src/client/battle/canvas/EnemyRenderer.test.ts
git commit -m "feat: EnemyRenderer with AnimationFSM-driven sprite states"
```

---

## Task 6: Hero Renderer

Create the hero back-sprite renderer. Simple 2-frame idle bob at bottom-center of canvas.

**Files:**
- Create: `src/client/battle/canvas/HeroRenderer.ts`

- [ ] **Step 1: Write the HeroRenderer**

```ts
// src/client/battle/canvas/HeroRenderer.ts
import { AnimatedSprite, Container, Rectangle, Texture } from "pixi.js";

export const HERO_SCALE = 3;

export class HeroRenderer {
  readonly container = new Container();
  private sprite: AnimatedSprite | null = null;

  load(
    sheetTexture: Texture,
    frameSize: [number, number],
    idleFrames: number[],
    idleSpeed: number,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    this.destroy();

    const [fw, fh] = frameSize;
    const cols = Math.floor(sheetTexture.width / fw);

    const textures = idleFrames.map((i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const tex = new Texture({
        source: sheetTexture.source,
        frame: new Rectangle(col * fw, row * fh, fw, fh),
      });
      tex.source.scaleMode = "nearest";
      return tex;
    });

    const sprite = new AnimatedSprite(textures);
    sprite.anchor.set(0.5, 1.0); // Anchor at bottom-center
    sprite.scale.set(HERO_SCALE);
    sprite.position.set(canvasWidth / 2, canvasHeight + 10); // Slightly clipped at bottom
    sprite.animationSpeed = idleSpeed;
    sprite.loop = true;
    sprite.play();

    this.container.addChild(sprite);
    this.sprite = sprite;
  }

  /**
   * Slide left briefly (dodge on correct matched answer).
   */
  dodge(durationMs: number = 350): Promise<void> {
    return this.slideX(-30, durationMs);
  }

  /**
   * Shift slightly (step-aside on correct unmatched answer).
   */
  stepAside(durationMs: number = 250): Promise<void> {
    return this.slideX(-15, durationMs);
  }

  /**
   * Shake (flinch on wrong answer).
   */
  flinch(durationMs: number = 350): Promise<void> {
    if (!this.sprite) return Promise.resolve();
    const originalX = this.sprite.position.x;
    const startTime = performance.now();

    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          if (this.sprite) this.sprite.position.x = originalX;
          resolve();
          return;
        }
        const decay = 1 - elapsed / durationMs;
        if (this.sprite) {
          this.sprite.position.x = originalX + Math.sin(elapsed * 0.06) * 6 * decay;
        }
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  private slideX(offsetX: number, durationMs: number): Promise<void> {
    if (!this.sprite) return Promise.resolve();
    const originalX = this.sprite.position.x;
    const startTime = performance.now();

    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          if (this.sprite) this.sprite.position.x = originalX;
          resolve();
          return;
        }
        // Ease out and back
        const t = elapsed / durationMs;
        const eased = Math.sin(t * Math.PI) * offsetX;
        if (this.sprite) this.sprite.position.x = originalX + eased;
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  destroy(): void {
    this.sprite?.destroy();
    this.sprite = null;
    this.container.destroy({ children: true });
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/client/battle/canvas/HeroRenderer.ts
git commit -m "feat: HeroRenderer — kid wizard back sprite with dodge/flinch"
```

---

## Task 7: VFX Manager — Particles, Damage Floats, Screen Effects

Create the VFX pipeline with pooled particles, floating damage numbers, screen shake, and flash effects.

**Files:**
- Create: `src/client/battle/canvas/VFXManager.ts`
- Test: `src/client/battle/canvas/VFXManager.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/client/battle/canvas/VFXManager.test.ts
import { describe, expect, it, vi } from "vitest";
import { VFXManager, type VFXEffect } from "./VFXManager.js";

// Mock Pixi.js
vi.mock("pixi.js", () => {
  const Container = vi.fn().mockImplementation(() => ({
    addChild: vi.fn(),
    removeChild: vi.fn(),
    destroy: vi.fn(),
    children: [],
    position: { x: 0, y: 0 },
  }));
  const Sprite = vi.fn().mockImplementation(() => ({
    destroy: vi.fn(),
    position: { x: 0, y: 0, set: vi.fn() },
    scale: { set: vi.fn() },
    anchor: { set: vi.fn() },
    alpha: 1,
    tint: 0xffffff,
    visible: false,
    width: 16,
    height: 16,
  }));
  const Text = vi.fn().mockImplementation(() => ({
    destroy: vi.fn(),
    position: { x: 0, y: 0 },
    anchor: { set: vi.fn() },
    alpha: 1,
    visible: false,
    text: "",
    style: {},
  }));
  return { Container, Sprite, Text, Texture: { WHITE: {} } };
});

describe("VFXManager", () => {
  it("creates with particle and text containers", () => {
    const vfx = new VFXManager(50);
    expect(vfx.container).toBeDefined();
  });

  it("exposes effect types as string constants", () => {
    const effects: VFXEffect[] = [
      "hit-spark", "damage-float", "star-burst",
      "defeat-poof", "screen-shake", "screen-flash", "confetti",
    ];
    expect(effects).toHaveLength(7);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/VFXManager.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the VFXManager**

```ts
// src/client/battle/canvas/VFXManager.ts
import { Container, Sprite, Text, Texture } from "pixi.js";

export type VFXEffect =
  | "hit-spark"
  | "damage-float"
  | "star-burst"
  | "defeat-poof"
  | "screen-shake"
  | "screen-flash"
  | "confetti";

interface Particle {
  sprite: Sprite;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface DamageText {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export class VFXManager {
  readonly container = new Container();
  private particleContainer = new Container();
  private textContainer = new Container();
  private particles: Particle[] = [];
  private damageTexts: DamageText[] = [];
  private stageRef: Container | null = null;

  constructor(poolSize: number = 50) {
    this.container.addChild(this.particleContainer);
    this.container.addChild(this.textContainer);

    // Pre-allocate particle pool
    for (let i = 0; i < poolSize; i++) {
      const sprite = new Sprite(Texture.WHITE);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.particleContainer.addChild(sprite);
      this.particles.push({
        sprite,
        vx: 0, vy: 0, gravity: 0,
        life: 0, maxLife: 0, active: false,
      });
    }

    // Pre-allocate damage text pool
    for (let i = 0; i < 5; i++) {
      const text = new Text({
        text: "",
        style: {
          fontFamily: "monospace",
          fontSize: 24,
          fontWeight: "bold",
          fill: 0xff4444,
          stroke: { color: 0x000000, width: 3 },
        },
      });
      text.anchor.set(0.5);
      text.visible = false;
      this.textContainer.addChild(text);
      this.damageTexts.push({
        text, vy: 0, life: 0, maxLife: 0, active: false,
      });
    }
  }

  setStage(stage: Container): void {
    this.stageRef = stage;
  }

  /**
   * Emit a particle burst at a position.
   */
  emitBurst(x: number, y: number, count: number, color: number, spread: number = 100): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles.find((p) => !p.active);
      if (!p) break;

      p.active = true;
      p.sprite.visible = true;
      p.sprite.position.set(x, y);
      p.sprite.tint = color;
      p.sprite.alpha = 1;
      p.sprite.scale.set(2 + Math.random() * 2);
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = -Math.random() * spread * 0.8 - 20;
      p.gravity = 200;
      p.life = 0;
      p.maxLife = 0.3 + Math.random() * 0.3;
    }
  }

  /**
   * Show a floating damage number.
   */
  showDamage(x: number, y: number, value: number): void {
    const dt = this.damageTexts.find((d) => !d.active);
    if (!dt) return;

    dt.active = true;
    dt.text.visible = true;
    dt.text.text = `-${value}`;
    dt.text.position.set(x, y);
    dt.text.alpha = 1;
    dt.vy = -60;
    dt.life = 0;
    dt.maxLife = 0.6;
  }

  /**
   * Screen shake effect. Oscillates the stage position.
   */
  screenShake(durationMs: number = 300, amplitude: number = 6): Promise<void> {
    if (!this.stageRef) return Promise.resolve();
    const stage = this.stageRef;
    const startTime = performance.now();

    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          stage.position.x = 0;
          stage.position.y = 0;
          resolve();
          return;
        }
        const decay = 1 - elapsed / durationMs;
        stage.position.x = (Math.random() - 0.5) * amplitude * 2 * decay;
        stage.position.y = (Math.random() - 0.5) * amplitude * 2 * decay;
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  /**
   * Brief white flash overlay.
   */
  screenFlash(durationMs: number = 200): Promise<void> {
    const flash = new Sprite(Texture.WHITE);
    flash.width = 800;
    flash.height = 400;
    flash.alpha = 0.6;
    flash.tint = 0xffffff;
    this.container.addChild(flash);

    const startTime = performance.now();
    return new Promise((resolve) => {
      const animate = () => {
        const elapsed = performance.now() - startTime;
        if (elapsed >= durationMs) {
          this.container.removeChild(flash);
          flash.destroy();
          resolve();
          return;
        }
        flash.alpha = 0.6 * (1 - elapsed / durationMs);
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  /**
   * Confetti burst (tier unlock, run complete).
   */
  emitConfetti(canvasWidth: number, count: number = 30): void {
    const colors = [0xf0c040, 0x40c060, 0x4080e0, 0xe04040, 0xc060e0];
    for (let i = 0; i < count; i++) {
      const p = this.particles.find((p) => !p.active);
      if (!p) break;

      p.active = true;
      p.sprite.visible = true;
      p.sprite.position.set(Math.random() * canvasWidth, -10);
      p.sprite.tint = colors[i % colors.length];
      p.sprite.alpha = 1;
      p.sprite.scale.set(2 + Math.random() * 2);
      p.vx = (Math.random() - 0.5) * 40;
      p.vy = 30 + Math.random() * 60;
      p.gravity = 50;
      p.life = 0;
      p.maxLife = 1.0 + Math.random() * 0.5;
    }
  }

  /**
   * Call every frame from Pixi ticker. Advances particle physics.
   */
  update(deltaSeconds: number): void {
    // Update particles
    for (const p of this.particles) {
      if (!p.active) continue;

      p.life += deltaSeconds;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }

      p.vy += p.gravity * deltaSeconds;
      p.sprite.position.x += p.vx * deltaSeconds;
      p.sprite.position.y += p.vy * deltaSeconds;
      p.sprite.alpha = 1 - p.life / p.maxLife;
    }

    // Update damage texts
    for (const dt of this.damageTexts) {
      if (!dt.active) continue;

      dt.life += deltaSeconds;
      if (dt.life >= dt.maxLife) {
        dt.active = false;
        dt.text.visible = false;
        continue;
      }

      dt.text.position.y += dt.vy * deltaSeconds;
      dt.text.alpha = 1 - dt.life / dt.maxLife;
    }
  }

  destroy(): void {
    for (const p of this.particles) p.sprite.destroy();
    for (const dt of this.damageTexts) dt.text.destroy();
    this.container.destroy({ children: true });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/battle/canvas/VFXManager.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/battle/canvas/VFXManager.ts \
  packages/summon/src/client/battle/canvas/VFXManager.test.ts
git commit -m "feat: VFXManager — particle pool, damage floats, screen effects"
```

---

## Task 8: Wire BattleCanvas into BattlePage + Animation Consumption

Integrate BattleCanvas into BattlePage, replacing BattleScene. Wire the animation store consumption loop so Pixi responds to animation commands dispatched by BattleOverlay.

**Files:**
- Modify: `src/client/battle/canvas/BattleCanvas.tsx` (add enemy, hero, VFX, animation loop)
- Modify: `src/client/pages/BattlePage.tsx` (swap BattleScene → BattleCanvas)
- Modify: `src/client/components/battle/BattleOverlay.tsx` (use animation store instead of triggerBattleAnim)

- [ ] **Step 1: Update BattleCanvas to integrate all renderers and consume animation commands**

Add to `BattleCanvas.tsx`: enemy renderer, hero renderer, VFX manager, and the animation consumption loop that watches the animation store. The full updated component should:

1. Create Pixi Application on mount
2. Add BackgroundRenderer, EnemyRenderer, HeroRenderer, VFXManager as Pixi children
3. Load sprites from manifest (with placeholder fallback)
4. On each Pixi ticker frame, call `vfx.update(delta)`
5. Watch `useAnimationStore` for pending commands, execute the corresponding renderer method, then call `consume()` when done

Key animation command → renderer mapping:
```
"hero-attack"     → enemy.shake(200) + enemy.flashWhite(100) + vfx.emitBurst(enemyPos)
"hero-dodge"      → hero.dodge(350)
"hero-step-aside" → hero.stepAside(250)
"hero-flinch"     → hero.flinch(350)
"enemy-hit"       → enemy.shake(200) + enemy.flashWhite(100)
"enemy-defeat"    → enemy.playState("defeat") + enemy.fadeOut(500) + vfx.emitBurst(enemyPos)
"damage-float"    → vfx.showDamage(enemyPos, value)
"screen-shake"    → vfx.screenShake(300)
"screen-flash"    → vfx.screenFlash(200)
"star-burst"      → vfx.emitBurst(starCounterPos, 8, 0xf0c040)
"confetti"        → vfx.emitConfetti(canvasWidth)
```

- [ ] **Step 2: Update BattlePage to use BattleCanvas**

Replace in `BattlePage.tsx`:
```tsx
// REMOVE:
import { BattleScene } from "../components/battle/BattleScene.js";

// ADD:
import { BattleCanvas } from "../battle/canvas/BattleCanvas.js";
```

In the FIGHT phase render, replace `<BattleScene />` with:
```tsx
<BattleCanvas
  tier={currentTier}
  enemyId={enemyId}
  enemyHp={enemyHp}
  enemyMaxHp={enemyMaxHp}
/>
```

Remove the AnimationLayer import and usage if present.

- [ ] **Step 3: Update BattleOverlay to use animation store**

Replace in `BattleOverlay.tsx`:
```tsx
// REMOVE:
import { triggerBattleAnim } from "./BattleScene.js";

// ADD:
import { useAnimationStore } from "../../state/animation-store.js";
```

In `handleAnswerSubmit`, replace all `triggerBattleAnim(...)` calls with:
```tsx
const dispatch = useAnimationStore.getState().dispatch;

// Instead of: await triggerBattleAnim("hero-attack");
await dispatch({ type: "hero-attack" });

// Instead of: window.__showDamage?.(damage, ...);
await dispatch({ type: "damage-float", value: damage });

// Instead of: await triggerBattleAnim("enemy-hit");
await dispatch({ type: "enemy-hit" });

// Instead of: await triggerBattleAnim("enemy-defeat");
await dispatch({ type: "enemy-defeat" });
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/battle/canvas/BattleCanvas.tsx \
  packages/summon/src/client/pages/BattlePage.tsx \
  packages/summon/src/client/components/battle/BattleOverlay.tsx
git commit -m "feat: wire BattleCanvas into BattlePage, replace triggerBattleAnim with animation store"
```

---

## Task 9: Enemy Assignment in Run Map

Add enemy IDs to map nodes so each encounter knows which sprite to show. Standard enemies are picked from the pool with no repeats within a run. Bosses are tier-specific.

**Files:**
- Modify: `src/shared/types.ts` (add `enemyId` to `MapNode`)
- Modify: `src/engine/run-map.ts` (assign enemy IDs)
- Modify: `src/client/state/game-store.ts` (pass `enemyId` to encounter state)
- Test: update existing `run-map.test.ts`

- [ ] **Step 1: Add `enemyId` field to MapNode in types.ts**

```ts
// In src/shared/types.ts, add to MapNode interface:
enemyId: string;
```

- [ ] **Step 2: Update run-map.ts to assign enemy IDs**

The `generateRunMap` function needs access to the standard enemy pool and tier bosses. Add a parameter for the enemy pool config, or import the manifest types. Since the engine should stay pure (no fetch), pass the pool as a parameter:

```ts
// Add to generateRunMap parameters:
interface EnemyPoolConfig {
  standardPool: string[];
  mysteryEnemy: string;
  tierBosses: Record<string, string>;
}
```

For each node, assign:
- `fight` → pick from `standardPool` using seeded RNG, no repeats within run
- `mystery` → `mysteryEnemy`
- `boss` → `tierBosses[tier]`

- [ ] **Step 3: Update game-store.ts to track enemyId**

Add `enemyId: string` to the encounter state. Set it in `startEncounter` from the current map node.

- [ ] **Step 4: Update existing run-map tests to verify enemy assignment**

Add test cases:
- All fight nodes get distinct enemy IDs (no repeats within a run)
- Mystery nodes get the mystery enemy ID
- Boss node gets the tier-specific boss ID
- Same seed produces same enemy assignments

- [ ] **Step 5: Run tests**

Run: `npx pnpm --filter summon test -- src/engine/run-map`
Expected: All tests PASS

- [ ] **Step 6: Commit**

```bash
git add packages/summon/src/shared/types.ts \
  packages/summon/src/engine/run-map.ts \
  packages/summon/src/engine/run-map.test.ts \
  packages/summon/src/client/state/game-store.ts
git commit -m "feat: assign enemy IDs to run map nodes"
```

---

## Task 10: Chiptune SFX — Replace Synthesized Sounds

Replace the 7 synthesized oscillator sounds in `use-sound.ts` with file-based chiptune SFX playback. Add 3 new sound effects. Source placeholder files initially.

**Files:**
- Modify: `src/client/hooks/use-sound.ts` (file-based playback)
- Create: `public/audio/sfx/` directory with placeholder or sourced audio files

- [ ] **Step 1: Create placeholder SFX files**

For development, create tiny silent MP3 files (or source free chiptune clips). The AudioManager's `play()` method already handles file-based playback. Place files in:
```
public/audio/sfx/
  card-play.mp3
  correct.mp3
  wrong.mp3
  shape-match.mp3
  enemy-defeat.mp3
  tier-unlock.mp3
  boss-entrance.mp3
  enemy-hit.mp3
  star-collect.mp3
  turn-start.mp3
```

- [ ] **Step 2: Rewrite use-sound.ts for file-based playback**

```ts
// src/client/hooks/use-sound.ts
import { useCallback } from "react";
import { getAudioManager } from "../audio/audio-manager.js";

export type SoundEffect =
  | "card-play"
  | "correct"
  | "wrong"
  | "shape-match"
  | "enemy-defeat"
  | "tier-unlock"
  | "boss-entrance"
  | "enemy-hit"
  | "star-collect"
  | "turn-start";

const SFX_PATH: Record<SoundEffect, string> = {
  "card-play": "/audio/sfx/card-play.mp3",
  correct: "/audio/sfx/correct.mp3",
  wrong: "/audio/sfx/wrong.mp3",
  "shape-match": "/audio/sfx/shape-match.mp3",
  "enemy-defeat": "/audio/sfx/enemy-defeat.mp3",
  "tier-unlock": "/audio/sfx/tier-unlock.mp3",
  "boss-entrance": "/audio/sfx/boss-entrance.mp3",
  "enemy-hit": "/audio/sfx/enemy-hit.mp3",
  "star-collect": "/audio/sfx/star-collect.mp3",
  "turn-start": "/audio/sfx/turn-start.mp3",
};

export function useSound() {
  const play = useCallback((effect: SoundEffect) => {
    const audio = getAudioManager();
    if (audio.muted) return;
    audio.play(SFX_PATH[effect]).catch(() => {
      // SFX failure is silent — sound is never sole game indicator
    });
  }, []);

  return { play };
}
```

- [ ] **Step 3: Verify TypeScript compiles and existing sound call sites work**

The function signature changes from `play(effect)` with synthesized audio to `play(effect)` with file-based audio — same external API, different internals. Check that all imports of `useSound` still work.

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/hooks/use-sound.ts \
  packages/summon/public/audio/sfx/
git commit -m "feat: replace synthesized SFX with chiptune file-based playback"
```

---

## Task 11: Music Manager — Background Music and Boss Tracks

Create a MusicManager for looping background music with crossfade, volume ducking during answer overlay, and per-tier boss tracks.

**Files:**
- Create: `src/client/audio/music-manager.ts`
- Test: `src/client/audio/music-manager.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/client/audio/music-manager.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { MusicManager } from "./music-manager.js";

// Mock AudioContext
const mockGainNode = { gain: { value: 0.4, setTargetAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() };
const mockSource = {
  buffer: null,
  connect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  loop: false,
  addEventListener: vi.fn(),
};
const mockCtx = {
  createGain: vi.fn().mockReturnValue(mockGainNode),
  createBufferSource: vi.fn().mockReturnValue(mockSource),
  currentTime: 0,
  destination: {},
  state: "running",
  decodeAudioData: vi.fn(),
} as unknown as AudioContext;

describe("MusicManager", () => {
  let manager: MusicManager;

  beforeEach(() => {
    manager = new MusicManager(mockCtx);
  });

  it("initializes with default volume", () => {
    expect(manager.volume).toBe(0.4);
  });

  it("ducks volume and restores", () => {
    manager.duck(0.15, 200);
    expect(mockGainNode.gain.linearRampToValueAtTime).toHaveBeenCalled();

    manager.unduck(200);
    expect(mockGainNode.gain.linearRampToValueAtTime).toHaveBeenCalledTimes(2);
  });

  it("stops playback", () => {
    manager.stop();
    // Should not throw even with no active source
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx pnpm --filter summon test -- src/client/audio/music-manager.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write the MusicManager**

```ts
// src/client/audio/music-manager.ts

export class MusicManager {
  private ctx: AudioContext;
  private gainNode: GainNode;
  private currentSource: AudioBufferSourceNode | null = null;
  private currentTrack: string | null = null;
  private _volume = 0.4;
  private _muted = false;
  private cache = new Map<string, AudioBuffer>();

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = this._volume;
    this.gainNode.connect(ctx.destination);
  }

  get volume(): number {
    return this._volume;
  }

  set volume(v: number) {
    this._volume = Math.max(0, Math.min(1, v));
    if (!this._muted) {
      this.gainNode.gain.value = this._volume;
    }
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(m: boolean) {
    this._muted = m;
    this.gainNode.gain.value = m ? 0 : this._volume;
  }

  /**
   * Load and cache an audio file.
   */
  private async load(url: string): Promise<AudioBuffer> {
    const cached = this.cache.get(url);
    if (cached) return cached;

    const res = await fetch(url);
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await this.ctx.decodeAudioData(arrayBuf);
    this.cache.set(url, audioBuf);
    return audioBuf;
  }

  /**
   * Start looping a track. If a track is already playing, crossfade.
   */
  async playLoop(url: string, crossfadeMs: number = 500): Promise<void> {
    if (this.currentTrack === url) return;

    const buffer = await this.load(url);

    // Fade out current
    if (this.currentSource) {
      const oldSource = this.currentSource;
      const fadeTime = crossfadeMs / 1000;
      this.gainNode.gain.linearRampToValueAtTime(0, this.ctx.currentTime + fadeTime);

      setTimeout(() => {
        try { oldSource.stop(); } catch {}
      }, crossfadeMs);
    }

    // Start new source
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.gainNode);
    source.start();

    // Fade in
    const targetVol = this._muted ? 0 : this._volume;
    this.gainNode.gain.value = 0;
    this.gainNode.gain.linearRampToValueAtTime(targetVol, this.ctx.currentTime + crossfadeMs / 1000);

    this.currentSource = source;
    this.currentTrack = url;
  }

  /**
   * Duck volume (e.g., during answer overlay for narration clarity).
   */
  duck(targetVolume: number, durationMs: number): void {
    const t = this.ctx.currentTime + durationMs / 1000;
    this.gainNode.gain.linearRampToValueAtTime(
      this._muted ? 0 : targetVolume,
      t,
    );
  }

  /**
   * Restore volume after ducking.
   */
  unduck(durationMs: number): void {
    const t = this.ctx.currentTime + durationMs / 1000;
    this.gainNode.gain.linearRampToValueAtTime(
      this._muted ? 0 : this._volume,
      t,
    );
  }

  /**
   * Stop all music.
   */
  stop(): void {
    if (this.currentSource) {
      try { this.currentSource.stop(); } catch {}
      this.currentSource = null;
      this.currentTrack = null;
    }
  }

  /**
   * Preload a track without playing it.
   */
  async preload(url: string): Promise<void> {
    await this.load(url);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx pnpm --filter summon test -- src/client/audio/music-manager.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/audio/music-manager.ts \
  packages/summon/src/client/audio/music-manager.test.ts
git commit -m "feat: MusicManager — looping background music with crossfade and ducking"
```

---

## Task 12: Answer Overlay Object Visualization

Add pixel art object visualization to the answer overlay. When a problem opens, themed items (potions, coins, gems per tier) appear above the math text, showing two groups corresponding to the operands.

**Files:**
- Create: `src/client/components/battle/ObjectVisualization.tsx`
- Modify: `src/client/components/battle/AnswerOverlay.tsx` (add ObjectVisualization)

- [ ] **Step 1: Create ObjectVisualization component**

```tsx
// src/client/components/battle/ObjectVisualization.tsx
import type { OperationType } from "../../../shared/index.js";

interface ObjectVisualizationProps {
  operandA: number;
  operandB: number;
  operationType: OperationType;
  tier: number;
  /** URL to the tier's object sprite image (32x32 pixel art) */
  objectUrl: string;
}

/**
 * Renders two groups of pixel art objects to visualize a math problem.
 * - Addition: [group A] + [group B]
 * - Subtraction: [group A with some faded] (showing removal)
 * - Missing addend: [group A] + [? group] = total
 *
 * Constraint: supplementary visualization only — must not obscure math text (DI-1).
 */
export function ObjectVisualization({
  operandA,
  operandB,
  operationType,
  tier,
  objectUrl,
}: ObjectVisualizationProps) {
  const isSubtraction = operationType === "SUB_BASIC" || operationType === "SUB_ADVANCED";
  const isMissingAddend = operationType === "MISSING_ADDEND";

  const renderGroup = (count: number, faded: boolean = false) => {
    const items: React.ReactNode[] = [];
    // Arrange in rows of 5
    for (let i = 0; i < count; i++) {
      items.push(
        <img
          key={i}
          src={objectUrl}
          alt=""
          width={28}
          height={28}
          style={{
            imageRendering: "pixelated",
            opacity: faded ? 0.3 : 1,
            transition: "opacity 0.3s",
          }}
        />,
      );
    }
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", maxWidth: 160 }}>
        {items}
      </div>
    );
  };

  const renderQuestionGroup = (count: number) => (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", maxWidth: 160,
      border: "2px dashed var(--color-text-muted)",
      borderRadius: "var(--radius-md)",
      padding: 6,
      minWidth: 40,
      minHeight: 28,
    }}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-muted)", fontSize: 18, fontWeight: 700 }}>
          ?
        </span>
      ))}
    </div>
  );

  const operatorSymbol = isSubtraction ? "−" : "+";

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "var(--space-md)",
      padding: "var(--space-sm)",
      opacity: 0.85,
    }}>
      {isSubtraction ? (
        <>
          {/* Show operandA total, with operandB of them faded */}
          {renderGroup(operandA - operandB)}
          <span style={{ fontSize: 24, color: "var(--color-text-muted)", fontWeight: 700 }}>
            {operatorSymbol}
          </span>
          {renderGroup(operandB, true)}
        </>
      ) : isMissingAddend ? (
        <>
          {renderQuestionGroup(1)}
          <span style={{ fontSize: 24, color: "var(--color-text-muted)", fontWeight: 700 }}>+</span>
          {renderGroup(operandB)}
          <span style={{ fontSize: 24, color: "var(--color-text-muted)", fontWeight: 700 }}>=</span>
          {renderGroup(operandA + operandB)}
        </>
      ) : (
        <>
          {renderGroup(operandA)}
          <span style={{ fontSize: 24, color: "var(--color-text-muted)", fontWeight: 700 }}>
            {operatorSymbol}
          </span>
          {renderGroup(operandB)}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Add ObjectVisualization to AnswerOverlay**

In `AnswerOverlay.tsx`, add above the problem text display:

```tsx
import { ObjectVisualization } from "./ObjectVisualization.js";

// Inside the form, before the problem display div:
{currentProblem && (
  <ObjectVisualization
    operandA={currentProblem.operandA}
    operandB={currentProblem.operandB}
    operationType={currentProblem.operationType}
    tier={Number(currentTier)}
    objectUrl={`/sprites/objects/${TIER_OBJECT_MAP[currentTier as Tier]}.png`}
  />
)}
```

Add the tier-to-object mapping:
```ts
const TIER_OBJECT_MAP: Record<string, string> = {
  "1": "potion",
  "2": "coin",
  "3": "gem",
  "4": "crystal",
  "5": "flame",
  "6": "star",
};
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/components/battle/ObjectVisualization.tsx \
  packages/summon/src/client/components/battle/AnswerOverlay.tsx
git commit -m "feat: pixel art object visualization in answer overlay"
```

---

## Task 13: Music Integration in Battle Flow

Wire MusicManager into the battle flow: start battle loop on encounter, crossfade to boss track, duck during answer overlay, stop on victory.

**Files:**
- Modify: `src/client/pages/BattlePage.tsx` (music lifecycle)
- Modify: `src/client/components/battle/BattleOverlay.tsx` (duck/unduck on answer overlay)
- Create: `public/audio/music/` directory with placeholder or sourced tracks

- [ ] **Step 1: Create music file placeholders**

```
public/audio/music/
  battle-loop.mp3
  boss-tier1.mp3
  boss-tier2.mp3
  boss-tier3.mp3
  boss-tier4.mp3
  boss-tier5.mp3
  boss-tier6.mp3
```

- [ ] **Step 2: Add music lifecycle to BattlePage**

In `BattlePage.tsx`, create a MusicManager instance (or singleton) and:
- On `startEncounter`: if boss node, `musicManager.playLoop(bossTrack)`, else `musicManager.playLoop(battleLoop)`
- On victory/ascension complete: `musicManager.stop()`
- On unmount: `musicManager.stop()`

- [ ] **Step 3: Add volume ducking in BattleOverlay**

When `answerOverlayOpen` becomes true: `musicManager.duck(0.15, 200)`
When `answerOverlayOpen` becomes false: `musicManager.unduck(200)`

Use a `useEffect` watching `answerOverlayOpen`.

- [ ] **Step 4: Verify it compiles and runs**

Run: `npx pnpm --filter summon exec -- npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/pages/BattlePage.tsx \
  packages/summon/src/client/components/battle/BattleOverlay.tsx \
  packages/summon/public/audio/music/
git commit -m "feat: integrate background music with battle flow — loop, boss crossfade, overlay ducking"
```

---

## Task 14: Delete Dead Code and Clean Up

Remove replaced/dead files and clean up references.

**Files:**
- Delete: `src/client/components/battle/BattleScene.tsx`
- Delete: `src/client/components/battle/AnimationLayer.tsx`
- Delete: `src/client/components/battle/EnemyDisplay.tsx`
- Modify: `vite.config.ts` (remove GSAP manual chunk if GSAP is unused)

- [ ] **Step 1: Delete dead files**

```bash
rm packages/summon/src/client/components/battle/BattleScene.tsx
rm packages/summon/src/client/components/battle/AnimationLayer.tsx
rm packages/summon/src/client/components/battle/EnemyDisplay.tsx
```

- [ ] **Step 2: Grep for any remaining imports of deleted files**

Search for `BattleScene`, `AnimationLayer`, `EnemyDisplay`, `triggerBattleAnim`, `window.__showDamage` across the codebase. Remove or update any remaining references.

- [ ] **Step 3: Remove GSAP from manualChunks if unused**

Check if GSAP is imported anywhere. If not, remove the `gsap` entry from `vite.config.ts` manualChunks. Keep the `pixi` entry (now in use).

- [ ] **Step 4: Verify build and tests**

Run:
```bash
npx pnpm --filter summon exec -- npx tsc --noEmit
npx pnpm --filter summon test
```
Expected: No errors, all tests pass

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: delete BattleScene, AnimationLayer, EnemyDisplay — replaced by Pixi.js canvas"
```

---

## Task 15: Asset Sourcing Checklist

This is a manual task — source free pixel art assets and place them in the correct directories. Not code, but tracked for completeness.

- [ ] **Step 1: Source enemy sprites (32x32 sprite sheets)**

Need: 4 standard + 1 mystery + 6 bosses = 11 sheets.
Each sheet needs: idle (2-4 frames), hit (1-2 frames), defeat (2-3 frames).
Sources: [itch.io pixel art](https://itch.io/game-assets/tag-pixel-art), [OpenGameArt](https://opengameart.org/).
Place in: `public/sprites/enemies/`

- [ ] **Step 2: Source hero back sprite (32x32)**

Need: 1 kid wizard back view, 2 idle frames.
Place in: `public/sprites/hero/wizard-back.png`

- [ ] **Step 3: Source backgrounds (pixel art battle scenes)**

Need: 6 environments matching tier themes (forest, cave, castle, swamp, volcano, tower).
Place in: `public/sprites/backgrounds/`

- [ ] **Step 4: Source VFX sprites**

Need: hit spark (16x16, 4 frames), defeat poof (32x32, 5 frames), star burst (16x16, 3 frames).
Place in: `public/sprites/vfx/`

- [ ] **Step 5: Source object sprites (32x32 each)**

Need: potion, coin, gem, crystal, flame, star — one per tier.
Place in: `public/sprites/objects/`

- [ ] **Step 6: Source chiptune SFX (10 clips)**

Need: card-play, correct, wrong, shape-match, enemy-defeat, tier-unlock, boss-entrance, enemy-hit, star-collect, turn-start.
Place in: `public/audio/sfx/`

- [ ] **Step 7: Source background music (7 tracks)**

Need: 1 battle loop + 6 boss tracks (chiptune/8-bit style).
Place in: `public/audio/music/`

- [ ] **Step 8: Update manifest.json if sprite sheet frame counts differ from defaults**

Adjust frame indices in `manifest.json` to match actual sprite sheets.

- [ ] **Step 9: Commit assets**

```bash
git add public/sprites/ public/audio/sfx/ public/audio/music/
git commit -m "feat: add pixel art sprites, chiptune SFX, and background music assets"
```

---

## Task Dependency Graph

```
Task 1 (animation store) ──────────────────┐
Task 2 (sprite manifest + loader) ──────┐  │
Task 3 (placeholder sprites) ──────────┐│  │
                                       ││  │
Task 4 (BattleCanvas + background) ←───┘│  │
Task 5 (EnemyRenderer) ←────────────────┘  │
Task 6 (HeroRenderer) ←────────────────────│
Task 7 (VFXManager) ←──────────────────────│
                                            │
Task 8 (wire into BattlePage) ←── Tasks 1,4,5,6,7
Task 9 (enemy assignment in run map) ←── Task 2
Task 10 (chiptune SFX) ── independent
Task 11 (MusicManager) ── independent
Task 12 (object visualization) ── independent
Task 13 (music integration) ←── Tasks 8, 11
Task 14 (cleanup) ←── Task 8
Task 15 (asset sourcing) ── independent, can happen anytime
```

Tasks 1-3, 10, 11, 12, 15 can all proceed in parallel.
Task 8 is the critical integration point.
Task 14 (cleanup) is last.
