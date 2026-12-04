# Content (folders, decks, cards, dashboard, languages, settings): Domain Roadmap

## Responsibility

CRUD for the user's own learning material: nested folders, decks inside folders (or at root), cards inside decks. Also the dashboard view, the language list and the user's interface language.

## Structure

```
src/
├── folder/      ← folder.controller.ts, folder.service.ts (getFolders, getFolder, breadcrumbs, create, rename, move, delete), folder.service.spec.ts (unit tests for move)
├── deck/        ← deck.controller.ts, deck.service.ts (getDecks with stats, getDeck, create, rename, delete, move)
│                  + learning-session.service.ts, review-session.service.ts (see learning/roadmap.md)
├── card/        ← card.controller.ts, card.service.ts (get, create, update, delete, sound urls)
├── dashboard/   ← dashboard.service.ts: root folders + root decks
├── languages/   ← languages.service.ts: all (cached 24 h), my
└── settings/    ← settings.service.ts: set interface language
```

## Endpoints

All require `@Auth()` except `GET /languages/all`.

| Method | Path | Body / params | Notes |
| --- | --- | --- | --- |
| GET | `/dashboard` | none | `{ childFolders, childDecks }` at root level |
| POST | `/folder/create` | `name, parentFolderId?` | 409 if a sibling folder has the same name |
| PATCH | `/folder/rename` | `id, name` | 409 on sibling name conflict |
| PATCH | `/folder/move` | `folderId, toFolderId?` | No `toFolderId` = move to root. 404 for unknown folder or target, 400 (`errors.toFolderId`) when the target is the folder itself or its descendant, 409 on name conflict in the target. Runs in a Serializable transaction so concurrent moves cannot create a parent cycle |
| DELETE | `/folder/delete` | `id` | Cascades to child folders, decks, cards; cleans sound files |
| GET | `/folder/:id` | | Folder + `breadcrumbs` + `childFolders` + `childDecks` |
| POST | `/deck/create` | `name, languageWhatIKnowCode, languageWhatILearnCode, folderId?` | 404 for unknown folder or language code, 409 on name conflict in the same folder |
| PATCH | `/deck/rename` | `deckId, name` | |
| PATCH | `/deck/move` | `deckId, toFolderId?` | No `toFolderId` = move to root. Checks name conflict in target |
| DELETE | `/deck/delete` | `deckId` | Cleans sound files of its cards |
| GET | `/deck/:id` | | Deck with stats, `cards`, `foldersBreadcrumbs` |
| POST | `/card/create` | `deckId, textInKnownLanguage, textInLearningLanguage, descriptionIn*?, cefr` | Generates TTS audio |
| PUT | `/card/update` | `cardId` + same fields | Regenerates audio only if `textInLearningLanguage` changed |
| GET | `/card/:id` | | |
| DELETE | `/card/:id` | | Deletes its audio files if no other card uses them |
| GET | `/languages/all` | | Public, cached 24 h |
| GET | `/languages/my` | | `{ languagesWhatIKnow, languagesWhatILearn }` derived from the user's decks (+ interface language) |
| PATCH | `/settings/set-language` | `languageCode` | Sets `User.languageCode` |

## Key Files

- `deck.service.ts › getDecks`: raw SQL (`$queryRaw`) aggregate per deck, mapped to `numberOfCards`, `numberOfNewCards`, `numberOfCardsInProgress`, `numberOfCardsNeedToReview`, `numberOfCardsLearned`, `masteryScore` (average, floored). Used by dashboard and folder views. Gotcha: the `languageWhatILearnGoogleTtsVoice*` columns in this query are selected from the known-language join (`l_k`).
- `deck.service.ts › getDeck`: same stats computed in JS from the loaded cards, plus the card list.
- `folder.service.ts › getFolderBreadcrumbs`: walks `parentId` up to the root.
- `card.service.ts › generateSoundUrls`: one female and one male voice from the deck's learning `Language` (`googleTtsVoice*Name`, best quality first). Empty voice arrays = no audio.
- `card.service.ts › deleteUnuseSoundUrls`: removes mp3 files from `public/tts` that no other card references.
- Limits: `MAX_FOLDER_NAME_LENGTH`, `MAX_DECK_NAME_LENGTH`, `MAX_CARD_WORD_LENGTH`, `MAX_CARD_DESCRIPTION_LENGTH` in `src/common/config.ts`.

## Cross-Domain Links

- Card audio: [integrations/roadmap.md](../integrations/roadmap.md).
- Card progress fields (`isNew`, `masteryScore`, `lastReviewedAt`): [learning/roadmap.md](../learning/roadmap.md).
- Client: `../lexora_client/src/api/{folder,deck,card,dashboard,languages,settings}/`.

## Agent Instructions

- Every lookup uses `findFirst({ where: { id, userId } })`, never `findUnique({ id })` alone.
- Name uniqueness is per parent (folder siblings, decks in the same folder) and enforced in services, not in the database.
- When deleting anything that owns cards, collect `soundUrls` inside the transaction and call `deleteUnuseSoundUrls` after it commits.
