# GOLDEN.md — Non-Negotiable Requirements

> These are hard constraints extracted from the original project source materials.
> The agent must verify compliance before every commit, every architecture decision,
> and every task completion. Violating any of these is a stop-the-line event —
> revert and escalate to the user.

## Project Identity

Math Spire is a browser-based, Slay-the-Spire-style card combat game for grades 1–3 where correctly solving addition and subtraction problems IS the game mechanic — built on Direct Instruction pedagogy with persistent learning state, authenticated via Google Sign-In, and architected as the first module of a future game marketplace.

## Source Materials

| Document | Version | Description |
|---|---|---|
| `Math_Spire_Requirements_v1_2.md` | v1.2 | Full requirements document covering pedagogy, auth, game design, problem generator, state management, UI/UX, tech architecture, monorepo structure, and scope boundaries. Single authoritative source for all constraints below. |

---

## Hard Constraints

### Data & Security

- **DS-1: Auth tokens stored in secure HttpOnly cookies only. `localStorage` must never be used for auth tokens.** Auth session is JWT or server session; token is set server-side and transmitted via cookie. No client-accessible token storage.
  _Source: §3.2.1 — "Session token stored in a secure HttpOnly cookie. `localStorage` must not be used for auth tokens."_

- **DS-2: `student_id` is always derived server-side from the authenticated session — never accepted as a client parameter. Every API endpoint must validate that the authenticated user's `user_id` matches the `student_id` in the request. All state queries must be scoped to `student_id`.**
  _Source: §8.6, §6.6_

- **DS-3: The server is the sole source of truth for mastery decisions and student progress. State is persisted to the server after every card play — no more than one answer's worth of progress may ever be lost. The client-side IndexedDB cache exists for UI rendering continuity only and must never be used as the source of truth for mastery, tier advancement, or progress calculations.**
  _Source: §6.5 — "State is written to the server after every card play"; "This cache must never be used as the source of truth for mastery decisions — it is UI-only."_

### Architecture

- **AR-1: Nothing in `packages/pixi-engine` may import from `packages/mathspire`. Ever. The engine package must be completely ignorant of the game. Additionally, the engine must not re-export Pixi — Pixi belongs in `peerDependencies` in the engine's `package.json`, not `dependencies`.** Enforce with an ESLint rule that fails CI.
  _Source: §9.3 — "The One Rule That Makes It Work"; §9.7 Pitfall 4_

### Performance

- **PF-1: Time-to-interactive under 3 seconds on a mid-tier Chromebook.** Requires code splitting and lazy loading of non-critical assets. Battle screen must be functional before all decorative assets load.
  _Source: §8.5_

- **PF-2: Answer submission visual response within 100ms of submission. Server sync is asynchronous and must never block the game loop.** Local state updates and animation triggers fire immediately; server persistence happens in the background with retry.
  _Source: §8.5 — "local state update and visual response must occur within 100ms of submission, before server sync completes. Server sync is asynchronous and must never block the game loop."_

### Quality

- **QA-1: All game animations must complete under 800ms. No animation may obscure the card hand or star counter during gameplay. No animation may trigger during the answer input overlay phase.** Reward animations fire only after correct answer submission, never before or during.
  _Source: §7.4, §1.3 Polish Mandate — "Polish that competes with the math problem at the moment of answering is prohibited."_

### DI Pedagogy — Direct Instruction Compliance

These constraints implement the non-negotiable pedagogical requirements from *Direct Instruction Mathematics, 5th Edition* (Stein, Kinder, Rolf, Silbert, Carnine — Pearson, 2018). They are individually golden because the project is evaluated on DI adherence (reviewer: Nils).

- **DI-1: The math problem IS the game action. A card cannot be played without the student correctly solving its attached problem. There is no separation between playing the game and doing the math.**
  _Source: §1.3 Core Design Mandate_

- **DI-2: No multiple choice. No hint button. No skip button. The answer input is a single text field requiring typed numeric entry — independent production, not recognition.** Keyboard-first input is required. Numeric keypad triggers on mobile.
  _Source: §4.2.3, §7.3 — traced to DI p. 6, Ch. 1 "Presentation Techniques"_

