# Learning System: Domain Roadmap

## Responsibility

Moving cards from "new" to "learned": learning sessions for new cards, review sessions for cards in progress, and the mastery score math per game type.

## Structure

```
src/deck/learning-session.service.ts      ← startSession, finishSession
src/deck/review-session.service.ts        ← startSession, startAllCardsSession, finishReviewCard
src/deck/dto/learning-session/            ← start (query), finish (body)
src/deck/dto/review-session/              ← start, start-all (query), finish (body)
src/common/strategies/learning-strategy/  ← ILearningStrategy + 4 strategies + LearningStrategyFactory
src/common/types/learningStrategyType.ts  ← pair_it | guess_it | recall_it | type_it
src/common/config.ts                      ← REVIEW_SESSION_INTERVAL_MILLISECONDS (2 h)
```

## Card lifecycle

| State | Condition |
| --- | --- |
| New | `isNew = true` (default on create) |
| In progress | `isNew = false`, `masteryScore < 100` |
| Needs review | in progress and `lastReviewedAt` older than `REVIEW_SESSION_INTERVAL_MILLISECONDS` |
| Learned | `masteryScore = 100` |

## Endpoints

| Method | Path | Input | Behaviour |
| --- | --- | --- | --- |
| GET | `/deck/start-learning-session` | `deckId, count?` | Up to `count` (default 5) new cards. 404 `No cards to learn` |
| PATCH | `/deck/finish-learning-session` | `cardIds[]` | Sets `isNew = false` for those cards |
| GET | `/deck/start-review-session` | `deckId` | Cards that need review. 404 `No cards to review` |
| GET | `/deck/start-review-all-cards-session` | `deckId` | All non-new cards of the deck |
| PATCH | `/deck/finish-review-card` | `cardId, isCorrectAnswer, typeOfStrategy` | Updates `masteryScore` (and `lastReviewedAt` on correct) |

## Mastery score math (`finishReviewCard`)

| Strategy | Correct weight | Incorrect weight |
| --- | --- | --- |
| `pair_it` | 1 | 0.7 |
| `guess_it` | 2 | 0.5 |
| `recall_it` | 3 | 0.3 |
| `type_it` | 4 | 0.1 |

- Correct answer: `+weight` if the card was due for review (older than the interval), otherwise `+weight / 5`. `lastReviewedAt = now`. Capped at 100.
- Incorrect answer: `-weight`, floored at 0. `lastReviewedAt` is not changed.

## Agent Instructions

- New game type: add a value to `LearningStrategyType`, a strategy class implementing `ILearningStrategy`, register it in `LearningStrategyFactory`. The client sends this string as `typeOfStrategy`.
- "In progress" is counted as `masteryScore > 0` in the `getDecks` SQL but `>= 0` in `getDeck`, so a card that was learned but never answered correctly shows up only in `getDeck`.
- The same "needs review" condition is duplicated in `deck.service.ts` (raw SQL stats and `getDeck`) and `review-session.service.ts`. Change all of them together.
- Client side of this flow: `../lexora_client/src/widgets/learning-deck/` and `src/features/*-game/`.
