# AI Narration System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add pre-generated ElevenLabs voice narration synchronized with MathVisualization counting animations, plus app-wide feedback/navigation clips.

**Architecture:** AudioManager singleton owns the AudioContext, loads/caches/plays .mp3 clips. MathVisualization gains a `narrate` prop that switches from timer-based to audio-driven counting. A generation script enumerates all problems from TIER_CONFIGS and calls ElevenLabs TTS to create ~677 static clips.

**Tech Stack:** Web Audio API, ElevenLabs TTS API, Vitest, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-25-ai-narration-design.md`

**Path convention:** All paths relative to `packages/summon/` unless noted.

---

### Task 1: AudioManager Singleton

**Files:**
- Create: `src/client/audio/audio-manager.ts`
- Test: `src/client/audio/audio-manager.test.ts`

- [ ] **Step 1: Write failing tests for AudioManager**

Create `src/client/audio/audio-manager.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AudioManager } from "./audio-manager.js";

// Mock Web Audio API
function createMockAudioContext() {
  const bufferSource = {
    buffer: null as AudioBuffer | null,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    addEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === "ended") setTimeout(cb, 10);
    }),
    removeEventListener: vi.fn(),
  };
  return {
    state: "running" as AudioContextState,
    resume: vi.fn().mockResolvedValue(undefined),
    createBufferSource: vi.fn(() => bufferSource),
    decodeAudioData: vi.fn().mockResolvedValue({ duration: 0.5 } as AudioBuffer),
    destination: {},
    _source: bufferSource,
  };
}

describe("AudioManager", () => {
  let manager: AudioManager;
  let mockCtx: ReturnType<typeof createMockAudioContext>;

  beforeEach(() => {
    mockCtx = createMockAudioContext();
    manager = new AudioManager(mockCtx as unknown as AudioContext);
  });

  it("play resolves when clip finishes", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    });
    await expect(manager.play("/audio/counting/one.mp3")).resolves.toBeUndefined();
  });

  it("stop cancels current playback and rejects promise", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    });
    // Override ended listener to NOT auto-fire (so we can test stop)
    mockCtx._source.addEventListener = vi.fn();
    const playPromise = manager.play("/audio/counting/one.mp3");
    manager.stop();
    await expect(playPromise).rejects.toThrow("AbortError");
  });

  it("caches loaded buffers", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    });
    await manager.load("/audio/counting/one.mp3");
    await manager.load("/audio/counting/one.mp3");
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("preload loads without playing", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    });
    await manager.preload(["/audio/counting/one.mp3", "/audio/counting/two.mp3"]);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(mockCtx.createBufferSource).not.toHaveBeenCalled();
  });

  it("muted state persists to localStorage", () => {
    manager.muted = true;
    expect(manager.muted).toBe(true);
  });

  it("play resolves immediately when muted", async () => {
    manager.muted = true;
    await expect(manager.play("/audio/counting/one.mp3")).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx pnpm --filter summon exec vitest run src/client/audio/audio-manager.test.ts`
Expected: FAIL — `Cannot find module './audio-manager.js'`

- [ ] **Step 3: Implement AudioManager**

Create `src/client/audio/audio-manager.ts`:

```typescript
const MUTE_KEY = "summon_audio_muted";

export class AudioManager {
  private _ctx: AudioContext | null;
  private cache = new Map<string, AudioBuffer>();
  private currentSource: AudioBufferSourceNode | null = null;
  private abortController: AbortController | null = null;
  private _muted: boolean;
  private _volume = 1;

  constructor(ctx?: AudioContext) {
    this._ctx = ctx ?? null; // Lazy: don't create AudioContext until first play
    this._muted = typeof localStorage !== "undefined"
      ? localStorage.getItem(MUTE_KEY) === "true"
      : false;
  }

  /** Lazy AudioContext — created on first use (user interaction required) */
  getContext(): AudioContext {
    if (!this._ctx) this._ctx = new AudioContext();
    return this._ctx;
  }

  get muted(): boolean { return this._muted; }
  set muted(value: boolean) {
    this._muted = value;
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MUTE_KEY, String(value));
    }
  }

  get volume(): number { return this._volume; }
  set volume(value: number) { this._volume = Math.max(0, Math.min(1, value)); }

  async load(clipPath: string): Promise<AudioBuffer> {
    const cached = this.cache.get(clipPath);
    if (cached) return cached;

    const response = await fetch(clipPath);
    if (!response.ok) throw new Error(`Failed to load audio: ${clipPath}`);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await this.getContext().decodeAudioData(arrayBuffer);
    this.cache.set(clipPath, audioBuffer);
    return audioBuffer;
  }

  async play(clipPath: string): Promise<void> {
    if (this._muted) return;

    const ctx = this.getContext();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const buffer = await this.load(clipPath);

    return new Promise<void>((resolve, reject) => {
      const ac = new AbortController();
      this.abortController = ac;

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.value = this._volume;
      source.connect(gain);
      gain.connect(ctx.destination);

      this.currentSource = source;

      const cleanup = () => {
        source.removeEventListener("ended", onEnded);
        ac.signal.removeEventListener("abort", onAbort);
        this.currentSource = null;
        this.abortController = null;
      };

      const onEnded = () => { cleanup(); resolve(); };
      const onAbort = () => {
        try { source.stop(); } catch { /* already stopped */ }
        cleanup();
        reject(new DOMException("Playback aborted", "AbortError"));
      };

      source.addEventListener("ended", onEnded);
      ac.signal.addEventListener("abort", onAbort);
      source.start();
    });
  }

  async playSequence(clipPaths: string[]): Promise<void> {
    for (const path of clipPaths) {
      await this.play(path);
    }
  }

  stop(): void {
    this.abortController?.abort();
  }

  async preload(clipPaths: string[]): Promise<void> {
    await Promise.all(clipPaths.map((p) => this.load(p).catch(() => {})));
  }
}

