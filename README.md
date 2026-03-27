# Math Spire

A math-combat RPG where kids practice arithmetic by battling enemies on branching dungeon maps. Built with React, Pixi.js, and Fastify.

## Quick Start

**Prerequisites:** Node.js 18+, pnpm 9+, Docker

```bash
# Install dependencies
pnpm install

# Start PostgreSQL + Redis, run migrations, launch dev servers
pnpm start
```

This starts:
- **Client** (Vite) at http://localhost:5173
- **API** (Fastify) at http://localhost:3001

### Run individually

```bash
pnpm db:up          # Start PostgreSQL 16 + Redis 7 via Docker
pnpm db:migrate     # Run Drizzle migrations
pnpm dev            # Vite dev server (client)
pnpm dev:server     # Fastify dev server (API)
```

### Test and lint

```bash
pnpm test           # Run all Vitest tests
pnpm lint           # Biome check (lint + format)
pnpm lint:fix       # Auto-fix lint issues
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Client | React 18 + Vite 6 |
| Rendering | Pixi.js 8 + GSAP |
| State | Zustand 5 |
| Server | Fastify 5 |
| Database | PostgreSQL 16 (Drizzle ORM) |
| Cache | Redis 7 (ioredis) |
| Auth | Google Sign-In + JWT |
| Test | Vitest + Playwright |
| Lint | Biome |

## Project Structure

```
summon/
├── packages/
│   ├── summon/          # Main game package
│   │   ├── src/
│   │   │   ├── client/  # React SPA (pages, components, state, audio)
│   │   │   ├── server/  # Fastify API (routes, plugins, db)
│   │   │   ├── engine/  # Game logic (combat, mastery, problem generation)
│   │   │   └── shared/  # Types, schemas, enums
│   │   ├── public/      # Sprites, audio assets
│   │   └── e2e/         # Playwright tests
│   └── pixi-engine/     # @pixi-engine/core — framework-agnostic rendering
├── docs/                # Architecture, implementation tracking, decisions
├── docker-compose.yml   # PostgreSQL 16 + Redis 7
└── biome.json           # Linter/formatter config
```

## Environment

Docker is required for local development. Default env vars are configured for local dev — see `packages/summon/.env.example` for the full list.

| Variable | Default |
|----------|---------|
| `DATABASE_URL` | `postgres://summon:summon_dev@localhost:5433/summon` |
| `PORT` | `3001` |

Note: PostgreSQL runs on port **5433** (not the default 5432).
