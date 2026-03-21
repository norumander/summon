# IMPLEMENTATION.md

## Current Focus

All 36 tasks complete. Project is ready for asset integration and deployment.

## Tasks

### Foundation

#### TASK-001: Monorepo scaffold and tooling
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Set up pnpm workspace with `packages/pixi-engine` and `packages/summon`. Configure TypeScript (strict), Biome, Vitest. Create root `pnpm-workspace.yaml`, root `tsconfig.json`, and per-package configs. Verify `pnpm install`, `pnpm test` (zero tests), and `pnpm lint` all succeed.
- **Acceptance Criteria:**
  - [ ] `pnpm-workspace.yaml` defines both packages
  - [ ] `packages/pixi-engine/package.json` has Pixi.js 8 in `peerDependencies` (not dependencies)
  - [ ] `packages/summon/package.json` depends on `"@pixi-engine/core": "workspace:*"`
  - [ ] TypeScript strict mode enabled in all tsconfigs
  - [ ] Biome configured with format + lint rules
  - [ ] Vitest runs and reports 0 tests passed
  - [ ] Lint rule: any file in `packages/pixi-engine` importing from `packages/summon` fails (AR-1)
- **Notes:** AR-1 lint rule is a golden requirement. Must be in place from day one. Stories: STORY-021.

#### TASK-002: Shared types, enums, and tier configuration
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Define all shared TypeScript types in `packages/summon/src/shared/`: operation types, tier enum, error correction steps, room types, answer position, game event schemas (Zod), tier configuration objects, card types. These are the foundation every other module depends on.
- **Acceptance Criteria:**
  - [ ] `OperationType` enum: ADD_BASIC, ADD_ADVANCED, MISSING_ADDEND, SUB_BASIC, SUB_ADVANCED, MIXED
  - [ ] `TierConfig` type with operation type, min/max operands, answer position, preskill tiers, damage values, timeout, star threshold
  - [ ] All 6 tier configs defined as data (not logic)
  - [ ] `GameEvent` Zod schemas match PRD §Game Event Schema
  - [ ] `ECStep` enum: NONE, MODEL_SHOWN, TEST_PASSED, DELAYED_TEST_PASSED
  - [ ] `ErrorType` enum: FACT, COMPONENT, STRATEGY, WONT_DO, STRUGGLE_TIMEOUT
  - [ ] Shape type enum and shape-to-operation mapping config
  - [ ] All types importable from `src/shared/index.ts`
- **Notes:** Stories: STORY-010, STORY-016. Tier configs are data — no hardcoded logic.

#### TASK-003: Problem generator
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the client-side problem generator as a pure TypeScript module. Takes a learning state snapshot as input, returns a card. Stateless. Enforces tier gating (DI-5), operand ordering within tiers, no repeats within a hand, max 4 appearances per session (unless forced by EC).
- **Acceptance Criteria:**
  - [ ] Generator takes learning state snapshot, returns a problem card
  - [ ] Produces only problems from unlocked tiers (preskill gating — DI-5)
  - [ ] Within a tier, smaller operands appear before larger ones
  - [ ] No duplicate problems within a 5-card hand
  - [ ] No problem repeats more than 4 times per session (unless EC-forced)
  - [ ] Problems match tier config constraints (min/max operands, answer position)
  - [ ] Missing addend problems (Tier 3) only appear when Tiers 1+2 are mastered
  - [ ] Tier 6 (mixed) only appears when Tiers 1–5 are mastered
  - [ ] ≥90% test coverage
- **Notes:** Stories: STORY-010. DI-5 is golden. This is the most pedagogy-critical module.

#### TASK-004: Error correction state machine
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the three-step error correction protocol (model → test → delayed test) as a pure TypeScript state machine. Track EC state per problem instance. Enforce that the sequence cannot be shortened, skipped, or reordered (DI-3).
- **Acceptance Criteria:**
  - [ ] State transitions: NONE → MODEL_SHOWN (on wrong answer) → TEST_PASSED (same problem reappears within 3 card-draw events and answered correctly) → DELAYED_TEST_PASSED (reappears ≥5 card-draw events after test, answered correctly)
  - [ ] Wrong answer during test step resets to MODEL_SHOWN
  - [ ] Wrong answer during delayed test step resets to TEST_PASSED (re-enter delayed test)
  - [ ] EC cards always deal full damage regardless of shape matching
  - [ ] Card-draw event counting is correct (per hand-slot refill, not per turn)
  - [ ] 100% test coverage on all state transitions