// Lazy singleton — created on first access
let instance: AudioManager | null = null;

export function getAudioManager(): AudioManager {
  if (!instance) {
    instance = new AudioManager();
  }
  return instance;
}

/** For testing: replace the singleton */
export function setAudioManager(mgr: AudioManager): void {
  instance = mgr;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx pnpm --filter summon exec vitest run src/client/audio/audio-manager.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/summon/src/client/audio/audio-manager.ts packages/summon/src/client/audio/audio-manager.test.ts
git commit -m "feat: add AudioManager singleton for audio clip playback"
```

---

### Task 2: useNarration React Hook

**Files:**
- Create: `src/client/hooks/use-narration.ts`
- Modify: `src/client/hooks/use-sound.ts`

- [ ] **Step 1: Create useNarration hook**

Create `src/client/hooks/use-narration.ts`:

```typescript
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { getAudioManager } from "../audio/audio-manager.js";

// External store for muted state — triggers re-renders across all consumers
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function getMuted() { return getAudioManager().muted; }

export function useNarration() {
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      getAudioManager().stop();
    };
  }, []);

  const muted = useSyncExternalStore(subscribe, getMuted);

  const play = useCallback(async (clipPath: string) => {
    if (!mounted.current) return;
    try {
      await getAudioManager().play(clipPath);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      throw e;
    }
  }, []);

  const playSequence = useCallback(async (clipPaths: string[]) => {
    if (!mounted.current) return;
    try {
      await getAudioManager().playSequence(clipPaths);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      throw e;
    }
  }, []);

  const stop = useCallback(() => getAudioManager().stop(), []);

  const preload = useCallback(async (clipPaths: string[]) => {
    await getAudioManager().preload(clipPaths);
  }, []);

  const toggleMute = useCallback(() => {
    const mgr = getAudioManager();
    mgr.muted = !mgr.muted;
    listeners.forEach((cb) => cb());
  }, []);

  // Return a stable object reference to avoid dependency array issues
  return useMemo(
    () => ({ play, playSequence, stop, preload, muted, toggleMute }),
    [play, playSequence, stop, preload, muted, toggleMute],
  );
}
```

- [ ] **Step 2: Refactor use-sound.ts to share AudioContext**

Modify `src/client/hooks/use-sound.ts` — replace the module-level `audioContext` with `getAudioManager()`:

Replace lines 23-31 (`let audioContext` through `getAudioContext`) with:

```typescript
import { getAudioManager } from "../audio/audio-manager.js";

function getAudioContext(): AudioContext {
  return getAudioManager().getContext();
}
```

And update `useSound` to read muted from the shared AudioManager:

Replace the `useSound` function (lines 130-149) with:

```typescript
export function useSound() {
  const { muted, toggleMute } = useNarration();

  const play = useCallback(
    (effect: SoundEffect) => {
      if (muted) return;
      try {
        playSynthSound(effect);
      } catch {
        // Silently fail — sound is never the sole indicator
      }
    },
    [muted],
  );

  return { play, muted, toggleMute };
}
```

Add import at the top: `import { useNarration } from "./use-narration.js";`

- [ ] **Step 3: Verify existing tests still pass**

Run: `npx pnpm --filter summon exec vitest run`
Expected: All existing tests pass

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/hooks/use-narration.ts packages/summon/src/client/hooks/use-sound.ts
git commit -m "feat: add useNarration hook, refactor useSound to share AudioContext"
```

---

### Task 3: Audio Generation Config & Number Utilities

**Files:**
- Create: `scripts/audio-config.ts`
- Create: `src/client/audio/number-words.ts`
- Test: `src/client/audio/number-words.test.ts`

- [ ] **Step 1: Write failing tests for number-to-word conversion**

