# Project Roadmap: Lexora API (monolith)

> Agent navigation index. Start here, then open the domain roadmap you need.

---

## Stack

| Dimension | Value |
| --- | --- |
| Language | TypeScript 5.9 |
| Framework | NestJS 11 (Express adapter) |
| Database | PostgreSQL 16 via Prisma 6 (`prisma/schema.prisma`) |
| Cache / sessions | Redis 7: `ioredis` for JWT blacklist, `@nestjs/cache-manager` for in-memory response cache |
| Auth | Passport local + JWT strategies, Argon2 password hashing, Google ID token verification (`google-auth-library`) |
| Validation | `class-validator` + `class-transformer`, global `ValidationPipe` |
| Docs | `@nestjs/swagger`, UI at `/api` |
| Rate limiting | `@nestjs/throttler` with a custom guard |
| AI | Google Vertex AI, Gemini 2.5 (`@google-cloud/vertexai`) |
| Speech | Google Cloud Text-to-Speech REST API |
| Tests | Jest (unit `*.spec.ts`, e2e in `test/`) |
| Infra | `docker-compose.yml`: Postgres, Redis, pgAdmin |

---

## Repository Structure

```
.
├── docker-compose.yml        ← db (5433), redis (6379), pgadmin (5050); reads POSTGRES_* from .env
├── .env / .env.example       ← DATABASE_URL, REDIS_*, JWT_*, PASSWORD_SECRET, GOOGLE_*, PORT
├── prisma/
│   ├── schema.prisma         ← all models (see database/roadmap.md)
│   └── migrations/
├── public/tts/               ← generated mp3 files (folder created on first TTS write), served at /public/tts/*
├── keys/                     ← Vertex AI service account JSON (not in git)
├── test/                     ← e2e tests
└── src/
    ├── main.ts               ← bootstrap: static /public, morgan, global ValidationPipe, Swagger, listen
    ├── app.module.ts         ← imports all modules, global CustomThrottlerGuard
    ├── auth/                 ← register, login, google, refresh, logout, me; guards, strategies, decorators
    ├── folder/               ← nested folders (self relation), breadcrumbs
    ├── deck/                 ← decks + learning-session.service.ts + review-session.service.ts
    ├── card/                 ← cards, TTS sound generation and cleanup
    ├── dashboard/            ← root folders + root decks for the home page
    ├── languages/            ← language list (cached), user's languages
    ├── settings/             ← user interface language
    ├── ai/                   ← fill-card-data via Vertex AI
    ├── vertex/               ← VertexProvider wrapper around VertexAI SDK
    ├── tts/                  ← TtsService: synthesize mp3, delete files
    ├── redis/                ← RedisService: JWT logout / refresh keys
    ├── database/             ← DatabaseService (PrismaClient)
    └── common/
        ├── config.ts         ← limits and timings (single source of truth)
        ├── decorators/       ← @Auth(), @ValidateResponse()
        ├── guards/           ← CustomThrottlerGuard (custom 429 message)
        ├── interceptors/     ← ResponseValidationInterceptor
        ├── strategies/learning-strategy/  ← mastery weights per game type
        ├── types/            ← LearningStrategyType enum
        └── seeds/            ← npm run seed: languages from list.json (+ Google voices)
```

---

## Modules Index

| Module | Route prefix | Roadmap |
| --- | --- | --- |
| auth | `/auth` | [auth/roadmap.md](auth/roadmap.md) |
| folder, deck, card, dashboard, languages, settings | `/folder`, `/deck`, `/card`, `/dashboard`, `/languages`, `/settings` | [content/roadmap.md](content/roadmap.md) |
| deck sessions (learning, review) | `/deck/start-*`, `/deck/finish-*` | [learning/roadmap.md](learning/roadmap.md) |
| ai, vertex, tts | `/ai`, `/public/tts/*` | [integrations/roadmap.md](integrations/roadmap.md) |
| database, prisma, seeds | none | [database/roadmap.md](database/roadmap.md) |

---

## Cross-Cutting Concerns

- **Validation:** global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`. Unknown body fields are rejected with 400.
- **Error format (400):** `{ statusCode: 400, error: 'Bad Request', message: string[], errors: { [field]: string[] } }`. Nested fields use dot paths. Other errors are standard Nest exceptions (`{ statusCode, error, message }`).
- **Auth:** `@Auth()` = `JwtAuthGuard` + Swagger bearer. `@CurrentUser()` returns the full `User` row plus `accessToken` and `jwt: { id (jwtId), iat, exp }` (built in `JwtStrategy.validate`).
- **Rate limiting:** global throttler, `short` 20 req / 1 s and `long` 100 req / 60 s. Login and register: 5 req / 30 s. Exceeding returns 429 with `'Too many requests. Please try again later.'`
- **Caching:** `GET /languages/all` is cached in memory for 24 h by cache-manager. User data is never cached.
- **Static files:** `main.ts` serves `public/` at `/public`, used for TTS audio.
- **Logging:** `morgan('dev')` request log.

---

## Main Data Models

`User` 1:N `Account` (credentials / google), `Folder` (self-nested), `Deck`, `Card`. `Deck` has two `Language` relations: what I know, what I learn. `Card` belongs to a `Deck` and a `User`, tracks `masteryScore` (0 to 100), `isNew`, `lastReviewedAt`, `soundUrls`, `cefr`. Full detail in [database/roadmap.md](database/roadmap.md).

---

## Entry Points & Commands

- `src/main.ts`: app bootstrap. `src/app.module.ts`: module graph.
- Local URLs: API `http://localhost:4000`, Swagger `http://localhost:4000/api`, JSON spec `/api-json`, pgAdmin `http://localhost:5050`.
- Required env for local dev: `DATABASE_URL`, `POSTGRES_DB/USER/PASSWORD`, `REDIS_HOST/PORT`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `PASSWORD_SECRET`. Google keys are optional locally (see [integrations/roadmap.md](integrations/roadmap.md)).

---

## Agent Navigation Guide

| Task | Start in |
| --- | --- |
| Add an endpoint to an existing domain | `src/<domain>/<domain>.controller.ts` + `dto/`, then the service |
| Add a new domain | create `src/<domain>/` module, register in `app.module.ts`, add a roadmap section |
| Change a model | `prisma/schema.prisma` → `npx prisma migrate dev` → update DTOs and services |
| Change mastery / review rules | `src/common/strategies/learning-strategy/`, `src/deck/review-session.service.ts`, `src/common/config.ts` |
| Change auth or tokens | `src/auth/auth.service.ts`, `src/auth/strategies/`, `src/redis/redis.service.ts` |
| Change limits (name length etc.) | `src/common/config.ts` (and the client's `src/shared/config/config.ts`) |

---

## Conventions Worth Knowing

- DTO files: `<action>.dto.ts` for input, `<action>-response.dto.ts` for output, both in the module's `dto/`.
- Delete endpoints that remove a tree (folder, deck) collect `soundUrls` first and call `CardService.deleteUnuseSoundUrls` after the transaction.
- Imports use the `src/...` absolute path (e.g. `import { DatabaseService } from 'src/database/database.service'`).
