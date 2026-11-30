# Lexora API (monolith)

Backend for **Lexora**, a flashcard language learning app: users, folders, decks, cards, learning and review sessions, AI card filling and text-to-speech.

**Stack:** NestJS 11 · TypeScript 5.9 · Prisma 6 + PostgreSQL 16 · Redis 7 (ioredis + cache-manager) · Passport (local + JWT) · Argon2 · class-validator · Swagger · Google Vertex AI (Gemini) · Google Cloud TTS · Jest

---

## Commands

| Purpose | Command |
| --- | --- |
| Dev server | `npm run dev` (port 4000, Swagger at `/api`) |
| Infra | `docker compose up -d` (Postgres `localhost:5433`, Redis `6379`, pgAdmin `5050`) |
| Prisma client | `npx prisma generate` |
| New migration | `npx prisma migrate dev --name <name>` |
| Seed languages | `npm run seed` |
| Type-check | `npm run type-check` |
| Lint | `npm run lint` |
| Tests | `npm run test` / `npm run test:e2e` |

In VS Code, `.vscode/tasks.json` runs `docker compose up -d` and `npm run dev` automatically when the folder opens.

---

## Project documentation: docs-claude/

All detailed project docs live in `docs-claude/`. Read the relevant file before starting any task.

| File | When to read |
| --- | --- |
| [`docs-claude/roadmap.md`](docs-claude/roadmap.md) | **Start here always.** Repo structure, modules index, cross-cutting concerns (validation, errors, auth guard, throttling, caching), entry points, conventions. |
| [`docs-claude/database/roadmap.md`](docs-claude/database/roadmap.md) | Prisma models and relations, enums, cascade rules, migrations, seeding. |
| [`docs-claude/auth/roadmap.md`](docs-claude/auth/roadmap.md) | Register, login, Google OAuth, JWT access/refresh tokens, Redis blacklist, `@Auth()` / `@CurrentUser()`. |
| [`docs-claude/content/roadmap.md`](docs-claude/content/roadmap.md) | Folders, decks, cards, dashboard, languages, settings: endpoints, ownership checks, name conflicts, deck statistics. |
| [`docs-claude/learning/roadmap.md`](docs-claude/learning/roadmap.md) | Learning and review sessions, mastery score math, learning strategies (`pair_it`, `guess_it`, `recall_it`, `type_it`). |
| [`docs-claude/integrations/roadmap.md`](docs-claude/integrations/roadmap.md) | Vertex AI card filling, Google TTS audio generation and cleanup, running locally without Google keys. |

**Keep docs-claude up to date (mandatory):** every time you add or change a module, endpoint, DTO, Prisma model or core flow, update the matching `docs-claude/` file before reporting done.

- New endpoint → the domain roadmap that owns the controller (Endpoints table).
- New or changed Prisma model → `docs-claude/database/roadmap.md`.
- New module → `docs-claude/roadmap.md` (Repository Structure + Modules Index) and a domain roadmap.
- Changed request/response shape → also tell the user the client needs updating (see "Client" below).

**Keep entries short.** 1 to 3 sentences per item: what it is, who uses it, one non-obvious gotcha. Describe the current state only, no change history or debugging stories.

---

## Critical conventions

- **One module per domain** in `src/<domain>/`: `<domain>.controller.ts`, `<domain>.service.ts`, `<domain>.module.ts`, `dto/`.
- **Every request and response has a DTO class** with `class-validator` rules and `@ApiProperty` docs. Response DTOs are named `*-response.dto.ts`.
- **Protected routes use `@Auth()`** (`src/common/decorators/auth.ts`) and read the user with `@CurrentUser()`.
- **Always scope Prisma queries by `userId`.** Missing or foreign rows → `NotFoundException`; duplicate names → `ConflictException`.
- **Multi-step writes go in `databaseService.$transaction`.**
- **Limits and timings live in `src/common/config.ts`** (name lengths, token lifetimes, review interval), never inline. The client mirrors some of them in `src/shared/config/config.ts`.
- **Validation errors keep the shape** `{ statusCode, error, message: string[], errors: { field: string[] } }`. The client maps `errors` to form fields, so do not change it.
- **Pre-commit** (husky + lint-staged) runs prettier and eslint with `--max-warnings 0`.

---

## Client

Next.js 15 web app. Local path: `../lexora_client` (both repos sit side by side in `Desktop\Lexora`). GitHub: https://github.com/vaseklllM/lexora_client

- It calls this API only from server actions in `../lexora_client/src/api/<domain>/*.ts` and validates every response with valibot schemas in `../lexora_client/src/api/schemas/`.
- Its own docs: `../lexora_client/CLAUDE.md` and `../lexora_client/docs-claude/`.
- When you change an endpoint, a DTO or an error shape here, find the matching client file and schema and say what must change there.
