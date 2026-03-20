# STORIES.md — User Stories & Epics

> These stories provide user-centric context for the PRD requirements.
> The agent references this file when decomposing requirements into tasks,
> writing acceptance criteria, and making scope decisions.

## Epic: Authentication & Onboarding

### STORY-001: Sign in with Google
- **As an** unauthenticated visitor
- **I want to** sign in with my Google account
- **So that** my learning progress is saved across sessions
- **Acceptance criteria**:
  - Given I am on the landing page with no valid session, when the page loads, then I see a Google Sign-In button as the only interactive element — no game content is visible
  - Given I click the Google Sign-In button, when Google OAuth completes successfully, then a session is created and an HttpOnly cookie is set (no auth data in localStorage)
  - Given I am a first-time user, when auth completes, then I am directed to the onboarding screen
  - Given I am a returning user with a valid session, when I load the app, then I am taken directly to the home screen
  - Given my Google token refresh fails, when I attempt any action, then I am redirected to re-authenticate without losing any progress data
  - Given my session has been inactive for more than 7 days, when I load the app, then I am prompted to sign in again
- **PRD Requirement**: Core 1, 3
- **Notes**: Auth token must never touch localStorage (DS-1). No game content visible without authentication.

### STORY-002: Complete onboarding
- **As a** first-time student
- **I want to** choose my display name, avatar, and grade level
- **So that** the game is personalized and starts at an appropriate difficulty
- **Acceptance criteria**:
  - Given I just signed in for the first time, when onboarding loads, then I see fields for display name, avatar selection (fixed set of in-game avatars), and grade level (1–3)
  - Given I submit valid onboarding data, when I press continue, then my profile is saved and I see the home screen
  - Given I submit grade_level outside 1–3, when I press continue, then the submission is rejected with a validation error
  - Given I submit an invalid avatar_index, when I press continue, then the submission is rejected with a validation error
  - Given I submit an empty display_name or one exceeding 50 characters, when I press continue, then the submission is rejected with a validation error
- **PRD Requirement**: Core 1, 2
- **Notes**: Onboarding is one-time. Display name and avatar are editable later from settings. Grade level may influence starting tier in the future (currently an open question).

### STORY-003: Sign out
- **As a** student
- **I want to** sign out of my account
- **So that** another student can use the same device
- **Acceptance criteria**:
  - Given I am authenticated, when I click sign out, then the session cookie is cleared and I am returned to the landing page
  - Given I have unsynced game events in the sync queue, when I sign out while online, then the queue drains before the session is cleared
  - Given I sign out successfully, when another user loads the app, then no previous user data is accessible
- **PRD Requirement**: Core 3
- **Notes**: Shared Chromebooks in classrooms make sign-out essential. The sync queue must drain before logout to prevent data loss.

---

## Epic: Game Session & Run Structure

### STORY-004: Start a new run
- **As a** student
- **I want to** start a game run from the home screen
- **So that** I can practice math through card combat
- **Acceptance criteria**:
  - Given I am on the home screen, when I press Play, then a new session is created with a 6-node run map (4 fights, 2 `?` rooms, 1 boss)
  - Given the run map is generated, when I view it, then I see the full map with two branch points where left is always a fight and right is always a `?` room
  - Given I am on Tier 1, when the run starts, then enemy HP values are calibrated for 3–5 turn encounters
  - Given a session is created, when the session_start event is generated, then it includes a run_seed that deterministically produces the same map when replayed
- **PRD Requirement**: Core 9
- **Notes**: Run map is generated client-side from tier config + seeded RNG. Seed is included in session_start event for server validation.

