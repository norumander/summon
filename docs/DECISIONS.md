# DECISIONS.md

## ADR Index

| # | Title | Status | Date |
|---|---|---|---|
| ADR-001 | Primary tech stack selection | Accepted | 2026-03-20 |
| ADR-002 | Monorepo package structure | Accepted | 2026-03-20 |
| ADR-003 | Game engine as pure TypeScript (no framework dependency) | Accepted | 2026-03-20 |
| ADR-004 | Zod for shared validation schemas | Accepted | 2026-03-20 |
| ADR-005 | Server and client in same package | Accepted | 2026-03-20 |
| ADR-006 | Replace energy/turn system with single-card flow | Accepted | 2026-03-21 |
| ADR-007 | Comparison challenge replaces shape matching as enemy intent | Accepted | 2026-03-21 |
| ADR-008 | Adaptive hint system (easy/medium/hard) for comparison challenges | Accepted | 2026-03-21 |

---

## ADR-001: Primary tech stack selection

- **Status:** Accepted
- **Date:** 2026-03-20
- **Context:** The PRD specifies the tech stack explicitly (§Tech Stack). The choices align with SuperBuilders preferences (Biome, Drizzle) and project requirements (offline-first, canvas rendering, monorepo).
- **Decision:** Adopt the PRD-specified stack as-is: TypeScript, React 18, Pixi.js 8, GSAP, Zustand, Fastify, PostgreSQL, Drizzle ORM, Redis, Google Identity Services, pnpm workspaces, Vitest, Playwright, Biome, Vite. Add Zod for shared type validation (ADR-004).
- **Golden Requirements Impact:** All golden requirements are addressable with this stack. Biome handles lint rule enforcement for AR-1. Vite handles code splitting for PF-1.
- **Consequences:**
  - Positive: Proven, well-documented technologies. SuperBuilders alignment.
  - Positive: Pixi.js 8 supports both WebGL and WebGPU renderers.
  - Negative: Two rendering systems (React DOM + Pixi canvas) increases complexity of the battle screen.
  - Neutral: GSAP is a dependency for tweening — could use Pixi's built-in ticker for simple animations, but GSAP provides easing functions and timeline control that simplify complex sequences.

---

## ADR-002: Monorepo package structure

- **Status:** Accepted
- **Date:** 2026-03-20
- **Context:** AR-1 mandates engine/game separation. The PRD specifies `packages/pixi-engine` and `packages/summon` with `workspace:*` protocol.
- **Decision:** Two packages: `@pixi-engine/core` (generic engine) and `summon` (game). Pixi.js is a peerDependency of the engine. Engine speaks only in generic terms — no domain language.
- **Golden Requirements Impact:** AR-1 directly enforced. Biome lint rule will fail CI on cross-package imports.
- **Consequences:**
  - Positive: Clean extraction path for engine reuse in future games.
  - Positive: Forces discipline in API design — engine must be generic.
  - Negative: Slightly more complex build configuration.
  - Neutral: Build order matters — engine must build before game.

---

## ADR-003: Game engine as pure TypeScript (no framework dependency)

- **Status:** Accepted
- **Date:** 2026-03-20
- **Context:** The game engine (problem generator, combat logic, mastery computation, error correction state machine, SRS scheduler, draw priority algorithm) must be deterministic and testable. The server needs the same mastery computation logic for validation.
- **Decision:** All game logic lives in `packages/summon/src/engine/` as pure TypeScript modules with zero framework dependencies (no React, no Pixi, no Zustand). The same code runs on both client and server. The engine is stateless — it takes state as input and returns new state or decisions as output.
- **Golden Requirements Impact:** DS-3 (server validation requires shared logic), DI-3 (error correction state machine testability), DI-4 (mastery gate computation shared), DI-5 (preskill gating).
- **Consequences:**
  - Positive: 100% testable with Vitest, no mocking of frameworks.
  - Positive: Server and client use identical logic — no drift.
  - Positive: Deterministic replay is straightforward.
  - Neutral: Requires clear interface between engine and UI layers.

---

## ADR-004: Zod for shared validation schemas

- **Status:** Accepted
- **Date:** 2026-03-20
- **Context:** The PRD defines a GameEvent schema and API contracts. Both client (for sync queue) and server (for request validation) need to validate the same shapes. Fastify supports JSON Schema natively, but maintaining two schema formats is error-prone.
- **Decision:** Use Zod to define shared schemas in `packages/summon/src/shared/`. Use `zod-to-json-schema` for Fastify route validation where needed. Zod is already a common dependency in the TypeScript ecosystem and adds minimal bundle size.
- **Golden Requirements Impact:** None directly. Improves data integrity which supports DS-2 and DS-3.
- **Consequences:**
  - Positive: Single source of truth for all data shapes.
  - Positive: Runtime validation on both client and server.
  - Negative: One additional dependency.

---

## ADR-005: Server and client in same package

