# Krickbuzz Live

## Setup

Prerequisites: Node.js, npm and a reachable MongoDB instance.

From the repository root, copy the sample environment files:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Edit `backend/.env` and set a private `JWT_SECRET` and the correct `MONGO_URI`. Start MongoDB, then run the backend:

```powershell
Set-Location backend
npm install
npm run seed:admin
npm run dev
```

In another terminal, start the client:

```powershell
Set-Location frontend
npm install
npm run dev
```

Backend HTTP and WebSocket use port `5000` by default; Vite uses `5173`. The simulator starts unless `SIMULATOR=off`.

## `.env.example`

Use [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) as starting points. The backend example contains local MongoDB settings, test-only admin credentials and empty AI keys; replace the JWT secret before running. The frontend example points to the local backend.

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string. |
| `PORT` | Backend HTTP/WebSocket port; defaults to `5000`. |
| `CLIENT_ORIGIN` | CORS origin allowed by the backend. |
| `JWT_SECRET` | Signs and verifies auth tokens. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credentials for the admin seed command. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini access and model for moderation, Ask classification and summaries. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq access and model for commentary. |
| `SIMULATOR` | Set to `off` to disable automatic simulation. |
| `INNINGS_OVERS` | Legal-over limit per innings; defaults to `20`. |
| `VITE_API_URL`, `VITE_WS_URL` | Frontend API and WebSocket base URLs. |

The load test also reads `WS_URL`, `DURATION` (default `60` seconds), `MAX_SPREAD_MS` (default `1000`) and `RECONNECT_TEST`.

## Test logins

These are testing-only credentials. The admin account is not created until the seed command runs. There is no fan seed; create a fan using signup.

| Account | Email | Password | Role |
| --- | --- | --- | --- |
| Admin | `admin@demo.test` | `throwaway-demo-password` | `admin` |
| Fan | Sign up with an email | Choose a password of at least 6 characters | `fan` |

Create or reset the admin using `npm run seed:admin` from `backend`. It reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` and upserts the account with the `admin` role.

## Feature status

| Requirement | Status | Evidence |
| --- | --- | --- |
| M1 Auth and roles | Done | Signup/login in `auth.js`; role check for admin simulation. |
| M2 Live feed | Done | Saved balls with sequence numbers; scorecard uses `buildScorecard`. |
| M3 Realtime and reconnect | Done | Per-match WebSocket broadcast and batched replay in `hub.js` and `replay.js`. |
| M4 Predictions | Done | Unique prediction index; scored after the over. |
| M5 Fan chat and moderation | Partial | Blocklist and strict Gemini moderation; model failures and invalid responses fail closed. |
| M6a AI commentary | Partial | Background Groq commentary; templates used for limits, failures and queue overflow. |
| M6b Ask the match | Done | Gemini classifies intent; code computes answers from stored balls. |
| M7 Product quality | Done | Responsive React UI, status/error states, keyboard tabs and accessible controls. |
| G1 Redis scaling | Not done | No Redis implementation. |
| G2 Innings summary | Done | Persisted summaries and live broadcast. |
| Bonus push notifications | Not done | No push notification implementation. |
| Bonus offline PWA | Not done | No service worker or offline cache. |
| Bonus voice Ask | Not done | Ask uses text input; no speech implementation. |

## AI usage log

### AI in the product

| Use | Provider / model env | Data sent | Failure behavior |
| --- | --- | --- | --- |
| Chat moderation | Gemini / `GEMINI_MODEL` | Chat text in a moderation prompt. | Local blocklist rejects common profanity; provider errors and invalid responses are rejected. |
| Ask intent classification | Gemini / `GEMINI_MODEL` | User question in an intent-classification prompt. | Keyword matching fallback; answer facts are computed by code. |
| Ball commentary | Groq / `GROQ_MODEL` | Batter, bowler, runs, extra type and wicket flag. | Template commentary for failure, rate limit or queue overflow. |
| Innings summary | Gemini / `GEMINI_MODEL` | Innings, runs, wickets, overs and run rate. | Template highlights if generation or validation fails. |

### AI tools used to build this project

TODO: the author fills this in honestly (tools used and what each helped with)
