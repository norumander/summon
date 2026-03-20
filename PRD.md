# PRD.md — Summon

> **Development Methodology**: This project is built using agentic development (Claude Code).
> All requirements must be unambiguous and testable by automated tests.
> The agent follows strict TDD, makes atomic commits, and uses the CLAUDE.md bootstrap protocol.
> If a requirement can't be verified with a test, the agent can't know when to stop.

## Project Name

Summon

## One-Liner

A browser-based card combat game where solving addition and subtraction problems IS the game mechanic — built on Direct Instruction pedagogy for grades 1–3.

## Problem Statement

Students in grades 1–3 (ages 6–9) need to build fluency in addition and subtraction facts (sums and differences within 20). Traditional drill-based practice fails to motivate sustained engagement, while most "educational games" treat math as an interruption to gameplay rather than the gameplay itself. The result is either bored students who disengage from practice, or engaged students who aren't actually learning.

Summon solves this by making the math problem the game action — a card cannot be played without correctly solving its attached problem. The game loop IS the learning loop. The instructional design follows Direct Instruction (DI) methodology, which specifies exact sequencing, error correction protocols, and mastery criteria backed by decades of research. The game layer (Slay-the-Spire-style card combat) provides the engagement; DI provides the learning outcomes.

This is the first module of a future game marketplace built for the Alpha School / Timeback ecosystem, where students complete their full academic day in 2 hours using AI-powered adaptive learning. Summon must demonstrate that game-based DI delivery can match or exceed traditional worksheet-based instruction on standardized test performance.

**Target users:** Students in grades 1–3 (ages 6–9) in Alpha School, GT School, and affiliated private schools. Secondary audience: parents supervising home practice.

**Evaluation context:** This project is being built as an evaluation piece for SuperBuilders (Austin, TX edtech foundry). The code, DI adherence, and game development workflow are being assessed by reviewer Nils.

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Language | TypeScript | Shared across client and server. Strict mode. |
| Frontend Framework | React 18 | Application shell, DOM overlay layer (cards, input, UI chrome). |
| Game Rendering | Pixi.js 8 | Battle canvas: enemy sprites, hero, backgrounds, VFX. |
| Animation (tweening) | GSAP | Companion to Pixi for smooth sprite movement, card transitions, damage floats. |
| State Management | Zustand | Serializable, sync-friendly. Optimistic updates with server reconciliation. |
| Backend Framework | Fastify | REST API. Schema validation, pluggable auth middleware via decorators/plugins. |
| Database | PostgreSQL | Relational integrity for answer log, SRS, mastery state. JSONB for tier maps. |
| ORM | Drizzle ORM | Type-safe, lightweight, strong PostgreSQL support. Aligns with SuperBuilders stack. |
| Cache | Redis | Session cache, rate limiting state. Not a data store. |
| Auth | Google Identity Services SDK | Client-side OAuth flow. Server-side ID token verification. |
| Package Manager | pnpm | Monorepo workspaces via `workspace:*` protocol. |
| Test Framework | Vitest | Fast, TypeScript-native, monorepo-friendly. |
| E2E Testing | Playwright | Browser-based tests for full card-play flow, auth, and offline scenarios. |
| Linting | Biome | Replaces ESLint + Prettier. Aligns with SuperBuilders stack. |
| Build Tool | Vite | Dev server + production bundling. Code splitting for TTI target. |
| Hosting | Vercel or Railway | Architecture must be containerizable (Docker) for future marketplace migration. |
| Local Persistence | IndexedDB | Offline-capable durable storage. Sync queue for batched server persistence. |

## Requirements

### Core (MVP — must ship)

**Authentication & Identity**

1. **Google Sign-In auth flow.** User authenticates via Google OAuth 2.0 (Google Identity Services SDK). Backend verifies the Google ID token, extracts subject ID, email, and display name, and creates a server session. The session token is stored in a secure HttpOnly cookie — `localStorage` must never be used for auth tokens. First-time users are directed to an onboarding screen (display name, avatar selection from a fixed set, grade level 1–3). Returning users with a valid session go directly to the home screen. No game content is visible to unauthenticated users.

2. **User identity data model.** The `users` table stores: `user_id` (UUID, internal PK, never exposed to client as stable identifier), `google_subject_id` (indexed, login lookup only), `display_name`, `email`, `avatar_index` (integer, default 0), `grade_level` (integer, 1–3), `created_at`, `last_active_at`, `marketplace_linked` (boolean, false in V1). An `identity_providers` table stores: `id` (UUID), `user_id` (FK), `provider_name` (enum: GOOGLE), `provider_subject_id`, `email`, `linked_at`, `is_primary` (boolean). Unique constraints on `(provider_name, provider_subject_id)` and `(user_id, provider_name)`. Auth middleware is implemented as a pluggable strategy pattern — not hardcoded to Google OAuth — to support future marketplace SSO migration. `google_subject_id` on the `users` table is a denormalized lookup index; it must never be used as a foreign key outside the `users` table.

