# TESTING.md

## Test Commands

```bash
# Run all unit/integration tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests for a specific package
pnpm --filter @pixi-engine/core test
pnpm --filter summon test

# Run tests for a specific file
pnpm test -- src/engine/problem-generator.test.ts

# Run with coverage
pnpm test:coverage

# Run E2E tests
pnpm test:e2e

# Run E2E tests with UI
pnpm test:e2e -- --ui
```

## Strategy

### Unit Tests (Vitest)

**Engine logic (highest priority):** Problem generator, error correction state machine, mastery computation, SRS scheduler, draw priority algorithm, combat logic, tier configuration validation. These are pure TypeScript functions — no mocking needed. Deterministic by design.

**Coverage targets:**
- Problem generator: ≥90% line coverage
- Error correction state machine: 100% line coverage (all transitions)
- Mastery computation: ≥90% line coverage
- Draw priority algorithm: ≥90% line coverage

**Server logic:** Auth middleware (mocked Google token verification), route handlers (mocked database), validation engine (same deterministic logic as client — shared tests where possible).

**Pixi engine:** AnimationFSM tested with mocked Pixi renderer in Node.js. No browser required.

### Integration Tests (Vitest)

**Server API routes:** Fastify's `inject()` method for request/response testing against a test database. Tests cover auth flow, state hydration, batch sync with validation, rate limiting.

**IndexedDB + Sync Queue:** Tests against `fake-indexeddb` for local persistence behavior, queue ordering, and durability guarantees.

### E2E Tests (Playwright)

**Full card-play flow:** Auth → home → start run → play cards → answer problems → error correction sequence → run completion → session summary.

**Auth flow:** Google Sign-In mock → onboarding → returning user session.

**Offline scenarios:** Network drop mid-session → continue playing → reconnect → sync validation.

**Performance assertions:** TTI < 3s, answer response < 100ms (Playwright's `page.evaluate` for timing).

## Coverage Targets

| Scope | Target |
|---|---|
| `src/engine/` (game engine) | ≥90% line coverage |
| `src/engine/error-correction.ts` | 100% line coverage |
| `src/server/` (API server) | ≥80% line coverage |
| `src/client/` (React UI) | ≥60% line coverage |
| `packages/pixi-engine/` | ≥80% line coverage |
| **Overall** | ≥80% line coverage |

## Conventions

### File Structure

Tests live alongside source files with `.test.ts` suffix:
```
src/engine/problem-generator.ts
src/engine/problem-generator.test.ts
src/engine/error-correction.ts
src/engine/error-correction.test.ts
```

E2E tests live in a top-level directory:
```
packages/summon/e2e/
  auth.spec.ts
  card-play.spec.ts
  offline-sync.spec.ts
  performance.spec.ts
```

### Naming

Test names describe behavior, not implementation:
```typescript
test('rejects_card_play_when_preskill_tier_not_mastered', () => { ... })
test('error_correction_model_step_shows_answer_for_2_seconds', () => { ... })
test('tier_unlock_requires_both_accuracy_and_star_threshold', () => { ... })
```

### Fixtures and Factories

- `src/test-utils/factories.ts` — factory functions for creating test data (students, sessions, answer logs, tier configs)
- `src/test-utils/builders.ts` — builder pattern for complex state objects (learning state snapshots)
- No shared mutable state between tests

### Mocking Rules

- **Mock at boundaries only:** Network calls, IndexedDB, Redis, PostgreSQL, Google token verification, `Date.now()` / timers
- **Never mock the thing under test**
- **Never mock game engine internals** — they are pure functions, test them directly
- **Use `fake-indexeddb`** for IndexedDB tests
- **Use Fastify's `inject()`** instead of HTTP mocking for server tests
- **Use `vi.useFakeTimers()`** for time-dependent tests (SRS scheduling, session expiry, animation timing)

### Flaky Test Policy

- No `setTimeout` or `sleep` in tests
- No order-dependent tests
- No shared state between test files
- If a test fails intermittently, fix or delete it — never skip and move on