- **Notes:** Stories: STORY-011. DI-3 is golden. 100% coverage required per PRD.

#### TASK-005: Mastery computation and tier advancement
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the compound mastery gate: rolling accuracy (85% on last 20 problems of tier, cross-session) AND run star threshold (single run). Implement regression detection (accuracy < 70% over 10 consecutive problems on mastered tier).
- **Acceptance Criteria:**
  - [ ] Rolling accuracy computed on 20 most recent problems of the tier
  - [ ] Accuracy window is cross-session (persisted)
  - [ ] Tier unlocks only when BOTH conditions are met (DI-4)
  - [ ] Student meeting stars but not accuracy does NOT unlock
  - [ ] Student meeting accuracy but not stars unlocks on next successful run
  - [ ] Regression detected when mastered tier drops below 70% over 10 consecutive problems
  - [ ] Preskill gating: tier N requires all prerequisite tiers mastered (DI-5)
  - [ ] ≥90% test coverage
- **Notes:** Stories: STORY-014. DI-4 is golden.

#### TASK-006: Draw priority algorithm
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the card draw priority system that determines which card to draw when filling hand slots. Priority order: (0) shape satisfaction (dormant Tiers 1–2), (1) error correction queue, (2) high-mistake problems, (3) distributed practice/SRS dues, (4) massed practice with draw floor, (5) current tier standard.
- **Acceptance Criteria:**
  - [ ] Draw order respects the 6-level priority hierarchy
  - [ ] Error correction items are deferred by at most 1 draw event when massed practice floor forces
  - [ ] Massed practice draw floor: ≥2 of every 5 draws during active block
  - [ ] Shape satisfaction attempts to match enemy pattern but yields to DI priorities
  - [ ] SRS due items interleaved at priority 3
  - [ ] High-mistake threshold: >2 errors in last 50, recency-weighted
  - [ ] ≥90% test coverage
- **Notes:** Stories: STORY-012, STORY-013. This integrates with EC (TASK-004) and SRS (TASK-007).

#### TASK-007: SRS scheduler
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement spaced repetition scheduling for mastered skills. Parameterizable review intervals. Session-start catch-up logic (max 8 overdue items, reset items overdue >14 days). Maintenance rate ~1 in 8 problems.
- **Acceptance Criteria:**
  - [ ] SRS entry created when a tier is mastered
  - [ ] Interval and ease factor update correctly on correct/incorrect review
  - [ ] Session start promotes max 8 overdue items
  - [ ] Items overdue >14 days reset to interval=1, ease_factor=2.5
  - [ ] Remaining overdue items deferred to tomorrow
  - [ ] Maintenance rate approximately 1 in 8 problems
  - [ ] ≥80% test coverage
- **Notes:** Stories: STORY-013.

#### TASK-008: Combat logic
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement turn-based combat: energy system (3 per turn, 1 cost per card in V1), hand management (5-card limit, persist across turns), damage calculation (full vs half for shape matching), enemy HP, star awards per room type. No HP on hero. No lose state.
- **Acceptance Criteria:**
  - [ ] Hero has 3 energy per turn, all cards cost 1 energy in V1
  - [ ] Hand limit of 5 cards, unplayed cards persist across turns
  - [ ] Turn start draws to fill empty hand slots via draw priority algorithm
  - [ ] Matched cards deal full `damage_on_correct`, unmatched deal half (rounded down, min 1)
  - [ ] EC cards always deal full damage (DI override)
  - [ ] Stars awarded per room type (standard=1, mystery=2, boss=2, EC-corrected: standard=0, mystery=1)
  - [ ] No hero HP (DI-7). No lose state.
  - [ ] Enemy defeated when HP reaches 0
  - [ ] ≥80% test coverage
- **Notes:** Stories: STORY-006, STORY-007, STORY-008. DI-7 is golden.