3. **Session management.** Sessions expire after 7 days of inactivity. Sessions persist until expiry or explicit sign-out (no "remember me" toggle). Sign-out clears the session cookie and returns the user to the landing page. If a Google token refresh fails, the user is redirected to re-authenticate without losing progress data. `student_id` is always derived server-side from the authenticated session — never accepted as a client parameter. Every API endpoint validates that the authenticated user owns the requested resource. Maximum 5 concurrent active sessions per `user_id`. JWT tokens: 1-hour expiry with silent refresh, 7-day refresh token expiry.

**DI Pedagogy Engine**

4. **Problem generator with tier-gated sequencing.** A client-side TypeScript module takes a snapshot of learning state as input and outputs a card. It is stateless — all persistence is the state layer's responsibility. V1 covers 6 tiers: (1) addition sums ≤10, (2) addition sums 11–18, (3) missing addend within 20, (4) subtraction differences ≤10, (5) subtraction differences >10, (6) mixed addition/subtraction discrimination set. Tiers unlock sequentially. **Preskill gating is absolute:** no problem of type T appears until ALL preskill tiers for T are mastered — the generator must never produce a problem the student has not been pedagogically introduced to. Within a tier, problems with smaller operands appear before larger ones. Addition and subtraction are not mixed until Tier 6. All operation types are defined as configuration objects (operation type, tier, min/max operands, answer position, preskill tiers, damage values) — no hardcoded operation logic. No problem repeats within the same turn (hand of 5 cards). No problem repeats in consecutive turns unless forced by error correction. Within a session, each unique problem appears at most 4 times unless forced by error correction.

5. **Error correction protocol (model → test → delayed test).** This three-step sequence is non-negotiable and cannot be shortened, skipped, or reordered. (1) **Model:** wrong answer submitted → card fizzles → correct answer displayed on card for 2 seconds → card returns to hand with amber border. (2) **Test:** the same problem reappears within the next 3 card-draw events. A card-draw event occurs when a card is added to the hand to fill an open slot (at turn start or after a card is played). (3) **Delayed test:** the same problem reappears at least once more in the same session, minimum 5 card-draw events after the test step passed. Error correction state (ec_step: NONE / MODEL_SHOWN / TEST_PASSED / DELAYED_TEST_PASSED) is tracked per problem instance in session state. Error correction cards always deal full damage regardless of shape matching — DI takes precedence over combat strategy.

6. **Practice distribution (massed + distributed).** When a new tier is unlocked, a concentrated massed practice block of minimum 8 problems triggers before mixing with other types. The draw priority algorithm guarantees a massed practice draw floor: at least 2 of every 5 draws are massed practice cards when the block is active, regardless of competing queue pressure. Error correction items are deferred by at most 1 draw event. The massed practice block may span multiple encounters but must complete within the session it was initiated; if a session ends before completion, remaining problems carry over at highest priority. Once a skill reaches mastery, it enters a spaced repetition (SRS) queue with parameterizable review intervals per student. SRS fields: `interval_days` (float, starts at 1), `ease_factor` (float, starts at 2.5), `next_due_at`, `consecutive_correct`. Maintenance rate is approximately 1 in 8 problems indefinitely. SRS catch-up on session start: max 8 overdue items promoted; remaining overdue items deferred to tomorrow. Items overdue >14 days reset to `interval_days=1`, `ease_factor=2.5`.

7. **Compound mastery gate.** Tier advancement requires TWO independent conditions, both of which must be met: (1) **Rolling accuracy gate** (primary, cross-session): 85% or higher on a rolling window of the 20 most recent problems of the current tier. This is the pedagogically authoritative gate and the source of truth. (2) **Run star threshold** (secondary, single-run): student must reach the configured star count threshold in a single completed run. A student who meets stars but not accuracy does NOT unlock. A student who meets accuracy but not stars unlocks on their next successful run. Tier unlock is computed client-side provisionally and shown with a celebration animation at run end (boss defeat). Server confirms on next sync. **Regression detection:** if accuracy on a previously mastered tier drops below 70% over 10 consecutive problems of that type, a subtle UI indicator appears. Response time is recorded silently for future fluency-based gating but does not block tier advancement in V1.

