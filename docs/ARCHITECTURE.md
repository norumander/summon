# ARCHITECTURE.md

## Overview

Summon is an offline-first browser-based card combat game where solving addition/subtraction problems IS the game mechanic. The system has three layers: a client runtime (React + Pixi.js + Zustand + IndexedDB), a validation/persistence server (Fastify + Drizzle), and a relational database (PostgreSQL + Redis). The client is authoritative during gameplay; the server validates and persists on sync. The codebase is a pnpm monorepo with two packages: a generic game engine (`@pixi-engine/core`) and the game itself (`packages/summon`).

## System Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                             │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │  React Shell  │  │ Pixi Canvas  │  │   React DOM Overlay       │ │
│  │  (Auth, Home, │  │ (Enemies,    │  │   (Cards, Energy, Stars,  │ │
│  │   Onboarding, │  │  Hero, BG,   │  │    Answer Input, EndTurn) │ │
│  │   Summary)    │  │  VFX)        │  │                           │ │
│  └──────┬───────┘  └──────┬───────┘  └───────────┬───────────────┘ │
│         │                  │                      │                  │
│         │           ┌──────┴───────┐              │                  │
│         │           │ @pixi-engine │              │                  │
│         │           │  /core       │              │                  │
│         │           │ (AnimFSM)    │              │                  │
│         │           └──────────────┘              │                  │
│         │                                         │                  │
│  ┌──────┴─────────────────────────────────────────┴──────────────┐  │
│  │                     Game Engine (Pure TS)                      │  │
│  │  ┌─────────────┐ ┌──────────────┐ ┌────────────────────────┐  │  │
│  │  │  Problem     │ │  Combat      │ │  Error Correction      │  │  │
│  │  │  Generator   │ │  Logic       │ │  State Machine         │  │  │
│  │  └─────────────┘ └──────────────┘ └────────────────────────┘  │  │
│  │  ┌─────────────┐ ┌──────────────┐ ┌────────────────────────┐  │  │
│  │  │  Mastery     │ │  SRS         │ │  Draw Priority         │  │  │
│  │  │  Computation │ │  Scheduler   │ │  Algorithm             │  │  │
│  │  └─────────────┘ └──────────────┘ └────────────────────────┘  │  │
│  └───────────────────────────┬───────────────────────────────────┘  │
│                              │                                      │
│  ┌───────────────────────────┴───────────────────────────────────┐  │
│  │                    Zustand Store                               │  │
│  │  (Runtime game state — serializable, optimistic updates)      │  │
│  └───────────────────────────┬───────────────────────────────────┘  │
│                              │                                      │
│  ┌───────────────────────────┴───────────────────────────────────┐  │
│  │              IndexedDB + Sync Queue                           │  │
│  │  (Durable local storage, append-only event queue)             │  │
│  └───────────────────────────┬───────────────────────────────────┘  │
│                              │                                      │
└──────────────────────────────┼──────────────────────────────────────┘
                               │ Batch POST /api/v1/game/sync
                               │ GET /api/v1/game/state
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     Fastify API Server                               │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────────┐ │
│  │ Auth Plugin   │  │ REST Routes  │  │ Validation Engine          │ │
│  │ (Google OAuth │  │ /auth/*      │  │ (Replays event batches,    │ │
│  │  → HttpOnly   │  │ /users/*     │  │  validates mastery,        │ │
│  │  cookie)      │  │ /game/*      │  │  returns corrections)      │ │
│  └──────────────┘  │ /health      │  └────────────────────────────┘ │
│                     └──────────────┘                                 │
│  ┌──────────────┐  ┌──────────────┐                                 │
│  │ Rate Limiter  │  │ Session Mgmt │                                 │
│  │ (Redis-backed)│  │ (JWT+cookie) │                                 │
│  └──────────────┘  └──────────────┘                                 │
└───────────────────────────┬──────────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
   ┌──────────────────┐       ┌──────────────────┐
   │   PostgreSQL      │       │     Redis         │
   │   (Users, Progress│       │   (Session cache, │
   │    Sessions,      │       │    Rate limits)   │
   │    AnswerLog, SRS)│       │                   │
   └──────────────────┘       └──────────────────┘
```

## Components

### packages/pixi-engine (`@pixi-engine/core`)

**Responsibility:** Generic game rendering utilities — animation state machines, entity management (stub), tilemap loading (stub). Speaks only in generic terms (states, transitions, entities, sprites).

**Location:** `packages/pixi-engine/src/`

**Interfaces:**
- `AnimationFSM` — wraps Pixi `AnimatedSprite` with named states, frame sequences, transitions, automatic `complete` events, wildcard `*` transitions
- `ECS` — stub, throws "not yet implemented"
- `TilemapLoader` — stub, `loadTiledMap` throws "not yet implemented"

**Dependencies:** Pixi.js 8 (peerDependency only). No React. No game-domain imports.

**Constraints:** AR-1 — must never import from `packages/summon`. Must be testable with mocked Pixi renderer in Node.js.

### packages/summon (the game)

**Responsibility:** Everything game-specific. Contains the full client app, the Fastify server, shared types, and all game logic.

**Location:** `packages/summon/`

**Sub-modules:**

#### Client — React Shell
- **Location:** `packages/summon/src/client/`
- **Responsibility:** Auth UI (landing, onboarding), home screen, settings, session summary, routing
- **Dependencies:** React 18, react-router

#### Client — Battle Canvas
- **Location:** `packages/summon/src/client/battle/canvas/`
- **Responsibility:** Pixi.js rendering — enemy sprites, hero, backgrounds, VFX/particles
- **Dependencies:** Pixi.js 8, GSAP, `@pixi-engine/core`

#### Client — DOM Overlay
- **Location:** `packages/summon/src/client/battle/overlay/`
- **Responsibility:** Card hand, energy pips, star counter, end turn button, answer input overlay — DOM elements on top of Pixi canvas
- **Dependencies:** React 18

#### Client — Game Engine (Pure TS)
- **Location:** `packages/summon/src/engine/`
- **Responsibility:** All combat logic, mastery computation, error correction state machine, SRS scheduling, draw priority algorithm, problem generator. Deterministic: same inputs → same outputs.
- **Dependencies:** None (pure TypeScript, no React, no Pixi)

#### Client — State
- **Location:** `packages/summon/src/client/state/`
- **Responsibility:** Zustand store, IndexedDB persistence, sync queue
- **Dependencies:** Zustand, idb (IndexedDB wrapper)

#### Server
- **Location:** `packages/summon/src/server/`
- **Responsibility:** Fastify API, auth middleware (pluggable strategy), REST routes, validation engine, rate limiting
- **Dependencies:** Fastify, Drizzle ORM, @fastify/cookie, @fastify/rate-limit, google-auth-library, ioredis

#### Shared
- **Location:** `packages/summon/src/shared/`
- **Responsibility:** TypeScript types, enums, constants, tier configuration, game event schemas shared between client and server
- **Dependencies:** None (types only + zod for validation schemas)

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Language | TypeScript (strict) | Shared across client/server, type safety |
| Frontend Framework | React 18 | DOM shell + overlay layer, ecosystem maturity |
| Game Rendering | Pixi.js 8 | WebGL/WebGPU canvas, sprite animation, performant |
| Animation | GSAP | Smooth tweening companion to Pixi |
| State Management | Zustand | Serializable, lightweight, sync-friendly |
| Backend | Fastify | Fast, schema validation, plugin architecture |
| Database | PostgreSQL | Relational integrity, JSONB for tier maps |
| ORM | Drizzle ORM | Type-safe, lightweight, PostgreSQL-native |
| Cache | Redis | Session cache, rate limiting (not a data store) |
| Auth | Google Identity Services SDK | Client-side OAuth, server-side token verification |
| Package Manager | pnpm | Monorepo workspaces via `workspace:*` protocol |
| Test Framework | Vitest | Fast, TypeScript-native, monorepo-friendly |
| E2E Testing | Playwright | Browser-based full-flow testing |
| Linting | Biome | Replaces ESLint + Prettier, fast |
| Build | Vite | Code splitting, lazy loading, fast HMR |
| Local Persistence | IndexedDB (via idb) | Offline-capable durable storage |
| Validation | Zod | Shared schemas between client and server |

## Data Models

See PRD.md §Data Model for full entity details. Summary:

- **User** → 1:1 **StudentProgress**, 1:N **IdentityProvider**, 1:N **Session**, 1:N **SRSEntry**
- **Session** → 1:N **AnswerLog**
- **AnswerLog** entries are append-only (never deleted)
- **StudentProgress.tier_mastery** is JSONB (accuracy window, mastery flags per tier)

## Boundaries & Constraints

### AR-1: Engine/Game Separation
`packages/pixi-engine` must never import from `packages/summon`. Pixi.js is a peerDependency in the engine. No game-domain language in engine code. Enforced by Biome lint rule that fails CI.

### DS-1: Auth Token Security
Auth tokens stored in HttpOnly cookies only. No `localStorage` for auth tokens. Server sets the cookie; client never reads it directly.

### DS-2: Server-Derived student_id
`student_id` is always extracted from the authenticated session server-side. Never accepted as a client parameter. Every endpoint validates ownership.

### DS-3: Server as Source of Truth
Server persists state after every card play (via async sync). Client IndexedDB is for UI rendering continuity only. Mastery decisions are server-validated.

### PF-1: TTI < 3 seconds
Vite code splitting, lazy loading of Pixi assets, battle screen functional before decorative assets load.

### PF-2: 100ms Answer Response
Local state update + animation fires immediately. Server sync is async, never blocks the game loop.

### QA-1: Animation Constraints
All animations < 800ms. No animation obscures card hand or star counter. No animation during answer input overlay.

### DI-1 through DI-7: Direct Instruction Compliance
Problem generator enforces tier gating (DI-5), error correction state machine enforces 3-step protocol (DI-3), no hint/skip/multiple-choice (DI-2), compound mastery gate (DI-4), no visible timer (DI-6), no HP/lose state (DI-7), math IS the game action (DI-1).

### SC-1: V1 Scope Lock
Addition/subtraction within 20 (Tiers 1–6). Google Sign-In only. Single-player. Browser-only. No features outside this boundary without explicit user approval.