#### TASK-009: Run map generation
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement client-side run map generation from tier config and seeded RNG. 6-node linear map: 4 standard fights, 2 `?` rooms, 1 boss. 2 branch points that reconverge. Left = fight, right = `?` room. Seed included in session_start event.
- **Acceptance Criteria:**
  - [ ] Map has exactly 6 nodes: 4 fights, 2 `?` rooms (at branch right paths), 1 boss
  - [ ] 2 branch points, left is always fight, right is always `?` room
  - [ ] Paths reconverge before boss
  - [ ] Same seed produces same map deterministically
  - [ ] Enemy HP calibrated: standard fights 3–5 turns, `?` rooms 1.4× standard (rounded), boss 5–8 turns
  - [ ] `?` rooms award 2 stars per correct first attempt
  - [ ] Boss awards 2 stars per correct first attempt
- **Notes:** Stories: STORY-004, STORY-005.

#### TASK-010: Massed practice block
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement massed practice: when a new tier unlocks, a concentrated block of minimum 8 problems triggers. Draw floor guarantees ≥2 of 5 draws are massed practice. Block may span encounters but must complete within the session. Incomplete blocks carry over at highest priority.
- **Acceptance Criteria:**
  - [ ] Massed practice block of min 8 problems triggers on tier unlock
  - [ ] Draw floor: ≥2 of every 5 draws are massed practice during active block
  - [ ] EC items deferred by at most 1 draw when floor forces massed practice
  - [ ] Block must complete within the session it started
  - [ ] Incomplete blocks carry over to next session at highest draw priority
  - [ ] Block may span multiple encounters
- **Notes:** Stories: STORY-012.

### Server

#### TASK-011: Database schema and Drizzle setup
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Set up Drizzle ORM with PostgreSQL. Define schema for all 5 entities: User, IdentityProvider, StudentProgress, Session, AnswerLog, SRSEntry. Create migration files. Verify schema matches PRD §Data Model exactly.
- **Acceptance Criteria:**
  - [ ] All 5 entities defined in Drizzle schema
  - [ ] Unique constraints: `(provider_name, provider_subject_id)`, `(user_id, provider_name)`
  - [ ] StudentProgress is 1:1 with User (unique on student_id)
  - [ ] JSONB columns for tier_mastery, accuracy_by_tier, accuracy_by_room_type
  - [ ] All enums defined (OperationType, AnswerPosition, ECStep, ErrorType, RoomType, ProviderName)
  - [ ] Migration files generated and runnable
  - [ ] `co_player_id` nullable UUID placeholder on Session
- **Notes:** Stories: STORY-015, STORY-020.

#### TASK-012: Fastify server setup and auth middleware
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Set up Fastify with plugin architecture. Implement pluggable auth middleware (strategy pattern, V1: Google token verification). HttpOnly cookie session management. JWT with 1-hour expiry, 7-day refresh token. Max 5 concurrent sessions per user.
- **Acceptance Criteria:**
  - [ ] Fastify server starts and serves /health endpoint
  - [ ] Auth middleware as pluggable strategy (not hardcoded to Google)
  - [ ] Google ID token verification via google-auth-library
  - [ ] Session token in HttpOnly secure cookie (DS-1)
  - [ ] student_id derived server-side from session (DS-2)
  - [ ] JWT: 1-hour access token, 7-day refresh token
  - [ ] Silent refresh flow
  - [ ] Max 5 concurrent sessions per user
  - [ ] Rate limiting via Redis (60 req/min on sync endpoint)
- **Notes:** Stories: STORY-001, STORY-003. DS-1 and DS-2 are golden.

#### TASK-013: REST API routes
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement all 7 REST endpoints: POST /auth/google, POST /auth/logout, GET /auth/session, PUT /users/me/profile, GET /game/state, POST /game/sync, GET /health. Request validation via Zod schemas. Error envelope: `{ success, error?: { code, message } }`.
- **Acceptance Criteria:**
  - [ ] All 7 endpoints implemented per PRD §API / Interface Contracts
  - [ ] Request bodies validated against Zod schemas
  - [ ] Error responses use standard envelope format
  - [ ] /auth/google creates user + identity provider on first login
  - [ ] /auth/logout clears session cookie
  - [ ] /auth/session returns user profile or 401
  - [ ] /users/me/profile validates grade_level 1–3, avatar_index range, display_name ≤50 chars
  - [ ] /game/state returns full hydration payload (progress, last 200 answer log entries, SRS queue, EC state)
  - [ ] /game/sync validates and persists event batch, returns corrections
  - [ ] /health returns { status: "ok" } without auth