8. **Error classification and answer logging.** Every answer (correct and incorrect) is logged with full context: `problem_id`, `problem_text`, `operation_type`, `tier`, `operand_a`, `operand_b`, `answer_position`, `correct_answer`, `submitted_answer` (nullable if timeout), `is_correct`, `was_first_attempt`, `was_timeout`, `had_input_activity` (boolean — keypress events detected before timeout), `response_time_ms`, `error_type_inferred` (enum: FACT / COMPONENT / STRATEGY / WONT_DO / STRUGGLE_TIMEOUT — null for correct answers), `room_type` (ENCOUNTER / MYSTERY), `ec_step`, `session_id`. Error classification heuristics: fact error = wrong answer within ±2 of correct; component error = systematic wrong answer pattern across a subset; strategy error = wrong answer not close and not systematic; won't-do = timeout with no input activity; struggle-timeout = timeout with keypress activity detected. Answer log entries are never deleted, even on progress reset. Resets create a new progress record while preserving historical data.

**Core Game Loop**

9. **Run map and encounter structure.** Each run is a 6-node linear map: 4 standard fight encounters, 2 `?` rooms, and 1 boss. The map has 2 branch points that reconverge before the boss. Left branch is always a standard fight; right branch is always a `?` room. The full map is visible at run start. **Every run completes — there is no lose state, no run-ending failure, no hero HP bar.** The session summary never displays the words "failed," "lost," "defeated," or "game over." Below-threshold runs are framed as progress. `?` rooms in V1 present a fight encounter with enemy HP at 1.4× the standard HP for the same tier (rounded to nearest integer). Correct first-attempt answers in `?` rooms award 2 stars instead of 1. Boss encounters award 2 stars per correct first attempt. Boss HP targets 5–8 turns. Standard fight HP targets 3–5 turns. Run map (node types, enemy HP values, shape patterns) is generated client-side from tier config and a seeded RNG. The seed is included in the `session_start` event for server validation.

10. **Card combat mechanics.** Each turn the hero receives 3 energy. All V1 cards cost 1 energy. Any combination of cards whose total cost does not exceed available energy may be played per turn. Unspent energy is discarded at end of turn. Hand limit is 5 cards. Unplayed cards persist across turns. At turn start, the player draws cards to fill empty hand slots per the draw priority algorithm: (0) shape satisfaction — dormant Tiers 1–2, (1) error correction queue, (2) high-mistake problems (>2 errors in last 50, recency-weighted), (3) distributed practice dues, (4) massed practice with draw floor, (5) current tier standard. Card play is a two-step tap: tap card to select (lifts, "Play" affordance appears), tap "Play" to open answer overlay. The answer overlay dims background to 40%, reveals the full problem in ≥48px type, auto-focuses a numeric text input field. On mobile, numeric keypad triggers. Submit via Enter/Return or submit button. **No multiple choice. No hint button. No skip button.** Once the overlay is open, the answer must be submitted — cancellation is not available. Timeout per tier: 45s (Tiers 1, 2, 4, 5, 6), 60s (Tier 3). **No visible timer** — response time is recorded silently. Timeout durations are stored in tier configuration and adjustable without code changes.

11. **Star performance system.** Stars are the sole player-side consequence model. Star awards: standard fight correct first attempt = 1 star; `?` room correct first attempt = 2 stars; boss correct first attempt = 2 stars; correct after error correction in standard fight = 0 stars; correct after error correction in `?` room = 1 star. `stars_possible` for a run is calculated from the sum of max star values per problem actually presented (varies per run). The star counter is always visible during gameplay (upper-left) showing current stars and tier threshold (e.g., "★ 23 / 35"). The run star threshold is stored as a star count per tier in configuration, calibrated to approximately 80% first-attempt accuracy. `perfect_dodge` boolean is set to true if every problem in the run was answered correctly on first attempt.

12. **Shape matching system (progressive introduction).** Shapes are the visual identity of card types. Shape-to-operation mapping: `ADD_BASIC`/`ADD_ADVANCED` → `TRIANGLE_RIGHT`, `MISSING_ADDEND` → `SPLIT_CIRCLE`, `SUB_BASIC`/`SUB_ADVANCED` → `TRIANGLE_LEFT`, `MIXED` → `DOUBLE_TRIANGLE` (V2 only). Mapping is a configuration lookup, not inline logic. **Tiers 1–2 (dormant):** shape icons appear on card faces (building visual familiarity). Enemy does not display a shape pattern. All cards deal full damage. All correct answers trigger the full dodge animation. No enemy attack animation. **Tier 3+ (active):** enemy displays a 3-shape pattern each turn. Matched cards deal full `damage_on_correct`; unmatched deal half (rounded down, minimum 1). Matched cards trigger full dodge animation; unmatched trigger step-aside. As matched cards are played, corresponding enemy shape badges dim. A one-time tutorial overlay introduces shape matching at the start of the first Tier 3 encounter. Shape satisfaction in the draw algorithm attempts to produce cards matching enemy requirements, but yields to DI priorities (error correction, massed practice) when they conflict.