### STORY-005: Choose a path at branch points
- **As a** student
- **I want to** choose between a standard fight and a `?` room at each fork
- **So that** I can decide whether to take the harder challenge for bonus stars
- **Acceptance criteria**:
  - Given I reach a branch point, when I see both options, then the left path shows a fight icon and the right shows a mystery icon
  - Given I choose the `?` room, when the encounter starts, then the enemy has 1.4× the HP of a standard fight at the same tier (rounded to nearest integer)
  - Given I choose the standard fight, when the encounter starts, then enemy HP is the standard value for my tier
  - Given I complete either path, when the encounter ends, then I advance to the same next node (paths reconverge)
  - Given I take the `?` room and perform poorly, when the encounter ends, then there is no penalty — I keep whatever stars I earned and the run continues
- **PRD Requirement**: Core 9
- **Notes**: `?` rooms are never required. The safe fight path is always available. No punishment for either choice — DI emphasizes building productive disposition through success experiences.

### STORY-006: Play a card in combat
- **As a** student
- **I want to** select a card and solve its math problem to deal damage
- **So that** I can defeat the enemy and earn stars
- **Acceptance criteria**:
  - Given I have cards in hand and energy available, when I tap a card, then it lifts slightly and a "Play" affordance appears
  - Given I have selected a card, when I tap "Play" (or double-tap the card), then the card animates to center (150ms), background dims to 40%, and the full problem is revealed with a focused text input
  - Given the answer overlay is open, when I type a correct answer on first attempt, then the hero plays a dodge animation (350–400ms), damage is dealt to the enemy, a star is awarded, and energy decrements
  - Given the answer overlay is open, when I type a wrong answer, then the hero plays an ouch animation (≤400ms), the card returns to hand with an amber border, no star is awarded, and the error correction protocol activates
  - Given I have selected a card but not yet tapped "Play", when I tap a different card, then my selection changes to the new card
  - Given the answer overlay is open, when I try to cancel, then cancellation is not available — I must submit an answer
  - Given the timeout period elapses with no keypress activity, when time expires, then the event is classified as won't-do and the card enters error correction
  - Given the timeout period elapses with keypress activity detected, when time expires, then the event is classified as struggle-timeout and the card enters error correction
  - Given the answer overlay is open, when I look for hints, multiple choice, or skip buttons, then none exist
- **PRD Requirement**: Core 10, 15
- **Notes**: No multiple choice, no hints, no skip (DI-2). Keyboard-first input, numeric keypad on mobile. Timeout is 45s default, 60s for Tier 3. No visible timer (DI-6).

### STORY-007: Manage energy and end turn
- **As a** student
- **I want to** see my energy and choose when to end my turn
- **So that** I understand how many cards I can play
- **Acceptance criteria**:
  - Given a new turn starts, when energy resets, then I see 3 filled energy pips
  - Given I play a card (1 energy cost in V1), when it resolves, then one energy pip empties
  - Given I have remaining energy and unplayed cards, when I press End Turn, then my turn ends without forcing me to play all energy
  - Given I have 0 energy remaining, when my last card resolves, then my turn ends automatically
  - Given my turn ends, when the next turn begins, then unplayed cards remain in my hand and new cards are drawn to fill empty slots up to 5
- **PRD Requirement**: Core 10
- **Notes**: Unplayed cards persist across turns. Hand refills empty slots at turn start. Draw fills slots per the priority algorithm.

### STORY-008: Earn and track stars
- **As a** student
- **I want to** see stars accumulate as I answer correctly
- **So that** I have a visible measure of my progress through the run
- **Acceptance criteria**:
  - Given I answer correctly on first attempt in a standard fight, when the answer resolves, then I earn 1 star
  - Given I answer correctly on first attempt in a `?` room, when the answer resolves, then I earn 2 stars
  - Given I answer correctly on first attempt against the boss, when the answer resolves, then I earn 2 stars
  - Given I answer correctly only after error correction (model→test or delayed test step), when the corrected answer resolves, then I earn 0 stars in a standard fight or 1 star in a `?` room
  - Given I am in combat, when I look at the upper-left of the screen, then I see my current star count and the tier unlock threshold (e.g., "★ 23 / 35")
  - Given the star counter is displayed, when animations play, then the star counter is never obscured
- **PRD Requirement**: Core 11
- **Notes**: No HP bar on the hero (DI-7). Stars are the sole player-side consequence model.