- **Notes:** Stories: STORY-001, STORY-003, STORY-019, STORY-020.

#### TASK-014: Server validation engine
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement server-side event replay and validation. The server replays client-submitted event batches against its own answer log using the same deterministic mastery computation logic. Confirms or corrects mastery decisions. Flags inconsistencies.
- **Acceptance Criteria:**
  - [ ] Server replays event batches in order
  - [ ] Uses the same mastery computation as the client (shared engine code)
  - [ ] Detects mastery discrepancies and returns corrections
  - [ ] Validates problem_id exists in session's generated problem set (from run_seed)
  - [ ] Validates session_id belongs to authenticated user
  - [ ] Validates events are in chronological order
  - [ ] Validates submitted_answer is integer 0–99 or null
- **Notes:** Stories: STORY-019. DS-3 is golden.

### Client — State & Persistence

#### TASK-015: Zustand store
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the runtime Zustand store with all game state: current session, hand, energy, enemy state, star count, mastery state, error correction queue, draw state. Serializable. Supports optimistic updates with server reconciliation.
- **Acceptance Criteria:**
  - [ ] Store holds all runtime game state
  - [ ] State is serializable (no functions, no classes)
  - [ ] Actions for: start session, play card, submit answer, end turn, end session
  - [ ] Optimistic mastery updates with correction handling
  - [ ] Star tracking (current, possible, threshold)
  - [ ] Error correction queue tracking per problem instance
  - [ ] Draw state (massed practice counter, EC counters)

#### TASK-016: IndexedDB persistence layer
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement IndexedDB persistence using the `idb` library. Store answer log entries, session records, mastery state, SRS queue. Every answer event must write to IndexedDB before the next card can be played (zero-loss guarantee). Sync queue is append-only and durable across browser restarts.
- **Acceptance Criteria:**
  - [ ] IndexedDB stores answer log, sessions, mastery state, SRS queue
  - [ ] Every answer event writes to IndexedDB synchronously with gameplay
  - [ ] Sync queue is append-only and durable across browser restarts
  - [ ] On login, server state replaces local IndexedDB contents
  - [ ] Unsynced events drain before state hydration on login
  - [ ] Queue maintains chronological order
- **Notes:** Stories: STORY-018, STORY-019, STORY-020. DS-3 is golden.

#### TASK-017: Sync queue and network manager
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement the sync queue that accumulates game events and drains automatically when online. Online: near-real-time batches. Offline: accumulate and batch on reconnect. Exponential backoff on failure. Subtle sync status indicator (online/synced, online/syncing, offline/pending).
- **Acceptance Criteria:**
  - [ ] Events added to sync queue after each card play
  - [ ] Queue drains automatically when online via batch POST to /game/sync
  - [ ] Queue persists through browser restarts (IndexedDB-backed)
  - [ ] Exponential backoff on sync failure
  - [ ] Sync status exposed for UI indicator (online/synced, online/syncing, offline/pending)
  - [ ] Confirmed events removed from queue after successful sync
  - [ ] Server corrections applied to local state
- **Notes:** Stories: STORY-018, STORY-019.

### Client — UI

#### TASK-018: React app shell and routing
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Set up the React 18 app with Vite. Routing: landing page (unauthenticated), onboarding (first-time), home screen (authenticated), battle screen, session summary. Auth guard: no game content visible without authentication.
- **Acceptance Criteria:**
  - [ ] Vite + React 18 app builds and serves
  - [ ] Routes: /, /onboarding, /home, /battle, /summary
  - [ ] Auth guard redirects unauthenticated users to landing page
  - [ ] No game content visible without authentication
  - [ ] Code splitting: battle screen lazily loaded
  - [ ] Responsive layout for 9-inch tablet minimum

#### TASK-019: Google Sign-In integration (client)
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement Google Sign-In using Google Identity Services SDK. Client-side OAuth flow, send ID token to server's /auth/google endpoint. Handle first-time user (→ onboarding) vs returning user (→ home). Handle token refresh failure (→ re-auth).
- **Acceptance Criteria:**
  - [ ] Google Sign-In button on landing page
  - [ ] ID token sent to POST /auth/google
  - [ ] First-time user redirected to onboarding
  - [ ] Returning user redirected to home
  - [ ] Token refresh failure redirects to re-auth without data loss
  - [ ] No auth tokens in localStorage (DS-1)