**State & Data**

13. **Offline-first persistence with batched server sync.** The client is the game runtime; the server is the validator and persistent store. The game plays identically whether online or offline. Every answer event writes to IndexedDB before the next card can be played — zero-loss guarantee. A sync queue (append-only, durable across browser restarts) accumulates game events and drains automatically when online. Online: events sync in near-real-time batches. Offline: events accumulate and batch-sync on reconnect. The server replays event batches against its own copy of the answer log using the same deterministic logic to validate mastery computations. Discrepancies are returned as corrections; the client reconciles. On login (online), the server's state payload replaces local IndexedDB contents — server state wins at the reconciliation point. Unsynced events in the local queue drain before state hydration on login. A subtle sync status indicator shows online/synced, online/syncing, or offline/pending. Mastery decisions are computed client-side provisionally; server confirms or corrects on sync. No tier unlock is considered permanent until server-validated. Visual response to answer submission occurs within 100ms — server sync is asynchronous and never blocks the game loop.

14. **Complete data model.** Five entities: **User** (see req 2), **IdentityProvider** (see req 2), **StudentProgress** (`student_id` FK, `tier_mastery` JSONB map of tier → { accuracy_window, is_mastered, mastered_at, regression_flag }, `current_active_tier`, `total_problems_attempted`, `total_sessions`, `updated_at`), **Session** (`session_id` UUID, `student_id` FK, `started_at`, `ended_at`, `problems_attempted`, `problems_correct_first_attempt`, `problems_correct_after_correction`, `accuracy_by_tier` JSONB, `accuracy_by_room_type` JSONB, `stars_earned`, `stars_possible`, `tier_unlock_threshold`, `tier_unlocked_this_session`, `encounters_completed`, `mystery_rooms_attempted`, `mystery_rooms_bonus_stars`, `perfect_dodge`, `co_player_id` nullable UUID — V2 placeholder, `run_seed`), **AnswerLog** (`answer_id` UUID, `student_id` FK, `session_id` FK, `problem_id`, `problem_text`, `operation_type`, `tier`, `operand_a`, `operand_b`, `answer_position`, `correct_answer`, `submitted_answer` nullable, `is_correct`, `was_first_attempt`, `was_timeout`, `had_input_activity`, `response_time_ms`, `error_type_inferred` nullable, `room_type`, `minigame_type` nullable — V2, `ec_step`, `ec_step_updated_at`, `created_at`), **SRSEntry** (`srs_id` UUID, `student_id` FK, `operation_type`, `tier`, `interval_days`, `ease_factor`, `next_due_at`, `last_reviewed_at`, `consecutive_correct`). All state queries scoped to `student_id`. All timestamps in UTC.

**UI/UX**

15. **Battle screen with answer input overlay.** The battle screen layout: enemy zone (upper half — enemy sprite centered, HP bar below, shape badge row above enemy at Tier 3+), star counter (upper-left — stars earned / threshold), hand zone (bottom — up to 5 cards displayed horizontally, large enough to tap on a 9-inch tablet), energy pips (lower-left — 3 filled/empty icons), end turn button (lower-right — disabled during answer overlay). Card face shows: shape icon (top-left), operation type color, energy cost pip (top-right), operands centered large. Answer position is hidden until overlay opens. Card selection states: default (baseline), hovered (lifts 8px), selected (lifts 16px, "Play" button), error correction (amber border, renders above other cards in z-order). At Tier 3+: selected matched card has warm amber glow, unmatched has cooler blue-grey outline. The answer input overlay: card animates to center (150ms), background dims to 40% (150ms), problem displayed ≥48px, single text input auto-focused, numeric keypad on mobile. No decorative elements near problem text during overlay.