### STORY-009: Complete a run and see summary
- **As a** student
- **I want to** always finish my run regardless of how many mistakes I make
- **So that** I never experience a failure state
- **Acceptance criteria**:
  - Given I defeat the boss, when the run ends, then I see a session summary showing stars earned, accuracy breakdown, and improvement since last run
  - Given my stars are below the tier unlock threshold, when the summary displays, then it shows encouragement like "Great run — you earned X stars. Keep going to unlock the next challenge." with no failure language
  - Given both mastery gates are met (rolling accuracy ≥85% AND star threshold met), when the summary displays, then a tier unlock celebration animation plays
  - Given the summary is showing, when I look at all text, then the words "failed," "lost," "defeated," and "game over" never appear anywhere
  - Given I want to continue, when I press the option to start a new run, then a new session begins
  - Given I answered every problem correctly on first attempt, when the summary displays, then a `perfect_dodge` badge is shown
- **PRD Requirement**: Core 9, 11
- **Notes**: DI-7 — no lose state, no run-ending failure, every run completes. The summary is always framed positively.

---

## Epic: DI Pedagogy Engine

### STORY-010: Receive appropriately sequenced problems
- **As a** student
- **I want to** see problems that match my current skill level
- **So that** I'm always practicing what I'm ready for
- **Acceptance criteria**:
  - Given I am on Tier 1, when cards are drawn, then all problems are addition facts with sums ≤10
  - Given I have not mastered Tiers 1 and 2, when cards are drawn, then no missing addend problems (Tier 3) ever appear
  - Given I am on Tier 1, when cards are drawn over the course of a session, then problems with smaller operands appear before larger ones
  - Given I have not individually mastered both addition and subtraction, when cards are drawn, then addition and subtraction problems are never mixed (Tier 6 only)
  - Given I am on any tier, when the generator produces a card, then the problem's operation type corresponds to a valid configuration object with defined min/max operands, tier, and preskill requirements
  - Given my hand has 5 cards, when I examine them, then no two cards have the identical problem (same operands and answer position)
- **PRD Requirement**: Core 4
- **Notes**: DI-5 — preskill gating is absolute. The problem generator must never produce a problem the student hasn't been pedagogically introduced to.

### STORY-011: Experience error correction protocol
- **As a** student who answered incorrectly
- **I want to** see the correct answer and get a chance to retry
- **So that** I learn from my mistake through the DI correction sequence
- **Acceptance criteria**:
  - Given I submit a wrong answer (Model step), when the card fizzles, then the correct answer is displayed on the card for 2 seconds, then the card returns to my hand with an amber border
  - Given a problem is in the Test step, when cards are drawn to fill empty hand slots, then the same problem reappears within 3 card-draw events
  - Given a problem is in the Delayed Test step, when at least 5 card-draw events have passed since the Test step, then the same problem reappears at least once more in the same session
  - Given a problem is in error correction, when I play its card, then it deals full damage regardless of shape matching — no strategic penalty for reattempting
  - Given the error correction protocol is active for a problem, when I review its progress, then no step has been shortened, skipped, or reordered
  - Given I play 1 card per turn, when 1 draw event occurs at next turn start, then the test card appears within 3 such draw events (counted by hand-slot refills, not turns)
- **PRD Requirement**: Core 5
- **Notes**: DI-3 — the three-step protocol is non-negotiable. Draw event counting is per hand-slot refill, not per turn. A student who holds cards still encounters the test card within 3 refill events.

### STORY-012: Experience massed practice on new tier
- **As a** student who just unlocked a new tier
- **I want to** get concentrated practice on the new problem type
- **So that** I build initial fluency before problems are mixed in
- **Acceptance criteria**:
  - Given I just unlocked a new tier, when the massed practice block begins, then I see a minimum of 8 problems of the new type before mixing with other types
  - Given the massed practice block is active, when cards are drawn, then at least 2 of every 5 draws are massed practice cards regardless of other queue pressure
  - Given the massed practice block is active and error correction items exist, when the draw floor forces a massed practice draw, then error correction items are deferred by at most 1 draw event
  - Given the massed practice block is incomplete when a session ends, when my next session starts, then the remaining problems carry over at highest draw priority