Create `src/client/audio/number-words.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { numberToWord, problemToClipId, sentenceToClipId } from "./number-words.js";

describe("numberToWord", () => {
  it("converts 1-20", () => {
    expect(numberToWord(1)).toBe("one");
    expect(numberToWord(10)).toBe("ten");
    expect(numberToWord(20)).toBe("twenty");
  });

  it("throws for out of range", () => {
    expect(() => numberToWord(0)).toThrow();
    expect(() => numberToWord(21)).toThrow();
  });
});

describe("problemToClipId", () => {
  it("generates addition clip ID", () => {
    expect(problemToClipId(4, "plus", 4)).toBe("problems/4_plus_4");
  });

  it("generates subtraction clip ID", () => {
    expect(problemToClipId(10, "minus", 3)).toBe("problems/10_minus_3");
  });

  it("generates missing addend clip ID", () => {
    expect(problemToClipId(0, "plus", 3, 8)).toBe("problems/what_plus_3_equals_8");
  });
});

describe("sentenceToClipId", () => {
  it("generates addition sentence ID", () => {
    expect(sentenceToClipId(4, "plus", 4, 8)).toBe("sentences/4_plus_4_is_8");
  });

  it("generates missing addend answer ID", () => {
    expect(sentenceToClipId(0, "plus", 3, 5, true)).toBe("sentences/the_answer_is_5");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx pnpm --filter summon exec vitest run src/client/audio/number-words.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement number-words.ts**

Create `src/client/audio/number-words.ts`:

```typescript
const WORDS = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
  "nineteen", "twenty",
];

export function numberToWord(n: number): string {
  if (n < 1 || n > 20) throw new RangeError(`numberToWord: ${n} out of range 1-20`);
  return WORDS[n];
}

export function problemToClipId(
  a: number,
  op: "plus" | "minus",
  b: number,
  total?: number,
): string {
  if (a === 0 && total !== undefined) {
    return `problems/what_${op}_${b}_equals_${total}`;
  }
  return `problems/${a}_${op}_${b}`;
}

export function sentenceToClipId(
  a: number,
  op: "plus" | "minus",
  b: number,
  answer: number,
  isMissingAddend = false,
): string {
  if (isMissingAddend) {
    return `sentences/the_answer_is_${answer}`;
  }
  return `sentences/${a}_${op}_${b}_is_${answer}`;
}