16. **Game animations and visual feedback.** All animations complete under 800ms. No animation obscures the card hand or star counter during gameplay. No animation triggers during the answer input overlay phase. **Correct answer (matched or Tiers 1–2):** hero dodge animation, 350–400ms, cartoon register. Damage number floats to enemy, HP bar decrements. **Correct answer (unmatched, Tier 3+):** hero step-aside, 250–300ms, less dramatic. Half damage applied. **Wrong answer:** hero ouch animation, ≤400ms. Brief stumble, small star/sweat cluster above head (no blood, pain, distress), "Ouch!" text bubble 300ms, hero snaps back to ready pose immediately. Tone is cartoon and light — "that didn't work" not "you failed." **Enemy attack (end of turn, Tier 3+):** scales with unmatched shapes — 0 unmatched = no attack, 1 = glancing, 2–3 = fuller swing. Visual only, no student resource changes. Under 600ms. Dormant Tiers 1–2. **Enemy defeat:** dissolve/poof animation. **Tier unlock:** celebration animation at run-end summary. All animations respect `prefers-reduced-motion` with instant-transition alternatives. Sound effects: card play whoosh, correct chime, wrong "bonk," shape match click, enemy defeat poof, tier unlock fanfare, boss entrance rumble. All sound mutable. Sound is never the sole indicator of any game state.

**Architecture**

17. **Monorepo with extractable Pixi engine.** Repository structure: `packages/pixi-engine` (the library, `@pixi-engine/core`) and `packages/summon` (the game, depends on `"@pixi-engine/core": "workspace:*"`). **Nothing in `packages/pixi-engine` may import from `packages/summon` — ever.** Enforced by a lint rule that fails CI. The engine must not re-export Pixi — Pixi.js is in `peerDependencies` in the engine's `package.json`, not `dependencies`. The engine speaks only in generic terms (states, transitions, entities, sprites) — no domain language (problems, students, tiers, mastery, DI). The engine must be testable in a Node.js environment with a mocked Pixi renderer, with no React dependency. V1 engine modules: **AnimationFSM** (build first — wraps Pixi `AnimatedSprite` with named states, frame sequences, transitions, automatic `complete` events, wildcard `*` transitions), **ECS** (stub — build when card entity management gets painful), **Tilemap loader** (stub — `loadTiledMap` throws "not yet implemented"). Build order: monorepo scaffold first → game code in summon → extract FSM when booleans pile up → extract ECS when patterns emerge.

18. **Performance targets.** TTI under 3 seconds on a mid-tier Chromebook (code splitting, lazy loading of non-critical assets). Answer submission visual response within 100ms — server sync is async and never blocks the game loop. 60fps canvas rendering on target device class. Initial bundle under 1MB gzipped. Full state hydration payload under 50KB. Battle screen functional before all decorative assets load (skeleton loading acceptable). CSS transforms for React UI animations; Pixi ticker for canvas animations.

### Stretch (nice to have)

1. Session summary charts (Recharts or similar) showing per-encounter accuracy breakdown, improvement trends across sessions, and most-improved problem types.
2. Sound — ambient dungeon soundtrack loop (60–90 seconds, Web Audio API synthesis or royalty-free asset).
3. Strategy hint system — each card type displays a brief strategy hint on first encounter with a new problem type (e.g., "count on from the larger number"). Hints are hideable and auto-dismiss after 3 correct answers of that type.
4. Configurable hand size — start with 3 cards for Tiers 1–2, expand to 5 at Tier 3+ (reduces cognitive load for youngest students).
5. Star counter display option — progress bar alternative in addition to numeric display for grade 1 readability.
6. Session timer or problem-count goal — optional teacher-configurable target to structure 10–15 minute classroom sessions.

### Out of Scope

**Permanently out of scope:**
- HP-based survival mechanic / hero health bar / lose state / run-ending failure (the star system is the consequence model by design — DI-7)

**Out of scope for V1:**
- Mini-game content in `?` rooms (V2 — elevated-HP placeholder encounters only; `MiniGameRegistry` stub is V1)
- Roguelike multi-floor progression (V2 — V1 is single-floor, one run per session)
- Card unlock / deck-building system (V2 — V1 deck is fully managed by the problem generator)
- Co-operative multiplayer (V2 stretch — V1 is single-player only)
- Teacher dashboard UI (V2 — data collection happens in V1, UI does not)
- Multiplication or division problems (outside grade 1–3 scope)
- Timed mode / speed challenge (prohibited per DI anxiety concerns)
- Multiple authentication providers (V1 is Google Sign-In only)
- Parent / guardian account linking (V2)
- In-game currency or reward marketplace (V2+)
- Native mobile app (V1 is web-only; responsive design for tablet browsers is required)
- Tilemap loader implementation (stub interface only in V1)
- Pixi engine ECS implementation (stub only in V1)

