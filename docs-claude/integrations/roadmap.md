# Integrations (Vertex AI, Google TTS): Domain Roadmap

## Responsibility

External Google services: AI filling of card fields (Gemini via Vertex AI) and pronunciation audio (Cloud Text-to-Speech). Both are optional for local development.

## Structure

```
src/vertex/vertex.ts          ← VertexProvider: reads the service account JSON, generate<T>({ prompt, responseSchema, model })
src/ai/ai.controller.ts       ← GET /ai/fill-card-data
src/ai/ai.service.ts          ← builds the prompt + JSON response schema, maps result to FillCardDataResponseDto
src/tts/tts.service.ts        ← synthesizeText → public/tts/<sha256>.mp3, deleteSoundUrl
src/card/card.service.ts      ← generateSoundUrls / deleteUnuseSoundUrls (callers of TtsService)
src/common/seeds/init-languages/loadGoogleVoices.ts ← voice list for the language seed
```

## Endpoints

| Method | Path | Auth | Input | Output |
| --- | --- | --- | --- | --- |
| GET | `/ai/fill-card-data` | yes | query `deckId, textInKnownLanguage?, textInLearningLanguage?` | `textInKnownLanguage, textInLearningLanguage, descriptionInKnownLanguage, descriptionInLearningLanguage, cefr` |
| GET | `/public/tts/<file>.mp3` | no | | static audio file |

## Key Files

- `vertex/vertex.ts`: `GOOGLE_VERTEX_AI_JSON_PATH` (service account key, project id is read from it) and `GOOGLE_VERTEX_AI_JSON_PATH_REGION` (default `europe-west4`). Default model `gemini-2.5-flash`, structured JSON output. If the key file is missing it logs a warning and `generate` throws `Vertex AI is not configured`, the app still starts.
- `ai/ai.service.ts`: uses the deck's two languages to ask Gemini for term, translations, example, example translation and CEFR level, then maps them to card fields.
- `tts/tts.service.ts`: file name = sha256 of `text-languageCode-gender-voiceName`, so identical requests reuse the file. `Card.soundUrls` stores only file names, not full URLs. Speaking rate 0.8, MP3.
- `common/seeds/init-languages/`: `seed.ts` inserts all languages from `list.json`. With `GOOGLE_API` it attaches up to two voices per gender (`getVoiceQuality` picks best and normal quality) and skips languages with no voices; without `GOOGLE_API` it inserts every language with empty voice arrays.

## Running locally without Google keys

- Leave `GOOGLE_API`, `GOOGLE_CLIENT_ID` empty and do not add `keys/lexora-vertex-ai.json`.
- Result: AI fill returns an error, cards are created without audio (empty voice arrays skip TTS), Google sign-in is unavailable. Everything else works.

## Agent Instructions

- Never call Google APIs from controllers; go through `VertexProvider` / `TtsService`.
- If you change the AI response fields, update `FillCardDataResponseDto` and the client schema in `../lexora_client/src/api/ai/fill-card-data.ts`.
- TTS failures throw and fail card create/update. Keep that in mind when adding retries or making audio optional.