- **Status:** Accepted
- **Date:** 2026-03-20
- **Context:** The game engine logic (mastery computation, error correction, SRS scheduling) must be shared between client and server. A third `shared` package is possible but adds monorepo complexity for a solo builder.
- **Decision:** Keep both client and server in `packages/summon` with separate entry points. Shared types and engine logic live in `src/shared/` and `src/engine/` respectively. Vite builds the client; a separate `tsconfig.server.json` compiles the server. The server never imports from `src/client/` and vice versa (enforced by import path conventions and tested).
- **Golden Requirements Impact:** None affected. Engine sharing supports DS-3 (server validation).
- **Consequences:**
  - Positive: Simpler monorepo (2 packages, not 3).
  - Positive: Easy imports for shared code.
  - Negative: Must be disciplined about client/server import boundaries within the package.
  - Neutral: Server bundling uses a separate tsconfig, not Vite.

---

## ADR-006: Replace energy/turn system with single-card flow

- **Status:** Accepted
- **Date:** 2026-03-21
- **Context:** The PRD specifies a Slay-the-Spire-style energy system (3 energy/turn, 1 cost/card) with an End Turn button. In playtesting, the energy + end turn mechanic adds friction without pedagogical value. The target demographic (grades 1–3) benefits from maximizing time-on-task — every non-math interaction is wasted time. Energy management creates strategic tension in StS because of cost variance across cards, but V1 cards all cost 1 energy, making it a pointless gate.
- **Decision:** Remove the energy system and End Turn button entirely. The student plays one card at a time: tap card → solve problem → see result → next card auto-drawn. The hand refills by one card after each play. This keeps the card metaphor but removes the turn structure. The hand of 5 cards is retained so students can see upcoming problems.
- **Golden Requirements Impact:** DI-1 (math IS the game action) — improved, fewer non-math interactions. DI-3 (error correction) — unchanged, EC cards still appear in hand via draw priority. No other golden requirements affected.
- **Consequences:**
  - Positive: Faster game loop — more problems per minute.
  - Positive: Simpler UX for ages 6–9.
  - Positive: Removes ~50 lines of energy/turn code.
  - Negative: Diverges from PRD spec — documented and user-approved.
  - Neutral: Combat balance recalibrated around single-card plays.

---

## ADR-007: Comparison challenge replaces shape matching as enemy intent

- **Status:** Accepted
- **Date:** 2026-03-21
- **Context:** The PRD's shape matching system (triangle, circle, etc.) provides a visual pattern-matching layer at Tier 3+. However, a comparison mechanic ("Bigger than 7", "Smaller than 5", "Equal to 6") is more pedagogically aligned because it exercises number sense — a core DI skill for grades 1–3. It also works naturally with the math problems since every answer is a number.
- **Decision:** Replace the shape matching system with a comparison challenge. Each card play, the enemy displays a comparison condition: a target number + comparator (bigger than / smaller than / equal to). After the student solves their math problem correctly, if their answer satisfies the comparison → full damage + bonus. If not → normal damage, no penalty. The comparison uses kid-friendly language for grades 1–2 ("Bigger than 5") and can use symbols for grade 3 ("> 5"). A new comparison is generated for each card play.
- **Golden Requirements Impact:** QA-1 (animations) — unchanged. DI-2 (no hints/skip) — the comparison is a bonus layer, not a gate. The student must still solve the math problem independently. SC-1 (V1 scope) — this replaces an existing mechanic, not a new feature.
- **Consequences:**
  - Positive: Exercises number sense (DI-aligned pedagogy).
  - Positive: Natural fit — every answer is a number, comparison is immediate.
  - Positive: Simpler to understand than abstract shape matching for young students.
  - Negative: Loses the visual familiarity building of shapes in Tiers 1–2 (dormant phase).
  - Neutral: Shape types in tier config and enums become unused (can be cleaned up later).

---

## ADR-008: Adaptive hint system for comparison challenges

- **Status:** Accepted
- **Date:** 2026-03-21
- **Context:** The comparison challenge adds a secondary decision ("which card satisfies the condition?"). To prevent this from overwhelming younger or struggling students, an adaptive hint system highlights cards that meet the comparison — with the delay before hints appear based on implicit difficulty assessment.
- **Decision:** Three invisible difficulty tiers based on the student's comparison matching success rate: Easy (hints after 3s), Medium (hints after 10s), Hard (no hints). The system tracks comparison match rate over the last 10 card plays. Below 40% match rate → easy mode. 40–70% → medium. Above 70% → hard. Hints visually highlight (subtle glow) cards whose answers satisfy the comparison. No indication to the student that difficulty is being adjusted. Thresholds and timings are configurable constants.
- **Golden Requirements Impact:** DI-2 (no hints for math) — the hint is for the comparison bonus, NOT for the math problem. The math answer input remains hint-free. DI-6 (no visible timer) — the hint delay timer is not shown to the student.
- **Consequences:**
  - Positive: Scaffolding without stigma — struggling students get help automatically.
  - Positive: High-performing students get a clean challenge with no visual clutter.
  - Positive: All thresholds are configurable constants for tuning.
  - Neutral: Adds ~100 lines of adaptive logic + UI highlight code.