**Agent guardrails — do not build:**
- Admin panel or back-office UI of any kind
- Database migration automation (all migrations are human-reviewed)
- GraphQL — REST only
- WebSocket real-time sync (async batch POST is the sync pattern)
- Internationalization / localization (English only)
- Accessibility beyond WCAG 2.1 AA (no screen reader narration of game state, no alternative game modes)
- Custom sound synthesis or procedural audio generation (use static audio assets)
- AI-generated problem explanations or tutoring chat
- Leaderboards or competitive ranking between students
- Analytics dashboard or data visualization beyond the session summary screen
- Custom avatar creation (fixed set of avatar choices only)
- Account deletion or GDPR data export flows
- Email notifications of any kind
- Offline login flow (offline play requires a prior authenticated session — the auth flow itself requires network)

## System Overview

Summon is an offline-first browser application with three layers.

### Client (Browser) — The Game Runtime

The client is the authoritative runtime during gameplay. It contains: (1) A **React shell** for auth, onboarding, home screen, settings, and session summary — standard DOM rendering. (2) A **Pixi.js battle canvas** for enemy sprites, hero animations, dungeon backgrounds, and VFX/particles — mounted as a React component, internally managed by the Pixi ticker. The `@pixi-engine/core` AnimationFSM drives sprite state machines. (3) A **React DOM overlay layer** for the card hand, energy pips, star counter, end turn button, and answer input overlay — these sit on top of the Pixi canvas as DOM elements for keyboard navigability and accessibility. (4) A **problem generator** — pure TypeScript module, client-side, stateless. (5) A **game engine** — all combat logic, mastery computation, error correction state machine, and SRS scheduling. Deterministic: given the same answer log, always produces the same state. (6) A **Zustand store** — serializable runtime game state, source of truth while playing. (7) An **IndexedDB persistence layer** — durable local storage for answer log entries, session records, mastery state, and SRS queue. Writes happen synchronously with gameplay. (8) A **sync queue** — ordered, append-only, durable across browser restarts. Accumulates game events and drains automatically when online.

### Server (Fastify API) — Validator and Persistent Store

The server validates and persists — it does not compute game state in real time. It contains: (1) **Auth middleware** — pluggable strategy pattern, V1 implements Google token verification. Sets HttpOnly cookie. Validates `student_id` on every request. (2) **REST API** — 6 endpoints total: auth (google login, logout, session check), profile update, state hydration, batch sync, health check. (3) **Validation engine** — replays client-submitted event batches against its own copy of the answer log using the same deterministic mastery logic. Confirms or corrects mastery decisions. Flags inconsistencies. (4) **Rate limiter** — 60 req/min per user on sync endpoint, 5 concurrent sessions per user.

### Database (PostgreSQL + Redis)

PostgreSQL stores all persistent data: users, identity providers, student progress, sessions, answer log, SRS entries. Redis handles session caching and rate limiting state — it is not a data store.

### Key Data Flows

**Session start (online):** Auth → `GET /game/state` returns full payload (progress, answer log last 200, SRS queue, error correction state) → client replaces IndexedDB → hydrates Zustand → run map generated client-side from tier config + seeded RNG.

**Card play (online or offline):** Student submits answer → Zustand updates → animation fires (<100ms) → answer event written to IndexedDB → event added to sync queue → if online, queue drains via batch POST to `/game/sync`.

**Batch sync:** Client sends ordered event array → server replays events against its state → validates mastery computations → persists → returns `{ last_synced_event_id, corrections? }` → client removes confirmed events from queue, applies corrections if any.

**Login reconciliation:** `GET /game/state` is the single reconciliation point. Server state replaces client state on online login. Unsynced local events drain before hydration. No complex merge logic.

## Data Model

### Entities and Relationships

**User** has one **StudentProgress** (1:1), many **IdentityProviders** (1:N), many **Sessions** (1:N).
**Session** has many **AnswerLog** entries (1:N).
**User** has many **SRSEntries** (1:N, one per operation_type × tier combination).
**AnswerLog** entries are never deleted. **StudentProgress** resets create new records; historical data is preserved.

### Entity Details

**User:** `user_id` UUID PK, `google_subject_id` string indexed, `display_name` string, `email` string, `avatar_index` integer default 0, `grade_level` integer 1–3, `created_at` timestamp, `last_active_at` timestamp, `marketplace_linked` boolean default false.

**IdentityProvider:** `id` UUID PK, `user_id` FK → User, `provider_name` enum (GOOGLE), `provider_subject_id` string, `email` string, `linked_at` timestamp, `is_primary` boolean. Unique on `(provider_name, provider_subject_id)`. Unique on `(user_id, provider_name)`.

**StudentProgress:** `student_id` FK → User (unique, 1:1), `tier_mastery` JSONB `{ [tier]: { accuracy_window: number[], is_mastered: boolean, mastered_at: timestamp|null, regression_flag: boolean } }`, `current_active_tier` integer, `total_problems_attempted` integer, `total_sessions` integer, `updated_at` timestamp.