- **DI-3: The error correction protocol is a three-step sequence — model, test, delayed test — that cannot be shortened, skipped, or reordered.** (1) Model: wrong answer → correct answer displayed for 2 seconds → card returns to hand. (2) Test: same problem reappears within the next 3 card-draw events. (3) Delayed test: same problem reappears at least once more, minimum 5 card-draw events after the test step. Error correction state must be tracked per problem instance in session state.
  _Source: §2.3.4 — "This three-step protocol is non-negotiable and cannot be shortened or skipped."_

- **DI-4: Tier advancement requires a compound mastery gate with TWO independent conditions, both of which must be met:** (1) Rolling accuracy gate: 85% or higher on a rolling window of the 20 most recent problems of the current tier (cross-session, pedagogically authoritative). (2) Run star threshold: student must reach the configured star threshold in a single completed run. The rolling window is the source of truth; the star threshold is dramatic confirmation. A student who meets stars but not accuracy does NOT unlock.
  _Source: §2.3.5 — traced to DI p. 2, Ch. 1 "Instructional Design"_

- **DI-5: Preskill gating is absolute. No problem of type T may appear until ALL preskill tiers for T are mastered.** Missing addend problems (Tier 3) require mastery of addition facts across all sums ≤18 before appearing. Tiers unlock sequentially. The problem generator must enforce this — it must never produce a problem the student has not been pedagogically introduced to.
  _Source: §2.3.1 — traced to DI p. 4, Ch. 1 "Preskills"_

- **DI-6: No visible timer during the answer input overlay. Response time is recorded silently for analytics but is never displayed to the student.** Visible countdowns create failure experiences for slower students and contradict DI's requirement that thinking pauses accommodate the lowest-performing student.
  _Source: §7.3 — traced to DI p. 6, Ch. 1 "Signals" and "Presentation Techniques"_

- **DI-7: The hero has no HP bar. There is no lose state. There is no run-ending failure. Every run completes — always.** The session summary never displays loss language ("failed," "lost," "defeated," "game over"). Below-threshold runs are framed as progress. The star system is the sole player-side consequence model. An HP-based survival mechanic is out of scope permanently.
  _Source: §4.2.7, §4.3 Run End States, §11 — "Out of scope permanently. The star system is the consequence model by design."_

### Scope Boundaries

- **SC-1: V1 scope is locked.** Addition and subtraction facts within 20 (Tiers 1–6). Google Sign-In is the sole auth method. Single-player only. Browser-only (no native app). No teacher dashboard UI. No co-op multiplayer. No card unlock / deck-building system. No roguelike multi-floor progression. No mini-game content in `?` rooms (elevated-HP placeholder encounters only). No multiplication or division. No timed mode / speed challenge. The agent must not build features outside this boundary without explicit user approval.
  _Source: §1.1, §2.2, §11 Out of Scope for V1_

### Acceptance Criteria

_No additional acceptance criteria beyond the individual constraints above. The DI compliance checklist (§13 of the source document) maps each DI principle to its implementation mechanism — the individual DI constraints (DI-1 through DI-7) cover the non-negotiable subset. Full DI checklist compliance is tracked in the PRD._

### User-Defined

_No additional user-specified constraints beyond the source document._

---

## Quick Reference — Stop-the-Line Checks

Before merging any PR or completing any task, verify:

| Check | Constraint |
|---|---|
| Are auth tokens in HttpOnly cookies, never localStorage? | DS-1 |
| Is student_id server-derived, never client-supplied? | DS-2 |
| Does the server persist state after every card play? | DS-3 |
| Does any engine code import from the game package? | AR-1 |
| Does TTI exceed 3s on target device class? | PF-1 |
| Does any server call block the answer submission UX? | PF-2 |
| Do any animations exceed 800ms or fire during answer input? | QA-1 |
| Can a card be played without solving the math problem? | DI-1 |
| Is there any multiple choice, hint, or skip mechanism? | DI-2 |
| Is the error correction 3-step sequence intact and complete? | DI-3 |
| Does tier unlock require BOTH accuracy gate AND star threshold? | DI-4 |
| Can a problem appear before its preskills are mastered? | DI-5 |
| Is any timer visible to the student during answer input? | DI-6 |
| Is there a hero HP bar, lose state, or failure language? | DI-7 |
| Does the feature exceed V1 scope? | SC-1 |