- **PRD Requirement**: Core 6
- **Notes**: The draw floor ensures massed practice isn't diluted by error correction queue items. The block must complete within the same session it started (may span encounters).

### STORY-013: Experience distributed practice for retention
- **As a** student who has mastered a skill
- **I want to** occasionally see review problems from mastered tiers
- **So that** I retain what I've learned over time
- **Acceptance criteria**:
  - Given I have mastered a tier, when I play subsequent sessions, then problems from that tier appear at approximately a 1-in-8 maintenance rate
  - Given I haven't played for several days, when I start a new session, then a maximum of 8 overdue SRS items are promoted to the active queue
  - Given I have SRS items overdue by more than 14 days, when the session starts, then those items have their interval reset to 1 day and ease factor reset to 2.5
  - Given overdue SRS items exceed the 8-item cap, when remaining items are deferred, then their `next_due_at` is set to tomorrow (current date + 1 day)
  - Given overdue items are promoted, when they appear during the session, then they are distributed across the session (interleaved at priority 3 in draw algorithm), not front-loaded
- **PRD Requirement**: Core 6
- **Notes**: Distributed practice rate is parameterizable per student based on observed retention. SRS catch-up prevents a "wall of review" after play gaps.

### STORY-014: Progress through mastery gates
- **As a** student building fluency
- **I want to** unlock harder tiers when I demonstrate sustained competence
- **So that** I progress through the curriculum at my own pace
- **Acceptance criteria**:
  - Given my rolling accuracy on the last 20 problems of my current tier is ≥85% AND I met the star threshold in my last completed run, when the boss is defeated, then the next tier unlocks with a celebration animation
  - Given my rolling accuracy is ≥85% but I did not meet the star threshold, when the run ends, then no tier unlocks and I see encouragement to keep building my streak
  - Given I met the star threshold but my rolling accuracy is below 85%, when the run ends, then no tier unlocks — the rolling window is the source of truth
  - Given my accuracy on a previously mastered tier drops below 70% over 10 consecutive problems, when this is detected, then a subtle regression indicator appears in the UI
  - Given the tier unlock is computed client-side, when the server validates on next sync, then the server confirms or corrects the unlock decision
- **PRD Requirement**: Core 7
- **Notes**: DI-4 — compound gate with two independent conditions. Rolling accuracy window is cross-session and pedagogically authoritative. Star threshold serves a game-design function (dramatic moment at run end).

### STORY-015: Have every answer logged for analysis
- **As a** student (and indirectly, a future teacher)
- **I want** every answer I give to be recorded with full context
- **So that** error patterns can be detected and future dashboards have complete data
- **Acceptance criteria**:
  - Given I submit any answer (correct or incorrect), when it is recorded, then the answer log entry includes: problem_id, problem_text, operation_type, tier, operands, answer_position, correct_answer, submitted_answer, is_correct, was_first_attempt, was_timeout, had_input_activity, response_time_ms, room_type, and error_type_inferred (for incorrect answers)
  - Given I submit an incorrect answer, when error classification runs, then it is categorized as: fact error (within ±2 of correct), component error (systematic pattern), strategy error (not close and not systematic), won't-do (timeout with no input activity), or struggle-timeout (timeout with keypress activity)
  - Given I reset my progress, when the reset completes, then a new progress record is created but historical answer log entries are never deleted
  - Given I answer correctly on first attempt, when the log entry is created, then `is_correct` is true and `was_first_attempt` is true
  - Given I answer correctly on a test or delayed-test step, when the log entry is created, then `is_correct` is true and `was_first_attempt` is false
- **PRD Requirement**: Core 8, 14
- **Notes**: The answer log includes correct answers (not just mistakes) for rolling window computation. `was_first_attempt` distinguishes initial accuracy from corrected accuracy.