**Session:** `session_id` UUID PK, `student_id` FK → User, `started_at` timestamp, `ended_at` timestamp nullable, `problems_attempted` integer, `problems_correct_first_attempt` integer, `problems_correct_after_correction` integer, `accuracy_by_tier` JSONB, `accuracy_by_room_type` JSONB, `stars_earned` integer, `stars_possible` integer, `tier_unlock_threshold` integer, `tier_unlocked_this_session` integer nullable, `encounters_completed` integer, `mystery_rooms_attempted` integer, `mystery_rooms_bonus_stars` integer, `perfect_dodge` boolean, `co_player_id` UUID nullable (V2 placeholder), `run_seed` string.

**AnswerLog:** `answer_id` UUID PK, `student_id` FK → User, `session_id` FK → Session, `problem_id` UUID, `problem_text` string, `operation_type` enum (ADD_BASIC, ADD_ADVANCED, MISSING_ADDEND, SUB_BASIC, SUB_ADVANCED, MIXED), `tier` integer, `operand_a` integer, `operand_b` integer, `answer_position` enum (LEFT, RIGHT, RESULT), `correct_answer` integer, `submitted_answer` integer nullable, `is_correct` boolean, `was_first_attempt` boolean, `was_timeout` boolean, `had_input_activity` boolean, `response_time_ms` integer, `error_type_inferred` enum (FACT, COMPONENT, STRATEGY, WONT_DO, STRUGGLE_TIMEOUT) nullable, `room_type` enum (ENCOUNTER, MYSTERY), `minigame_type` enum nullable (V2), `ec_step` enum (NONE, MODEL_SHOWN, TEST_PASSED, DELAYED_TEST_PASSED), `ec_step_updated_at` timestamp, `created_at` timestamp.

**SRSEntry:** `srs_id` UUID PK, `student_id` FK → User, `operation_type` enum, `tier` integer, `interval_days` float, `ease_factor` float default 2.5, `next_due_at` timestamp, `last_reviewed_at` timestamp, `consecutive_correct` integer.

### Design Notes

- `tier_mastery` and `accuracy_by_tier` use PostgreSQL JSONB columns. The server always loads the full student progress record at session start; relational queries across individual tier states are not needed.
- `google_subject_id` on User is a denormalized lookup index for V1 login performance. The `identity_providers` table is the authoritative source for provider mappings.
- `co_player_id` is nullable and unused in V1 — included to establish the field in the schema for V2 co-op mode.

## API / Interface Contracts

**Base path:** `/api/v1/`
**Error envelope:** `{ success: boolean, error?: { code: string, message: string } }`
**Auth:** All endpoints except `POST /auth/google` and `GET /health` require a valid session cookie.

### Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/auth/google` | Accepts `{ id_token: string }`. Verifies Google ID token server-side. Creates session, sets HttpOnly cookie. Returns `{ success: true, user: UserProfile, is_new_user: boolean }`. |
| POST | `/auth/logout` | Clears session cookie. Returns `{ success: true }`. |
| GET | `/auth/session` | Returns `{ success: true, user: UserProfile }` if session is valid. Returns 401 if not. |
| PUT | `/users/me/profile` | Accepts `{ display_name?: string, avatar_index?: integer, grade_level?: integer }`. Validates: grade_level 1–3, avatar_index within valid range, display_name non-empty and ≤50 characters. Returns updated profile. |
| GET | `/game/state` | Returns full state hydration payload: student progress, mastery map, answer log (last 200 entries), SRS queue, active error correction queue. Client replaces local IndexedDB with this payload. This is the single reconciliation point — server state wins. |
| POST | `/game/sync` | Accepts `{ events: GameEvent[] }` — ordered batch of game events. Server replays events, validates mastery computations, persists. Returns `{ success: true, last_synced_event_id: string, corrections?: Correction[] }`. Rate limited: 60 req/min per user. |
| GET | `/health` | Returns `{ status: "ok" }`. No auth required. |

### Game Event Schema

```typescript
type GameEvent =
  | {
      type: "session_start";
      event_id: string;
      session_id: string;
      run_seed: string;
      timestamp: string; // ISO 8601
    }
  | {
      type: "card_play";
      event_id: string;
      session_id: string;
      problem_id: string;
      submitted_answer: number | null;
      response_time_ms: number;
      had_input_activity: boolean;
      was_timeout: boolean;
      timestamp: string;
    }
  | {
      type: "session_end";
      event_id: string;
      session_id: string;
      stars_earned: number;
      stars_possible: number;
      tier_unlocked: number | null;
      perfect_dodge: boolean;
      timestamp: string;
    };
```