- **Notes:** Stories: STORY-001. DS-1 is golden.

#### TASK-020: Onboarding screen
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement the one-time onboarding screen: display name input, avatar selection (fixed set), grade level selection (1–3). Submit to PUT /users/me/profile. Validate inputs client-side and server-side.
- **Acceptance Criteria:**
  - [ ] Display name field (non-empty, ≤50 chars)
  - [ ] Avatar selection from fixed set of game avatars
  - [ ] Grade level selection (1, 2, or 3)
  - [ ] Client-side validation before submission
  - [ ] Successful submission navigates to home screen
  - [ ] Invalid input shows validation errors
- **Notes:** Stories: STORY-002.

#### TASK-021: Home screen
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement the home screen shown to authenticated users. Displays player info (name, avatar, current tier), a Play button to start a new run, and basic navigation (settings, sign out).
- **Acceptance Criteria:**
  - [ ] Shows player display name and avatar
  - [ ] Shows current active tier
  - [ ] Play button starts a new run (creates session, navigates to battle)
  - [ ] Sign out button clears session and returns to landing
  - [ ] Sync queue drains before sign-out completes

#### TASK-022: Battle screen — Pixi canvas and DOM overlay
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the battle screen with the Pixi.js canvas (enemy sprite, hero, background) and the React DOM overlay (card hand, energy pips, star counter, end turn button). Canvas is a React-mounted component, internally managed by Pixi ticker.
- **Acceptance Criteria:**
  - [ ] Pixi canvas renders enemy sprite, hero sprite, background
  - [ ] DOM overlay renders card hand (up to 5 cards), energy pips (3), star counter, end turn button
  - [ ] Cards show shape icon (top-left), operation type color, energy cost (top-right), operands centered
  - [ ] Star counter shows current/threshold (e.g., "★ 23 / 35") — always visible
  - [ ] End turn button disabled during answer overlay
  - [ ] Layout responsive to 9-inch tablet minimum
  - [ ] Card states: default, hovered (+8px), selected (+16px, "Play" button), EC (amber border)
- **Notes:** Stories: STORY-006, STORY-007, STORY-008.

#### TASK-023: Answer input overlay
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the answer input overlay: card animates to center (150ms), background dims to 40%, problem displayed ≥48px, single numeric text input auto-focused, numeric keypad on mobile. No cancel, no hint, no skip, no multiple choice. Submit via Enter/Return or submit button.
- **Acceptance Criteria:**
  - [ ] Card animates to center (150ms), background dims to 40%
  - [ ] Problem displayed ≥48px
  - [ ] Single text input, auto-focused, numeric keypad on mobile
  - [ ] No cancel button, no hint, no skip, no multiple choice (DI-2)
  - [ ] Submit via Enter or submit button
  - [ ] Input accepts digits 0–9 only, max 3 characters
  - [ ] No visible timer (DI-6)
  - [ ] Timeout triggers silently (45s default, 60s Tier 3)
  - [ ] No decorative elements near problem text
- **Notes:** Stories: STORY-006. DI-2 and DI-6 are golden.

#### TASK-024: Game animations
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement all battle animations using GSAP + Pixi: correct answer dodge (350–400ms), unmatched step-aside (250–300ms), wrong answer ouch (≤400ms), enemy attack (Tier 3+, <600ms), enemy defeat dissolve. All under 800ms. Respect prefers-reduced-motion.
- **Acceptance Criteria:**
  - [ ] Correct matched/Tiers1-2: dodge animation 350–400ms
  - [ ] Correct unmatched: step-aside 250–300ms
  - [ ] Wrong answer: ouch animation ≤400ms, cartoon tone, "Ouch!" bubble
  - [ ] Enemy attack (Tier 3+): scales with unmatched shapes, <600ms
  - [ ] Enemy defeat: dissolve/poof
  - [ ] No animation exceeds 800ms (QA-1)
  - [ ] No animation during answer input overlay (QA-1)
  - [ ] No animation obscures card hand or star counter (QA-1)
  - [ ] `prefers-reduced-motion` respected with instant transitions
- **Notes:** Stories: STORY-006, STORY-009. QA-1 is golden.

