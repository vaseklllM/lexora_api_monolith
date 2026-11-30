# Auth: Domain Roadmap

## Responsibility

User registration and login (email/password and Google), JWT access and refresh tokens, logout via a Redis blacklist, and the `@Auth()` / `@CurrentUser()` building blocks every protected controller uses.

## Structure

```
src/auth/
├── auth.controller.ts        ← /auth/* endpoints
├── auth.service.ts           ← register, login, googleLogin, logout, refresh, me, generateTokens
├── auth.module.ts
├── decorators/current-user.decorator.ts   ← @CurrentUser(), JwtPayload, ICurrentUser types
├── guards/
│   ├── jwt-auth.guard.ts     ← used by @Auth()
│   └── local-auth.guard.ts   ← used by POST /auth/login
├── strategies/
│   ├── local.strategy.ts     ← email + password, argon2.verify with PASSWORD_SECRET
│   └── jwt.strategy.ts       ← verifies access token, rejects blacklisted jwtId, loads User
├── validators/match-passwords.validator.ts ← password === confirmPassword
└── dto/                      ← login, register, google-login, refresh, jwt-token, user, *-response
src/redis/redis.service.ts    ← setJwtLogout / getJwtLogout / setJwtRefresh / getJwtRefresh
src/common/decorators/auth.ts ← @Auth() = UseGuards(JwtAuthGuard) + ApiBearerAuth()
```

## Endpoints

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | no | 5 req / 30 s. Body: `email, name, password, confirmPassword`. 409 if email exists. Returns tokens + user |
| POST | `/auth/login` | no | 5 req / 30 s. `LocalAuthGuard` checks credentials. Returns tokens + user |
| POST | `/auth/google` | no | Body: `email, name, accountId, idToken`. Verifies the Google ID token with `GOOGLE_CLIENT_ID` |
| POST | `/auth/refresh` | no | Body: `refreshToken`. Returns a new token pair |
| POST | `/auth/logout` | yes | Blacklists the current `jwtId` |
| GET | `/auth/me` | yes | Current user + interface language |

## Key Files

- `auth.service.ts › generateTokens`: payload `{ sub: userId, jwtId: uuid }`. Access token signed with `JWT_SECRET` for `JWT_TOKEN_LIFETIME_MINUTES`, refresh token with `JWT_REFRESH_SECRET` for `JWT_REFRESH_TOKEN_LIFETIME_DAYS` (both in `src/common/config.ts`). Gotcha: the response field `expiresIn` is a hardcoded `3600` and does not match the real lifetime.
- `auth.service.ts › register`: creates `User` + `Account { provider: credentials, passwordHash }` in one transaction. Hash = argon2 with `PASSWORD_SECRET` as the secret.
- `auth.service.ts › googleLogin`: creates a new user with a google `Account`, or links a google `Account` to an existing user with the same email.
- `strategies/jwt.strategy.ts`: after signature check, looks up `jwt:<jwtId>:logout` in Redis; if present → 401.

## Main Flows

### Logout
`setJwtLogout` and `setJwtRefresh` write `jwt:<jwtId>:logout` and `jwt:<jwtId>:refresh` to Redis with TTL = remaining access token lifetime. Both the access token and its refresh token become unusable.

### Refresh (rotation)
Verify refresh token → if its `jwtId` is already in the refresh blacklist → 401 → otherwise blacklist the old `jwtId` (logout + refresh keys) and return a fresh pair with a new `jwtId`. A refresh token works only once.

## Cross-Domain Links

- Every protected controller uses `@Auth()` and `@CurrentUser()`.
- `LanguagesService.convertLanguageToLanguageDto` builds the `user.language` field in auth responses.
- Client: `../lexora_client/src/shared/api-core/authOptions/` (NextAuth) calls `/auth/login`, `/auth/register`, `/auth/google`, `/auth/refresh`.

## Agent Instructions

- New protected endpoint: add `@Auth()` and take the user via `@CurrentUser() user: ICurrentUser`; use `user.id` to scope queries.
- Never return `passwordHash` or the `Account` rows in responses.
- Keep the 400 error shape for auth DTOs: the client maps `errors.email`, `errors.name`, `errors.password`, `errors.confirmPassword` to its form fields.