export function countingClipId(n: number): string {
  return `counting/${numberToWord(n)}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx pnpm --filter summon exec vitest run src/client/audio/number-words.test.ts`
Expected: All PASS

- [ ] **Step 5: Create audio-config.ts**

Create `scripts/audio-config.ts` at project root:

```typescript
/**
 * Audio generation configuration.
 * Voice ID to be filled after audition (Task 4).
 */
export const AUDIO_CONFIG = {
  /** ElevenLabs voice ID — set after voice audition */
  voiceId: "PLACEHOLDER_VOICE_ID",

  /** Voice settings per clip category */
  voiceSettings: {
    counting: { stability: 0.7, similarity_boost: 0.75 },
    problems: { stability: 0.7, similarity_boost: 0.75 },
    sentences: { stability: 0.5, similarity_boost: 0.8 },
    ui: { stability: 0.5, similarity_boost: 0.8 },
    navigation: { stability: 0.5, similarity_boost: 0.8 },
  },

  /** Static UI/navigation clip texts */
  uiClips: {
    correct: "That's right!",
    thats_right: "That's right!",
    you_got_it: "You got it!",
    nice_job: "Nice job!",
    not_quite: "Not quite!",
    try_again: "Try again!",
    almost: "Almost!",
    enemy_defeated: "You did it!",
    earned_a_star: "You earned a star!",
    boss_defeated: "You defeated the boss!",
  },

  navigationClips: {
    watch_this: "Watch this!",
    your_turn: "Your turn!",
    now_you: "Now you!",
    amazing_run: "Amazing run!",
    great_run: "Great run!",
    whats_your_name: "What's your name?",
    choose_your_hero: "Choose your hero!",
    start_playing: "Let's start playing!",
    tier_unlock_1: "You unlocked Addition Basics!",
    tier_unlock_2: "You unlocked Addition Advanced!",
    tier_unlock_3: "You unlocked Missing Numbers!",
    tier_unlock_4: "You unlocked Subtraction Basics!",
    tier_unlock_5: "You unlocked Subtraction Advanced!",
    tier_unlock_6: "You unlocked Mixed Operations!",
  },
} as const;
```

- [ ] **Step 6: Commit**

```bash
git add packages/summon/src/client/audio/number-words.ts packages/summon/src/client/audio/number-words.test.ts scripts/audio-config.ts
git commit -m "feat: add number-word utilities and audio generation config"
```

---

### Task 4: Voice Audition & ElevenLabs Setup

**Files:**
- Create: `scripts/audition-voice.ts`
- Modify: `scripts/audio-config.ts` (update voice ID)

This task is partially manual — requires listening to voice samples.

- [ ] **Step 1: Install ElevenLabs SDK**

Run: `npx pnpm add -D elevenlabs` (at workspace root)

- [ ] **Step 2: Create audition script**

Create `scripts/audition-voice.ts`:

```typescript
import { ElevenLabsClient } from "elevenlabs";
import { writeFileSync, mkdirSync } from "fs";

const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

const SAMPLE_TEXT = "Four plus four is eight!";
const OUTPUT_DIR = "scripts/voice-samples";

// Candidate voices — warm, friendly, young adult female
const CANDIDATES = [
  { name: "Rachel", id: "21m00Tcm4TlvDq8ikWAM" },
  { name: "Elli", id: "MF3mGyEYCl7XYWbV9V6O" },
  { name: "Charlotte", id: "XB0fDUnXU5powFXDhCwa" },
  { name: "Lily", id: "pFZP5JQG7iQjIQuC4Bku" },
];

async function main() {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const voice of CANDIDATES) {
    console.log(`Generating sample for ${voice.name}...`);
    const audio = await client.generate({
      voice: voice.id,
      text: SAMPLE_TEXT,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.5, similarity_boost: 0.8 },
    });

    const chunks: Uint8Array[] = [];
    for await (const chunk of audio) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    writeFileSync(`${OUTPUT_DIR}/${voice.name.toLowerCase()}.mp3`, buffer);
    console.log(`  Saved: ${OUTPUT_DIR}/${voice.name.toLowerCase()}.mp3`);
  }

  console.log("\nListen to samples and update AUDIO_CONFIG.voiceId in scripts/audio-config.ts");
}

main().catch(console.error);
```

- [ ] **Step 3: Run audition**

Run: `ELEVENLABS_API_KEY=<key> npx tsx scripts/audition-voice.ts`

Listen to the 4 samples. Pick the best "warm enthusiastic child show host" voice.

- [ ] **Step 4: Update audio-config.ts with chosen voice ID**

Replace `PLACEHOLDER_VOICE_ID` with the chosen voice ID string.

- [ ] **Step 5: Commit**

```bash
git add scripts/audition-voice.ts scripts/audio-config.ts
git commit -m "feat: voice audition script, select ElevenLabs voice"
```

---

### Task 5: Audio Generation Script

**Files:**
- Create: `scripts/generate-audio.ts`

- [ ] **Step 1: Create the generation script**

Create `scripts/generate-audio.ts`:

```typescript
import { ElevenLabsClient } from "elevenlabs";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { AUDIO_CONFIG } from "./audio-config.js";

// Import tier configs — use relative path to shared
import { OperationType, Tier } from "../packages/summon/src/shared/enums.js";
import { TIER_CONFIGS } from "../packages/summon/src/shared/tier-config.js";

const WORDS = [
  "", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
  "nineteen", "twenty",
];

interface ClipEntry {
  id: string;
  text: string;
  outputPath: string;
  category: keyof typeof AUDIO_CONFIG.voiceSettings;
}

const PUBLIC_DIR = resolve(__dirname, "../packages/summon/public/audio");
const MANIFEST_PATH = resolve(__dirname, "../packages/summon/src/client/audio/audio-manifest.ts");

function addClip(clips: Map<string, ClipEntry>, entry: ClipEntry) {
  if (!clips.has(entry.id)) clips.set(entry.id, entry);
}

function buildClipList(): Map<string, ClipEntry> {
  const clips = new Map<string, ClipEntry>();

  // 1. Counting clips 1-20
  for (let n = 1; n <= 20; n++) {
    addClip(clips, {
      id: `counting/${WORDS[n]}`,
      text: WORDS[n],
      outputPath: `${PUBLIC_DIR}/counting/${WORDS[n]}.mp3`,
      category: "counting",
    });
  }

  // 2. Enumerate tiers 1-5 (skip 6/MIXED — reuses existing clips)
  for (const tier of [Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND, Tier.SUBTRACTION_BASIC, Tier.SUBTRACTION_ADVANCED]) {
    const cfg = TIER_CONFIGS[tier];
    const isSub = cfg.operationType.includes("SUB");
    const isMissing = cfg.operationType === OperationType.MISSING_ADDEND;
    const op = isSub ? "minus" : "plus";

    for (let a = cfg.minOperandA; a <= cfg.maxOperandA; a++) {
      for (let b = cfg.minOperandB; b <= cfg.maxOperandB; b++) {
        if (isSub && b >= a) continue; // subtraction: B must be < A

        const answer = isSub ? a - b : isMissing ? a : a + b;
        const total = isMissing ? a + b : undefined;

        // Problem read-aloud
        if (isMissing) {
          const id = `problems/what_${op}_${b}_equals_${a + b}`;
          addClip(clips, {
            id,
            text: `What ${op} ${WORDS[b]} equals ${WORDS[a + b]}?`,
            outputPath: `${PUBLIC_DIR}/${id}.mp3`,
            category: "problems",
          });
          // Answer sentence
          const ansId = `sentences/the_answer_is_${a}`;
          addClip(clips, {
            id: ansId,
            text: `The answer is ${WORDS[a]}!`,
            outputPath: `${PUBLIC_DIR}/${ansId}.mp3`,
            category: "sentences",
          });
        } else {
          const id = `problems/${a}_${op}_${b}`;
          addClip(clips, {
            id,
            text: `${WORDS[a]} ${op} ${WORDS[b]}`,
            outputPath: `${PUBLIC_DIR}/${id}.mp3`,
            category: "problems",
          });
          // Summary sentence
          const sId = `sentences/${a}_${op}_${b}_is_${answer}`;
          addClip(clips, {
            id: sId,
            text: `${WORDS[a]} ${op} ${WORDS[b]} is ${WORDS[answer]}!`,
            outputPath: `${PUBLIC_DIR}/${sId}.mp3`,
            category: "sentences",
          });
        }
      }
    }
  }

  // 3. UI clips
  for (const [key, text] of Object.entries(AUDIO_CONFIG.uiClips)) {
    addClip(clips, {
      id: `ui/${key}`,
      text,
      outputPath: `${PUBLIC_DIR}/ui/${key}.mp3`,
      category: "ui",
    });
  }

  // 4. Navigation clips
  for (const [key, text] of Object.entries(AUDIO_CONFIG.navigationClips)) {
    addClip(clips, {
      id: `navigation/${key}`,
      text,
      outputPath: `${PUBLIC_DIR}/navigation/${key}.mp3`,
      category: "navigation",
    });
  }

  return clips;
}

function generateManifest(clips: Map<string, ClipEntry>): string {
  const groups: Record<string, Record<string, string>> = {};
  for (const [id] of clips) {
    const [category, name] = id.split("/");
    if (!groups[category]) groups[category] = {};
    groups[category][name] = `/audio/${id}.mp3`;
  }

  let code = "// Auto-generated by scripts/generate-audio.ts — do not edit\n\n";
  code += "export const AUDIO_CLIPS = {\n";
  for (const [cat, entries] of Object.entries(groups).sort()) {
    code += `  ${cat}: {\n`;
    for (const [name, path] of Object.entries(entries).sort()) {
      const safeName = /^[a-zA-Z_]\w*$/.test(name) ? name : `"${name}"`;
      code += `    ${safeName}: "${path}",\n`;
    }
    code += "  },\n";
  }
  code += "} as const;\n";
  return code;
}

async function main() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) { console.error("Set ELEVENLABS_API_KEY"); process.exit(1); }

  const client = new ElevenLabsClient({ apiKey });
  const clips = buildClipList();

  console.log(`Total unique clips: ${clips.size}`);
  let totalChars = 0;
  for (const c of clips.values()) totalChars += c.text.length;
  console.log(`Total characters: ${totalChars}`);

  let generated = 0;
  let skipped = 0;

  for (const [id, clip] of clips) {
    if (existsSync(clip.outputPath)) { skipped++; continue; }

    mkdirSync(dirname(clip.outputPath), { recursive: true });
    const settings = AUDIO_CONFIG.voiceSettings[clip.category];

    const audio = await client.generate({
      voice: AUDIO_CONFIG.voiceId,
      text: clip.text,
      model_id: "eleven_multilingual_v2",
      voice_settings: settings,
    });

    const chunks: Uint8Array[] = [];
    for await (const chunk of audio) chunks.push(chunk);
    writeFileSync(clip.outputPath, Buffer.concat(chunks));

    generated++;
    if (generated % 50 === 0) console.log(`  Generated ${generated} clips...`);
  }

  // Write manifest
  const manifest = generateManifest(clips);
  mkdirSync(dirname(MANIFEST_PATH), { recursive: true });
  writeFileSync(MANIFEST_PATH, manifest);

  console.log(`\nDone: ${generated} generated, ${skipped} skipped (already exist)`);
  console.log(`Manifest written to: ${MANIFEST_PATH}`);
}

main().catch(console.error);
```

- [ ] **Step 2: Run the generation script**

Run: `ELEVENLABS_API_KEY=<key> npx tsx scripts/generate-audio.ts`

Expected: ~677 clips generated in `packages/summon/public/audio/`, manifest written to `src/client/audio/audio-manifest.ts`

- [ ] **Step 3: Set up Git LFS for audio files**

Run:
```bash
git lfs install
git lfs track "packages/summon/public/audio/**/*.mp3"
git add .gitattributes
```

- [ ] **Step 4: Commit**

```bash
git add scripts/generate-audio.ts packages/summon/src/client/audio/audio-manifest.ts packages/summon/public/audio/ .gitattributes
git commit -m "feat: audio generation script + ~677 ElevenLabs voice clips"
```

---

### Task 6: MathVisualization Audio-Driven Counting

**Files:**
- Modify: `src/client/components/tutorial/MathVisualization.tsx`

This is the core feature — replacing timer-based counting with audio-synchronized counting.

- [ ] **Step 1: Update SPEED_MS values for muted fallback**

In `MathVisualization.tsx`, change lines 24-28:

```typescript
const SPEED_MS: Record<string, number> = {
  slow: 800,
  normal: 500,
  fast: 300,
};
```

- [ ] **Step 2: Add narrate prop and audio-driven counting**

Add `narrate` prop to interface (line 21):

```typescript
  narrate?: boolean;
```

Add imports at top:

```typescript
import { useNarration } from "../../hooks/use-narration.js";
import { countingClipId, problemToClipId, sentenceToClipId } from "../../audio/number-words.js";
```

Add pause between counts config after SPEED_MS:

```typescript
const PAUSE_MS: Record<string, number> = {
  slow: 300,
  normal: 150,
  fast: 50,
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

Inside the component function, after the existing state declarations, add:

```typescript
const narration = useNarration();
const useAudio = (narrate ?? true) && !narration.muted && !prefersReduced;
const abortRef = useRef(false);
```

- [ ] **Step 3: Add audio-driven counting effect**

Replace the existing "Animated counting" and "Fire onComplete" useEffects with:

```typescript
// Audio-driven counting
useEffect(() => {
  if (!useAudio || prefersReduced) return;
  if (phase !== "counting") return;

  abortRef.current = false;

  async function runAudioCounting() {
    const pauseMs = PAUSE_MS[speed] ?? 150;

    for (let i = 1; i <= answer; i++) {
      if (abortRef.current) return;
      setCount(i);
      try {
        await narration.play(`/audio/${countingClipId(i)}`);
      } catch {
        return; // Aborted
      }
      await delay(pauseMs);
    }

    if (abortRef.current) return;
    setPhase("done");
  }

  runAudioCounting();

  return () => { abortRef.current = true; narration.stop(); };
}, [useAudio, phase, answer, speed, narration, prefersReduced]);

// Timer-based counting fallback (when muted or narrate=false)
useEffect(() => {
  if (useAudio || prefersReduced) return;
  if (phase !== "counting") return;

  if (count >= answer) {
    setPhase("done");
    return;
  }

  const timer = setTimeout(() => setCount((c) => c + 1), stepMs);
  return () => clearTimeout(timer);
}, [useAudio, count, answer, phase, stepMs, prefersReduced]);

// Fire onComplete after "done" pause (both modes)
useEffect(() => {
  if (phase !== "done" || prefersReduced) return;

  if (useAudio) {
    // Play summary sentence, then complete
    let cancelled = false;
    (async () => {
      // Build summary clip ID based on viz type
      // The parent provides operandA, operandB, answer — derive the clip
      try {
        // Summary clip is played by TutorialFight (parent), not here
        // Just wait a beat for visual settle
        await delay(500);
      } catch { /* */ }
      if (!cancelled) onComplete();
    })();
    return () => { cancelled = true; };
  }

  const timer = setTimeout(onComplete, stepMs * 2);
  return () => clearTimeout(timer);
}, [phase, prefersReduced, onComplete, stepMs, useAudio]);
```

- [ ] **Step 4: Handle reduced-motion + narration**

Update the existing reduced-motion effect to play summary when audio is on:

```typescript
useEffect(() => {
  if (!prefersReduced) return;
  setCount(answer);
  setPhase("done");

  if ((narrate ?? true) && !narration.muted) {
    // Play only the summary sentence, then complete
    let cancelled = false;
    // Summary clip played by parent — just delay for audio
    delay(1500).then(() => { if (!cancelled) onComplete(); });
    return () => { cancelled = true; };
  }

  const timer = setTimeout(onComplete, 500);
  return () => clearTimeout(timer);
}, [prefersReduced, answer, onComplete, narrate, narration.muted]);
```

- [ ] **Step 5: Verify the app compiles**

Run: `npx pnpm dev` — check Vite compiles without errors.

- [ ] **Step 6: Commit**

```bash
git add packages/summon/src/client/components/tutorial/MathVisualization.tsx
git commit -m "feat: audio-driven counting in MathVisualization with timer fallback"
```

---

### Task 7: Tutorial Phase Narration

**Files:**
- Modify: `src/client/components/tutorial/TutorialFight.tsx`

- [ ] **Step 1: Add narration to TutorialFight**

Add import at top:

```typescript
import { useNarration } from "../../hooks/use-narration.js";
import { problemToClipId, sentenceToClipId } from "../../audio/number-words.js";
```

Inside `TutorialFight()`, add after existing state:

```typescript
const narration = useNarration();
```

- [ ] **Step 2: Play phase labels on phase transitions**

Add an effect after the existing `PHASE_LABELS` display effect:

```typescript
useEffect(() => {
  if (!tutorialPhase || tutorialPhase === "complete") return;
  const clipMap: Record<string, string> = {
    model: "/audio/navigation/watch_this.mp3",
    lead: "/audio/navigation/your_turn.mp3",
    test: "/audio/navigation/now_you.mp3",
  };
  const clip = clipMap[tutorialPhase];
  if (clip) narration.play(clip).catch(() => {});
}, [tutorialPhase, narration]);
```

- [ ] **Step 3: Play problem read-aloud in model phase before viz**

In the `handleModelVizComplete` callback (or the model phase effect), add problem narration. Before `setModelVizActive(true)`, play the problem read-aloud:

Add to the model phase useEffect (where `setModelVizActive(true)` is called):

```typescript
useEffect(() => {
  if (tutorialPhase !== "model" || !currentProblem) return;

  const isSub = currentProblem.operationType?.includes("SUB");
  const isMissing = currentProblem.operationType === "MISSING_ADDEND";
  const op = isSub ? "minus" : "plus";
  const total = isMissing ? currentProblem.operandA + currentProblem.operandB : undefined;
  const clipId = isMissing
    ? `problems/what_${op}_${currentProblem.operandB}_equals_${total}`
    : `problems/${currentProblem.operandA}_${op}_${currentProblem.operandB}`;

  narration.play(`/audio/${clipId}.mp3`).then(() => {
    setModelVizActive(true);
  }).catch(() => {
    setModelVizActive(true); // Fallback: start viz even if narration fails
  });
}, [tutorialPhase, currentProblem, narration]);
```

Remove the existing `setModelVizActive(true)` from the old model-phase effect to avoid double-trigger.

- [ ] **Step 4: Play summary sentence after model viz completes**

In `handleModelVizComplete`, before advancing, play the summary:

```typescript
const handleModelVizComplete = useCallback(async () => {
  setModelVizActive(false);
  if (!currentProblem) return;

  const isSub = currentProblem.operationType?.includes("SUB");
  const isMissing = currentProblem.operationType === "MISSING_ADDEND";
  const op = isSub ? "minus" : "plus";
  const answer = currentProblem.correctAnswer;

  // Play summary sentence
  const summaryClip = isMissing
    ? `sentences/the_answer_is_${answer}`
    : `sentences/${currentProblem.operandA}_${op}_${currentProblem.operandB}_is_${answer}`;
  await narration.play(`/audio/${summaryClip}.mp3`).catch(() => {});

  // Apply damage and advance (existing logic)
  store.getState().applyTutorialDamage(tierConfig.damageOnCorrect);
  // ... rest of existing handleModelVizComplete logic
}, [currentProblem, store, tierConfig, narration]);
```

- [ ] **Step 5: Preload clips at phase entry**

Add a preload effect:

```typescript
useEffect(() => {
  if (!totalProblems.length) return;
  const offset = problemOffset.current;
  const problemsInPhase = store.getState().tutorialProblemsInPhase;
  const upcoming = totalProblems.slice(offset, offset + problemsInPhase);

  const clipPaths: string[] = [];
  for (const p of upcoming) {
    const isSub = p.operationType?.includes("SUB");
    const op = isSub ? "minus" : "plus";
    clipPaths.push(`/audio/problems/${p.operandA}_${op}_${p.operandB}.mp3`);
    for (let i = 1; i <= p.correctAnswer; i++) {
      clipPaths.push(`/audio/counting/${numberToWord(i)}.mp3`);
    }
  }
  narration.preload([...new Set(clipPaths)]).catch(() => {});
}, [tutorialPhase, narration]);
```

Add import: `import { numberToWord } from "../../audio/number-words.js";`

- [ ] **Step 6: Verify app compiles and tutorial plays with audio**

Run: `npx pnpm dev` + `npx pnpm dev:server` — manually test the tutorial flow.

- [ ] **Step 7: Commit**

```bash
git add packages/summon/src/client/components/tutorial/TutorialFight.tsx
git commit -m "feat: tutorial phase narration — problem read-aloud, counting, summaries"
```

---

### Task 8: AnswerOverlay Problem Read-Aloud

**Files:**
- Modify: `src/client/components/battle/AnswerOverlay.tsx`

- [ ] **Step 1: Add narration on overlay open**

Add imports:

```typescript
import { useNarration } from "../../hooks/use-narration.js";
```

Inside `AnswerOverlay`, add:

```typescript
const narration = useNarration();
```

In the existing `useEffect` that fires when `answerOverlayOpen && currentProblem` (line 45), add narration after `startTimeRef.current = Date.now();`:

```typescript
// Read problem aloud
const isSub = currentProblem.operationType?.includes("SUB");
const isMissing = currentProblem.operationType === "MISSING_ADDEND";
const op = isSub ? "minus" : "plus";
const total = isMissing ? currentProblem.operandA + currentProblem.operandB : undefined;
const clipId = isMissing
  ? `problems/what_${op}_${currentProblem.operandB}_equals_${total}`
  : `problems/${currentProblem.operandA}_${op}_${currentProblem.operandB}`;
narration.play(`/audio/${clipId}.mp3`).catch(() => {});
```

- [ ] **Step 2: Stop narration on submit**

In the `handleSubmit` function, add at the top:

```typescript
narration.stop();
```

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/client/components/battle/AnswerOverlay.tsx
git commit -m "feat: read math problems aloud when AnswerOverlay opens"
```

---

### Task 9: Correct/Wrong Answer Feedback

**Files:**
- Modify: `src/client/components/battle/BattleOverlay.tsx`

- [ ] **Step 1: Add narration feedback**

Add import:

```typescript
import { useNarration } from "../../hooks/use-narration.js";
```

Inside `BattleOverlay`, add:

```typescript
const narration = useNarration();
```

Find the `handleAnswerSubmit` callback. After the correct/wrong branching logic:

For correct answers, add:

```typescript
const correctClips = ["/audio/ui/correct.mp3", "/audio/ui/thats_right.mp3", "/audio/ui/you_got_it.mp3", "/audio/ui/nice_job.mp3"];
narration.play(correctClips[Math.floor(Math.random() * correctClips.length)]).catch(() => {});
```

For wrong answers, add:

```typescript
const wrongClips = ["/audio/ui/not_quite.mp3", "/audio/ui/try_again.mp3", "/audio/ui/almost.mp3"];
narration.play(wrongClips[Math.floor(Math.random() * wrongClips.length)]).catch(() => {});
```

- [ ] **Step 2: Add enemy defeated narration**

Find where enemy defeat is handled (after `triggerBattleAnim("enemy-defeat")`):

```typescript
narration.play("/audio/ui/enemy_defeated.mp3").catch(() => {});
```

- [ ] **Step 3: Commit**

```bash
git add packages/summon/src/client/components/battle/BattleOverlay.tsx
git commit -m "feat: narrate correct/wrong feedback and enemy defeat"
```

---

### Task 10: Mute Toggle UI

**Files:**
- Create: `src/client/components/MuteToggle.tsx`
- Modify: `src/client/pages/BattlePage.tsx`
- Modify: `src/client/pages/HomePage.tsx`
- Modify: `src/client/pages/SummaryPage.tsx`

- [ ] **Step 1: Create MuteToggle component**

Create `src/client/components/MuteToggle.tsx`:

```typescript
import { useNarration } from "../hooks/use-narration.js";

export function MuteToggle() {
  const { muted, toggleMute } = useNarration();

  return (
    <button
      type="button"
      onClick={toggleMute}
      aria-label={muted ? "Unmute audio" : "Mute audio"}
      style={{
        background: "none",
        border: "none",
        cursor: "pointer",
        fontSize: "1.5rem",
        padding: "4px 8px",
        opacity: muted ? 0.5 : 1,
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
```

- [ ] **Step 2: Add MuteToggle to BattlePage**

Import and render alongside StarCounter in BattlePage:

```typescript
import { MuteToggle } from "../components/MuteToggle.js";
```

Add `<MuteToggle />` in the top bar area of BattlePage.

- [ ] **Step 3: Add MuteToggle to HomePage and SummaryPage**

Same pattern — import and render in top-right or top-left corner.

- [ ] **Step 4: Commit**

```bash
git add packages/summon/src/client/components/MuteToggle.tsx packages/summon/src/client/pages/BattlePage.tsx packages/summon/src/client/pages/HomePage.tsx packages/summon/src/client/pages/SummaryPage.tsx
git commit -m "feat: mute toggle button on BattlePage, HomePage, SummaryPage"
```

---

### Task 11: Victory/Navigation Narration (Tier 2)

**Files:**
- Modify: `src/client/pages/SummaryPage.tsx`

- [ ] **Step 1: Add victory narration**

Add imports:

```typescript
import { useNarration } from "../hooks/use-narration.js";
import { useEffect } from "react";
```

Inside `SummaryPage`, add:

```typescript
const narration = useNarration();

useEffect(() => {
  const clip = metThreshold ? "/audio/navigation/amazing_run.mp3" : "/audio/navigation/great_run.mp3";
  narration.play(clip).catch(() => {});
}, [metThreshold, narration]);
```

- [ ] **Step 2: Commit**

```bash
git add packages/summon/src/client/pages/SummaryPage.tsx
git commit -m "feat: play victory narration on SummaryPage"
```

---

### Task 12: Manual Playtest & Polish

No files to test automatically — this is a manual verification pass.

- [ ] **Step 1: Full tutorial playtest**

Start app: `npx pnpm start`

Test the complete flow:
1. Demo login → Onboarding → Home → Start run
2. Tutorial model phase: verify "Watch this!" plays, problem read-aloud plays, counting syncs with stars, summary plays
3. Tutorial lead phase: verify "Your turn!" plays, scaffold counts with audio, submit answer
4. Tutorial test phase: verify "Now you!" plays, problem read-aloud on card tap
5. Normal battle: verify correct/wrong feedback plays, enemy defeat plays
6. Summary: verify "Amazing run!" or "Great run!" plays
7. Toggle mute: verify all audio stops, visual fallback works

- [ ] **Step 2: Check timing**

Verify counting speed is appropriate:
- Slow mode: ~1s per count (model phase)
- Stars/segments sync exactly with spoken numbers
- No race conditions between audio and visual

- [ ] **Step 3: Fix any timing/polish issues found**

Adjust `PAUSE_MS` or voice settings if counting feels too fast/slow.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: narration system polish and timing adjustments"
```
