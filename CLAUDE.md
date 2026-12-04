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

**Keep README.md up to date (mandatory):** the root `README.md` is the public description of the API. When a change affects something it describes, update the matching section in the same task, before reporting done:

- New, removed or renamed endpoint or module → **API Endpoints** (and **Main Features** if it is a user-visible capability).
- New or changed Prisma model → **Database Structure**.
- Changed limits in `src/common/config.ts` → **Field Length Limits** / **Rate Limiting**; changed learning logic → **Card Learning System**.
- Added, removed or replaced library or tool → **Project Technologies**.
- New, removed or renamed env variable → **Environment Variables** (including the example `.env`).
- New or changed npm scripts, ports, Docker services or top-level folders → **Additional Scripts**, **Available Services**, **Docker**, **Project Structure**.

Internal refactors, private helpers and bug fixes that do not change behaviour do not touch the README. Keep its existing tone and format, and never put Claude-specific instructions in it.

---

## Agents: .claude/agents/

| Agent | When to use |
| --- | --- |
| `planner` | Before any non-trivial feature or fix: researches this repo, the client and the docs, returns a step-by-step plan. Read only. |
| `test-writer` | After changing or adding service or strategy logic: writes or extends Jest unit tests and runs them. |
| `code-reviewer` | After implementation and tests: reviews changed code against `CLAUDE.md` and `docs-claude/`, runs type-check and lint. Reports only, does not edit. |

Typical flow for a feature: `planner` → implement → `test-writer` → `code-reviewer` → fix findings.

**Mandatory before reporting done (every task that changes code):**
1. `test-writer`, if the change adds or changes logic that needs tests (components, hooks, utils, schemas, services). Skip it only when there is genuinely nothing to test (docs, config, pure markup or style tweaks) and say why in the final message.
2. `code-reviewer`, always, on all changed code. When a task touches both repos, review the changes in each repo.
3. Fix the findings, re-run type-check, lint and tests, then report. Only after that write «Готово».

---

## Reporting to the user

- **Signal completion:** when a task is fully finished (code, tests, checks, docs all done, nothing left running), end the final message with the word **«Готово»** on its own line. Never write it in intermediate updates, while background work is still running, or when waiting for the user's answer.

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


### General code rules

- **Optional properties use `prop?: Type`**, not `prop: Type | undefined`. An object parameter whose fields are all optional is itself optional.
- **No `null` as "no value". A value is either present or `undefined`.** This applies to DTOs, service return types, helper results and local variables. Use `prop?: Type`, return `T | undefined`, never `T | null`. Never write `value || undefined`.
  - Prisma returns `null` for empty columns: convert at the boundary when building a response DTO (`avatar: user.avatar ?? undefined`), so the API never sends `null` to the client.
  - The only allowed `null` is where Prisma itself needs it to read or write SQL `NULL`: `where: { parentId: null }`, `data: { folderId: null }`, `parentId: dto.parentFolderId ?? null`. Keep it inside the Prisma call.
  - External libraries that return `null` (ioredis `get`, Passport `validate`, raw SQL aggregates) are converted to `undefined` right where the value enters our code, unless the library contract requires returning `null` back to it.
- **Exhaustive switch:** every `switch` over a union or enum ends with `default: { const _check: never = value; throw new Error(...) }`. Blank line between cases.
- **Guard clauses over nested ternaries** once a branch is more than a trivial one-liner.
- **No cryptic abbreviations:** `deckId`, `folderId`, `cardIds`, never `did`, `fid`, `c` when the meaning is not obvious.
- **JSDoc on every new exported helper, util and non-trivial service method:** one or two sentences plus an `@example` where a call is not obvious.
- **Export only what is imported elsewhere.** Before finishing, grep every new `export` and drop the unused ones.
- **Blank lines group code by purpose,** always a blank line before `return`.
- **No `console.*` in app code** (seed scripts in `src/common/seeds/` are the exception); use Nest's `Logger` when logging is really needed.

### Verification and git

- **Run `npm run type-check` and `npm run lint` after every change** before reporting done. Add or extend `*.spec.ts` tests when changing service logic (mastery math, ownership checks, conflicts).
- **Never touch git staging:** no `git add`, `git mv`, `git rm`, no commits unless the user explicitly asks in that instance. Every change stays unstaged for the user's review.
- **Commits:** no `Co-Authored-By` or Claude attribution trailers in commit messages.

---

## Client

Next.js 15 web app. Local path: `../lexora_client` (both repos sit side by side in `Desktop\Lexora`). GitHub: https://github.com/vaseklllM/lexora_client

- It calls this API only from server actions in `../lexora_client/src/api/<domain>/*.ts` and validates every response with valibot schemas in `../lexora_client/src/api/schemas/`.
- Its own docs: `../lexora_client/CLAUDE.md` and `../lexora_client/docs-claude/`.
- When you change an endpoint, a DTO or an error shape here, find the matching client file and schema and say what must change there.
