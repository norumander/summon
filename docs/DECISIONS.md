# DECISIONS.md

## ADR Index

| # | Title | Status | Date |
|---|---|---|---|
| ADR-001 | Primary tech stack selection | Accepted | 2026-03-20 |
| ADR-002 | Monorepo package structure | Accepted | 2026-03-20 |
| ADR-003 | Game engine as pure TypeScript (no framework dependency) | Accepted | 2026-03-20 |
| ADR-004 | Zod for shared validation schemas | Accepted | 2026-03-20 |
| ADR-005 | Server and client in same package | Accepted | 2026-03-20 |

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
