# NCBPL — Single-League Cricket Management Platform (MVP)

Production-grade full-stack cricket league operations platform built as a **Next.js App Router modular monolith** with custom Node.js + Socket.IO real-time runtime, Redis caching/PubSub adapter, MongoDB replica-set ACID transactions, Auth.js v5 RBAC, and Cloudinary signed uploads.

## Core Modules Implemented

- **Auth & RBAC (9 Roles)**: `SUPER_ADMIN`, `LEAGUE_ADMIN`, `TOURNAMENT_MANAGER`, `AUCTIONEER`, `AUCTION_OPERATOR`, `TEAM_MANAGER`, `SCORER`, `STATISTICIAN`, `VIEWER` — Auth.js v5 JWT/session versioning (`sessionVersion`) with `logout-all`, password reset tokens, and RBAC guards on every route & service.
- **League, Teams, Venues & Players**: Single-league profile/settings, franchise budgets & purse tracking, duplicate-prevented player records, Cloudinary signed uploads, registration approval workflow.
- **Live Player Auction Engine**: Configurable categories, slab bid increments, dynamic minimum squad purse reserve calculation, MongoDB ACID-transactional bid placement & hammer (`SOLD` / `UNSOLD` / `WITHDRAWN`), atomic timer extensions, undo/manual correction, and live Socket.IO + Redis Pub/Sub broadcast room.
- **Tournaments, Fixtures & Matches**: Round-robin, League + Knockout, Single Elimination fixture generation, venue allocation, Playing XI roster verification, and toss recording.
- **Event-Sourced Live Cricket Scoring Engine**: Deterministic innings replay (`replayInnings`) from non-voided `Delivery` + `MatchEvent` logs supporting extras (`WIDE`, `NO_BALL` with Free Hit state, `BYE`, `LEG_BYE`, `PENALTY`), wickets, strike rotation, partnerships, Fall of Wickets, over chips, one-click undo/void correction, and automatic Points Table (NRR) & Player/Team Statistics recomputation.
- **Public Portal (Free Viewing)**: Home Hub, League Info, Teams & Squads, Players & Career Stats, Live Auction Viewer, Tournaments & Points Tables, Live Match Center (real-time Socket.IO scorecard), and Batting/Bowling/Team Leaderboards.

## Technology Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui (Radix), Framer Motion, Lucide React
- **State & Validation**: TanStack Query, React Hook Form, Zod
- **Database & Cache**: MongoDB 7 (Replica Set `rs0` for multi-document ACID transactions via Mongoose), Redis 7 (`ioredis` caching + `@socket.io/redis-adapter`)
- **Real-Time**: Socket.IO integrated via custom Node.js HTTP server (`server.ts`)
- **Media & Observability**: Cloudinary signed direct uploads, Pino structured logging, centralized `AppError` taxonomy, AuditLog trail
- **DX & CI**: ESLint, Prettier, Husky (`pre-commit`, `commit-msg`), lint-staged, Commitlint, GitHub Actions, Docker + Docker Compose, Vitest unit specs

## Architecture Note: Socket.IO + Next.js

Because standard serverless Next.js deployments cannot hold stateful long-lived WebSocket connections and horizontal Redis-backed Socket.IO rooms inside stateless route lambdas, NCBPL boots Next.js through `server.ts` on Node.js (`npm run dev` / `npm run start`). This keeps a single deployable container while allowing horizontal scaling via `@socket.io/redis-adapter` + Redis Pub/Sub.

## Local Setup & Environment Variables

1. Copy `.env.example` to `.env` and configure your credentials:
   - `AUTH_SECRET` (generate via `openssl rand -base64 32`)
   - `MONGODB_URI` (must connect to a replica set for transactions, e.g. `mongodb://127.0.0.1:27017/ncbplatform?replicaSet=rs0`)
   - `REDIS_URL` (e.g. `redis://127.0.0.1:6379`)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `SEED_SUPER_ADMIN_NAME`, `SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD`

2. Start MongoDB (`rs0`) + Redis via Docker Compose:

```bash
docker compose up -d mongo redis
```

3. Install dependencies, initialize database indexes, and seed initial league + admin user:

```bash
npm install
npm run migrate:indexes
npm run seed
```

4. Start the unified Next.js + Socket.IO server:

```bash
npm run dev
```

## Verification & Testing Commands

```bash
npm run typecheck      # TypeScript strict validation
npm run lint           # ESLint (Next.js + React Hooks)
npm run format:check   # Prettier check
npm run build          # Next.js production build
npm run test           # Vitest unit tests (cricket-engine & auction-rules)
```

> **Note**: Test execution (`npm run test` and full end-to-end verification against MongoDB/Redis/Cloudinary) is staged and ready to execute once runtime credentials are supplied in `.env`.