#### TASK-025: Shape matching UI (Tiers 1–2 dormant, Tier 3+ active)
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement shape display on cards (all tiers) and enemy shape pattern (Tier 3+). Tiers 1–2: shapes visible but dormant (no enemy pattern, full damage always, full dodge always). Tier 3+: enemy shows 3-shape pattern, matched = full damage + dodge, unmatched = half damage + step-aside. Tutorial overlay on first Tier 3 encounter.
- **Acceptance Criteria:**
  - [ ] Shape icons on all card faces (top-left)
  - [ ] Tiers 1–2: no enemy shape pattern, full damage, full dodge, no enemy attack
  - [ ] Tier 3+: enemy displays 3-shape pattern
  - [ ] Matched cards: full damage, dodge animation, shape badge dims
  - [ ] Unmatched cards: half damage (rounded down, min 1), step-aside
  - [ ] EC cards: always full damage regardless of shape (DI override)
  - [ ] Tutorial overlay on first Tier 3 encounter
  - [ ] Selected card glow: matched = warm amber, unmatched = cool blue-grey
- **Notes:** Stories: STORY-016, STORY-017.

#### TASK-026: Run map screen
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement the run map visualization. Shows the full 6-node map at run start with branch points, fight/mystery icons, and boss at the end. Player navigates by tapping a node to proceed.
- **Acceptance Criteria:**
  - [ ] Full map visible at run start
  - [ ] Nodes clearly show fight vs `?` room vs boss
  - [ ] Branch points visually clear (left = fight, right = `?`)
  - [ ] Player taps a node to proceed
  - [ ] Completed nodes visually distinguished
  - [ ] Paths reconverge visually before boss

#### TASK-027: Session summary screen
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement the run-end summary: stars earned, accuracy breakdown, tier unlock celebration (if applicable), perfect_dodge badge, encouragement messaging. Never displays failure language.
- **Acceptance Criteria:**
  - [ ] Shows stars earned vs stars possible
  - [ ] Shows accuracy breakdown
  - [ ] Tier unlock celebration animation when both gates met
  - [ ] `perfect_dodge` badge when all first-attempt correct
  - [ ] Below-threshold runs framed as progress with encouragement
  - [ ] Words "failed," "lost," "defeated," "game over" never appear (DI-7)
  - [ ] Option to start a new run
- **Notes:** Stories: STORY-009. DI-7 is golden.

#### TASK-028: Sync status indicator
- **Status:** DONE (2026-03-20)
- **Priority:** P2
- **Description:** Implement the subtle sync status UI indicator: online/synced, online/syncing, offline/pending. Connected to the sync queue state.
- **Acceptance Criteria:**
  - [ ] Indicator shows correct state based on network + queue status
  - [ ] Subtle — does not distract from gameplay
  - [ ] Updates in real-time as sync state changes

### pixi-engine

#### TASK-029: AnimationFSM
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Implement the AnimationFSM in `packages/pixi-engine`. Wraps Pixi `AnimatedSprite` with named states, frame sequences, transitions, automatic `complete` events, wildcard `*` transitions. Must be testable in Node.js with mocked Pixi renderer. No game-domain language.
- **Acceptance Criteria:**
  - [ ] Named animation states with frame sequences
  - [ ] Transitions between states (named + wildcard `*`)
  - [ ] Automatic `complete` event emission when animation finishes
  - [ ] No game-domain language in API (no "hero", "enemy", "card")
  - [ ] Testable in Node.js with mocked Pixi renderer
  - [ ] No imports from `packages/summon` (AR-1)
  - [ ] Pixi.js in peerDependencies only
  - [ ] ≥80% test coverage
- **Notes:** Stories: STORY-021. AR-1 is golden.

### Integration & Polish