---

## Epic: Shape Matching & Combat Strategy

### STORY-016: Learn shapes passively in early tiers
- **As a** Tier 1–2 student
- **I want to** see shape icons on my cards without gameplay pressure
- **So that** I become familiar with shapes before they matter strategically
- **Acceptance criteria**:
  - Given I am on Tier 1 or 2, when I look at my cards, then each card displays its shape icon in the top-left corner (triangle right for addition, split circle for missing addend)
  - Given I am on Tier 1 or 2, when I look at the enemy, then no shape pattern badge row is displayed above it
  - Given I am on Tier 1 or 2, when I play any card correctly, then it deals full `damage_on_correct` regardless of shape
  - Given I am on Tier 1 or 2, when I answer correctly, then the full dodge animation always plays (there is no "unmatched" state)
  - Given I am on Tier 1 or 2, when my turn ends, then no enemy attack animation plays
- **PRD Requirement**: Core 12
- **Notes**: Shape matching is dormant, not absent. Visual familiarity builds passively. Shapes differ by silhouette, not just color (accessibility).

### STORY-017: Use shape matching at Tier 3+
- **As a** Tier 3+ student
- **I want to** match my card shapes to the enemy's pattern for full damage
- **So that** I have a strategic layer beyond just solving the math
- **Acceptance criteria**:
  - Given I just reached Tier 3 for the first time, when my first Tier 3 encounter starts, then a one-time tutorial overlay explains shape matching ("The enemy shows shapes — play cards with matching shapes for extra damage!")
  - Given I am in a Tier 3+ encounter, when a turn begins, then the enemy displays a 3-shape pattern above its head
  - Given I play a card whose shape matches an enemy requirement, when the answer is correct on first attempt, then full damage is dealt, a full dodge animation plays, and the matching shape badge dims
  - Given I play a card whose shape does not match any enemy requirement, when the answer is correct, then half damage (rounded down, min 1) is dealt and a step-aside animation plays
  - Given my turn ends with unmatched shapes remaining, when the enemy turn plays, then attack animation intensity scales with unmatched count (0 = none, 1 = glancing, 2–3 = full)
  - Given a card is in the error correction queue (amber border), when I play it, then shape matching is ignored — it always deals full damage
  - Given I have selected a card at Tier 3+, when I see the card's glow state, then a matched card has a warm amber glow and an unmatched card has a cooler blue-grey outline
- **PRD Requirement**: Core 12
- **Notes**: Error correction cards bypass shape matching entirely — DI takes precedence over combat strategy. The draw algorithm's shape satisfaction yields to DI priorities when they conflict.

---

## Epic: Offline Play & Data Sync

### STORY-018: Play without interruption during network drops
- **As a** student on a school Chromebook with unreliable WiFi
- **I want to** keep playing even when the network drops
- **So that** my learning session is never interrupted
- **Acceptance criteria**:
  - Given I am mid-session and the network drops, when I play a card, then the game responds identically to online play (answer resolves within 100ms, animations play, state updates)
  - Given I am offline, when I complete a full run (all encounters including boss), then all game events are persisted in IndexedDB and queued for sync
  - Given the network reconnects, when sync resumes, then queued events drain automatically in chronological order
  - Given I am offline, when I look at the UI, then a subtle sync status indicator shows offline/pending status
  - Given I am offline, when I play multiple complete runs, then all runs are preserved locally and sync when connectivity returns
- **PRD Requirement**: Core 13
- **Notes**: The game must feel identical online and offline. Network is never in the critical path of gameplay. All answer events write to IndexedDB before the next card can be played.