### Validation Rules

- `submitted_answer` must be an integer 0–99 or null (timeout).
- `problem_id` must exist in the session's generated problem set (reconstructed from `run_seed`).
- `session_id` must belong to the authenticated user.
- Events must be in chronological order within a batch.
- A `card_play` event must reference an active (non-ended) session.

## Quality Requirements

- **Test coverage**: ≥90% line coverage on the problem generator, mastery computation, and error correction state machine. ≥80% overall coverage across both packages. 100% coverage on the error correction state machine (model → test → delayed test transitions).
- **Performance**: TTI under 3 seconds on a mid-tier Chromebook. Answer submission to visual response within 100ms. All game animations complete under 800ms. 60fps canvas rendering on target device class. Initial bundle under 1MB gzipped. State hydration payload under 50KB.
- **Security**: Auth tokens in HttpOnly cookies only, never localStorage. `student_id` server-derived, never client-supplied. Answer input accepts digits 0–9 only, max 3 characters, server validates integer 0–99. Sync endpoint validates `problem_id` exists in session. Rate limit: 60 req/min per user. Max 5 concurrent sessions per user. JWT: 1-hour expiry, silent refresh, 7-day refresh token.
- **Data integrity**: Zero-loss guarantee — every answer event persists to IndexedDB before the next card can be played. Sync queue is append-only and durable across browser restarts. Server validates event batches by replaying deterministic logic.
- **Accessibility**: WCAG 2.1 AA contrast for all text, especially problem display (≥48px at 1080p). Visible focus states on all interactive elements. Color never the sole differentiator. All animations respect `prefers-reduced-motion`. Numeric keypad on mobile for answer input.

## Known Constraints

### Pedagogical
- All game mechanics must comply with Direct Instruction methodology as documented in *Direct Instruction Mathematics, 5th Edition* (Stein, Kinder, Rolf, Silbert, Carnine — Pearson, 2018). DI compliance is an evaluation criterion reviewed by Nils.
- The math problem IS the game action — there is no separation between playing the game and doing the math (DI-1).
- V1 scope is locked to addition and subtraction within 20, Tiers 1–6 (SC-1).

### Regulatory
- Target users are ages 6–9. COPPA applies (children under 13). Data minimization and purpose limitation are required even under the "school consent" provision.
- FERPA compatibility required regardless of direct applicability — student data isolation, no cross-student data leakage.
- Texas Student Privacy Act applies. No student data sold or used for non-educational purposes.

### Technical
- Monorepo constraint: `packages/pixi-engine` must never import from `packages/summon` (AR-1). Enforced by lint rule failing CI.
- Pixi.js in `peerDependencies` in engine package, not `dependencies` (AR-1).
- Architecture must be containerizable (Docker) for future marketplace migration.
- IndexedDB is the offline persistence layer; server state wins on login reconciliation.

### Target Environment
- Mid-tier Chromebooks on shared school WiFi (~5Mbps, variable latency, intermittent drops).
- 9-inch tablet minimum touch target size for card interaction.
- Sessions designed for 10–15 minute classroom windows.

### Organizational
- Solo builder (Norman Peter). Asset production (spritesheets, audio) is the primary production risk. Minimum viable asset set: 1 hero spritesheet (4 states), 3 enemy spritesheets (Tier 1, Tier 2, Boss), 3 backgrounds, 3 shape icons at 3 sizes, 8 sound effects, and UI elements (star, energy pip, HP bar, end turn button, map nodes).
- This project is an evaluation piece for SuperBuilders hiring. Code quality, DI adherence, and game dev workflow are assessed.
- **Development is agentic** (Claude Code with TDD workflow). All requirements must be testable. The agent operates via the CLAUDE.md bootstrap protocol.

## Reference

- *Direct Instruction Mathematics, 5th Edition* — Stein, Kinder, Rolf, Silbert, Carnine (Pearson, 2018). Authoritative source for all DI pedagogy requirements.
- *Slay the Spire* by MegaCrit — reference game for core combat loop, card mechanics, and map structure.
- `Math_Spire_Requirements_v1_2.md` — full source requirements document (v1.2), single authoritative source for all constraints.
- `GOLDEN.md` — non-negotiable constraints extracted from source materials (DS-1–3, AR-1, PF-1–2, QA-1, DI-1–7, SC-1).
- SuperBuilders company profile (`company-superbuilders.md`) — organizational context, tech preferences, engineering standards.
- Pixi.js documentation: https://pixijs.com/
- Google Identity Services: https://developers.google.com/identity
- Drizzle ORM: https://orm.drizzle.team/
- Fastify: https://fastify.dev/