#### TASK-030: Error classification and answer logging
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement error classification heuristics (fact, component, strategy, won't-do, struggle-timeout) and full answer logging with all fields per PRD §Core 8. Integrate with combat flow.
- **Acceptance Criteria:**
  - [ ] Every answer logged with all required fields (see PRD §Core 8)
  - [ ] Error classification: fact = ±2 of correct, component = systematic pattern, strategy = not close + not systematic, won't-do = timeout + no input, struggle-timeout = timeout + input activity
  - [ ] `had_input_activity` tracks keypress events before timeout
  - [ ] Answer log entries never deleted (even on progress reset)
  - [ ] `was_first_attempt` correctly distinguishes initial vs corrected accuracy

#### TASK-031: Full game flow integration
- **Status:** DONE (2026-03-20)
- **Priority:** P0
- **Description:** Wire together all modules: start run → map → encounter → card draw → play card → answer → animation → damage → EC protocol → turn end → enemy attack → encounter end → next node → boss → summary → mastery check. End-to-end flow works.
- **Acceptance Criteria:**
  - [ ] Full run plays from start to summary
  - [ ] Card draw uses priority algorithm correctly
  - [ ] Error correction protocol activates on wrong answers
  - [ ] Mastery gate checked at run end
  - [ ] Stars calculated correctly per room type
  - [ ] State persists to IndexedDB after every card play
  - [ ] Sync queue drains when online

#### TASK-032: Regression indicator
- **Status:** DONE (2026-03-20)
- **Priority:** P2
- **Description:** Implement subtle UI indicator when accuracy on a previously mastered tier drops below 70% over 10 consecutive problems.
- **Acceptance Criteria:**
  - [ ] Detects accuracy drop below 70% on 10 consecutive problems of a mastered tier
  - [ ] Shows subtle indicator (not alarming — consistent with DI's positive framing)
  - [ ] Indicator clears when accuracy recovers

#### TASK-033: Sound effects
- **Status:** DONE (2026-03-20)
- **Priority:** P2
- **Description:** Implement sound effects: card play whoosh, correct chime, wrong "bonk", shape match click, enemy defeat poof, tier unlock fanfare, boss entrance rumble. All mutable. Sound never the sole indicator.
- **Acceptance Criteria:**
  - [ ] All 7 sound effects implemented
  - [ ] Global mute toggle
  - [ ] Sound is never the sole indicator of game state
  - [ ] Audio loads lazily (not blocking TTI)

#### TASK-034: Performance optimization
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Verify and optimize: TTI < 3s (code splitting, lazy loading), answer response < 100ms, 60fps canvas, bundle < 1MB gzipped, state payload < 50KB. Battle screen functional before decorative assets load.
- **Acceptance Criteria:**
  - [ ] TTI < 3 seconds on mid-tier Chromebook (PF-1)
  - [ ] Answer submission to visual response < 100ms (PF-2)
  - [ ] 60fps canvas rendering
  - [ ] Initial bundle < 1MB gzipped
  - [ ] State hydration payload < 50KB
  - [ ] Battle screen functional with skeleton loading before all assets load
  - [ ] Code splitting for battle screen (lazy loaded)

#### TASK-035: Accessibility
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Implement WCAG 2.1 AA compliance: contrast ratios, focus states, color not sole differentiator, prefers-reduced-motion, numeric keypad on mobile, ≥48px problem display.
- **Acceptance Criteria:**
  - [ ] WCAG 2.1 AA contrast on all text
  - [ ] Problem display ≥48px
  - [ ] Visible focus states on all interactive elements
  - [ ] Color never sole differentiator (shapes differ by silhouette)
  - [ ] `prefers-reduced-motion` respected
  - [ ] Numeric keypad triggers on mobile answer input

#### TASK-036: E2E tests
- **Status:** DONE (2026-03-20)
- **Priority:** P1
- **Description:** Write Playwright E2E tests covering: full card-play flow (auth → battle → summary), error correction sequence, offline play → reconnect → sync, performance assertions (TTI, response time).
- **Acceptance Criteria:**
  - [ ] Auth flow test (Google mock → onboarding → home)
  - [ ] Full card-play flow (start run → play cards → answer → animations → run completion)
  - [ ] Error correction test (wrong answer → model → test → delayed test)
  - [ ] Offline test (disconnect → play → reconnect → sync)
  - [ ] Performance test (TTI < 3s, answer response < 100ms)

## Completed

(none yet)

## Backlog

- Stretch: Session summary charts (Recharts)
- Stretch: Ambient dungeon soundtrack
- Stretch: Strategy hint system
- Stretch: Configurable hand size (3 for Tiers 1–2)
- Stretch: Star counter progress bar alternative
- Stretch: Teacher-configurable session timer/goal
- Docker containerization for marketplace migration
- CI/CD pipeline setup

## Session Log

(none yet)