### STORY-019: Sync state reliably on reconnection
- **As a** student who played offline
- **I want** my progress to sync to the server when I'm back online
- **So that** my data is safely stored and validated
- **Acceptance criteria**:
  - Given I have queued events from offline play, when the network reconnects, then a batch POST sends all events in order to `/game/sync`
  - Given the server receives my event batch, when it replays and validates, then it returns `{ last_synced_event_id, corrections?: [...] }`
  - Given the server confirms all events with no corrections, when the response is received, then confirmed events are removed from the local sync queue
  - Given the server detects a discrepancy in mastery computation, when corrections are returned, then the client reconciles its state (e.g., reverts a provisional tier unlock that the server disagrees with)
  - Given the sync request fails (network error, 5xx), when the failure is detected, then the client retries with exponential backoff and the events remain in the queue
- **PRD Requirement**: Core 13
- **Notes**: Server validates by replaying deterministic logic against the run_seed and event history. Discrepancies should be extremely rare in normal play — they indicate tampering or a client bug.

### STORY-020: Reconcile state on login
- **As a** returning student
- **I want** my game to load with the most up-to-date state
- **So that** I pick up exactly where I left off
- **Acceptance criteria**:
  - Given I log in while online, when game state loads, then the server's state payload from `GET /game/state` replaces my local IndexedDB contents — server wins
  - Given I have unsynced events in my local queue when I log in online, when the login sequence runs, then queued events sync to the server before state hydration replaces local data
  - Given I log in while offline (cached session still valid), when auth check fails due to network, then the app loads from IndexedDB and I can play with locally persisted state
  - Given the state hydration payload loads, when I check its size, then it is under 50KB (bounded by 200 answer log entries + fixed-size mastery map + SRS queue)
- **PRD Requirement**: Core 13, 14
- **Notes**: `GET /game/state` is the single reconciliation point. No complex merge logic. The tradeoff: if a student plays offline on Device A then logs into Device B before A syncs, Device A's unsynced progress would be overwritten. For V1 single-device use, this is acceptable.

---

## Epic: Architecture & Engine

### STORY-021: Maintain engine/game separation
- **As a** developer (or agent)
- **I want** the pixi-engine package to be completely independent of the game
- **So that** it can be extracted as a standalone open-source library
- **Acceptance criteria**:
  - Given any file in `packages/pixi-engine`, when I check its imports, then no import references `packages/summon` or any game-specific module
  - Given a CI lint rule for cross-package imports, when any pixi-engine file imports from summon, then CI fails
  - Given the engine's `package.json`, when I check Pixi.js, then it is listed in `peerDependencies` not `dependencies`
  - Given the engine code, when I search for domain terms ("problem", "student", "tier", "mastery", "DI", "math", "card"), then zero matches are found in the engine's public API surface
  - Given the engine's test suite, when I run it in a Node.js environment with a mocked Pixi renderer, then all tests pass without React present
  - Given the AnimationFSM module, when I create an instance, then it accepts generic state names, frame sequences, transitions, and automatic `complete` events — no game-specific behavior
- **PRD Requirement**: Core 17
- **Notes**: AR-1 from GOLDEN.md. The gut-check: would this code make sense in a completely different game — say, a dungeon crawler with no math? If yes, it belongs in the engine. If no, it belongs in summon.

### STORY-022: Meet performance targets
- **As a** student on a mid-tier Chromebook
- **I want** the game to load fast and respond instantly
- **So that** I don't lose focus or classroom time waiting
- **Acceptance criteria**:
  - Given a cold load on a mid-tier Chromebook, when the page loads, then time-to-interactive is under 3 seconds
  - Given I submit an answer, when the response fires, then visual feedback (animation + state update) occurs within 100ms — no server call is in the critical path
  - Given I am in combat, when animations play, then the canvas maintains 60fps
  - Given the initial page load, when assets are requested, then the total bundle is under 1MB gzipped
  - Given the battle starts, when decorative assets are still loading, then the battle screen is functional with skeleton loading states
  - Given I start a session online, when state hydrates, then the payload is under 50KB
- **PRD Requirement**: Core 18
- **Notes**: PF-1 and PF-2 from GOLDEN.md. Code splitting and lazy loading required. CSS transforms for React UI; Pixi ticker for canvas.
