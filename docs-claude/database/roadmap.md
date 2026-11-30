# Database (Prisma): Domain Roadmap

## Responsibility

PostgreSQL schema, migrations, the Prisma client service and initial data.

## Structure

```
prisma/schema.prisma            ← single schema file
prisma/migrations/              ← committed migrations
src/database/database.service.ts ← DatabaseService extends PrismaClient, connects on module init
src/database/database.module.ts
src/common/seeds/               ← npm run seed (languages)
docker-compose.yml              ← postgres:16 on localhost:5433, pgAdmin on localhost:5050
```

## Models

| Model | Key fields | Relations / rules |
| --- | --- | --- |
| `User` | `id` uuid, `email` unique, `name`, `avatar?`, `languageCode` (default `en-US`) | has `accounts`, `folders`, `decks`, `cards`; `language` = interface language |
| `Account` | `provider` (`google` / `credentials`), `type` (`oauth` / `credentials`), `providerAccountId?`, `passwordHash?` | `@@unique([provider, providerAccountId])`; cascade on user delete |
| `Language` | `code` PK (e.g. `en-US`), `name`, `nativeName`, `iconSymbol`, `googleTtsVoiceFemaleName[]`, `googleTtsVoiceMaleName[]` | used by decks (known / learning) and users |
| `Folder` | `name`, `parentId?` | self relation `FolderHierarchy`; cascade deletes children and their decks |
| `Deck` | `name`, `folderId?`, `languageWhatIKnowCode`, `languageWhatILearnCode` | `folderId = null` means root; cascade on folder / user delete |
| `Card` | `textInKnownLanguage`, `textInLearningLanguage`, `descriptionIn*?`, `masteryScore` float (default 0), `isNew` (default true), `lastReviewedAt`, `soundUrls[]`, `cefr` | cascade on deck / user delete |

Enums: `AccountProvider`, `AccountType`, `Cefr` (`A1`..`C2`).

## Main Flows

- Change schema → `npx prisma migrate dev --name <name>` → `npx prisma generate` (the dev server picks up the new client on restart).
- Fresh database → `npx prisma migrate deploy` → `npm run seed`. Without languages no deck can be created.
- Connection: `DATABASE_URL` in `.env`; container credentials come from `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` in the same `.env`.

## Agent Instructions

- Uniqueness of folder and deck names is not a DB constraint; services check it (see [content/roadmap.md](../content/roadmap.md)).
- `Card.userId` duplicates `Deck.userId` on purpose, so card queries can be scoped by user without a join. Keep it in sync on create.
- Prisma 7 is available but not adopted yet: it moves config out of `package.json#prisma` into `prisma.config.ts`.
