# Krickbuzz Live

Krickbuzz Live is a simulated cricket match feed with predictions, fan chat and scorecards. It saves deliveries in MongoDB and streams match updates to connected clients.

The React client also shows innings summaries, ball commentary and answers based on the recorded match data.

## Live demo

- Frontend: `<https://krickbuzz-frontend.onrender.com>`
- API: `<https://krickbuzz-thyu.onrender.com>`
- WebSocket: `<wss://krickbuzz-thyu.onrender.com>`

## Test logins

These accounts are for testing only. The admin row is created from the sample environment values; there is no fan seed.

| Account | Email | Password | Role |
| --- | --- | --- | --- |
| Admin | `admin@demo.test` | `throwaway-demo-password` | `admin` |
| Fan | Enter an email at signup | Choose a password of at least 6 characters | `fan` |

Create or update the admin with `npm run seed:admin` from `backend`. Create a fan through the signup form or `POST /api/auth/signup`.

## Feature status

| Requirement | Status | Evidence |
| --- | --- | --- |
| M1 Auth and roles | Done | `auth.js`, `requireRole` and `seedAdmin.js`; signup assigns `fan`, simulation requires `admin`. |
| M2 Live feed | Done | `Ball.js`, `/api/matches/:id/scorecard`; saved `seq` and `buildScorecard`. |
| M3 Realtime and reconnect | Done | `hub.js`, `replay.js`; per-match broadcast and batched replay. |
| M4 Predictions | Done | `predictions.js`, `predictionScoring.js`; unique prediction index and score-after-over. |
| M5 Fan chat and moderation | Partial | `chat.js`, `moderation.js`; blocklist and Gemini check, but model errors fail open. |
| M6a AI commentary | Partial | `commentary.js`; generated asynchronously, but rate limits and queue pressure use templates. |
| M6b Ask the match | Done | `ask.js`; Gemini classifies intent, application code computes answers from balls. |
| M7 Product quality | Done | React components provide responsive layout, states, keyboard tabs and accessible labels. |
| G1 Redis scaling | Not done | No Redis dependency or implementation. |
| G2 Innings summary | Done | `inningsSummary.js`, `Summary.js`, `/api/matches/:id/summaries`. |
| Bonus push notifications | Not done | No push notification implementation. |
| Bonus offline PWA | Not done | No service worker or offline cache. |
| Bonus voice Ask | Not done | Ask uses text input; no speech input/output implementation. |

## Tech stack

- Node.js, Express, Mongoose and MongoDB
- `ws` WebSocket server
- React, Vite and Tailwind CSS
- Vitest, Supertest and MongoDB Memory Server for backend tests

## Run locally

Prerequisites: Node.js, npm and a reachable MongoDB instance. Supported minimum versions are not specified (`TODO: confirm`).

In PowerShell, from the repository root:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Edit `backend/.env`: set a private random `JWT_SECRET`, and set `MONGO_URI` if MongoDB is not running locally at the sample address. The sample Gemini and Groq keys are empty; AI features that depend on them use their code fallbacks.

Start the database, then seed the test admin and start the server:

```powershell
Set-Location backend
npm install
npm run seed:admin
npm run dev
```

In a second terminal, from the repository root:

```powershell
Set-Location frontend
npm install
npm run dev
```

The API and WebSocket server use port `5000` by default. Vite uses port `5173` by default. The simulator starts unless `SIMULATOR=off`.

## Environment variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `MONGO_URI` | MongoDB connection string. | Yes for database-backed operation. |
| `PORT` | HTTP and WebSocket server port; default `5000`. | No. |
| `CLIENT_ORIGIN` | CORS allowed origin; default `*`. | No. |
| `JWT_SECRET` | Signs and verifies 7-day auth tokens. | Yes for signup, login and authenticated routes. |
| `ADMIN_EMAIL` | Email upserted by `seed:admin`. | Yes for that command. |
| `ADMIN_PASSWORD` | Password hashed by `seed:admin`. | Yes for that command. |
| `GEMINI_API_KEY` | Gemini access for moderation, Ask classification and summaries. | No; fallbacks apply. |
| `GEMINI_MODEL` | Gemini model; code default `gemini-3.5-flash-lite`. | No. |
| `GROQ_API_KEY` | Groq access for ball commentary. | No; templates apply. |
| `GROQ_MODEL` | Groq model; code default `openai/gpt-oss-20b`. | No. |
| `SIMULATOR` | Set exactly to `off` to disable automatic simulation; otherwise it starts. | No. |
| `INNINGS_OVERS` | Legal-over limit for an innings; default `20`, invalid values fall back to `20`. | No. |
| `VITE_API_URL` | Frontend REST base URL; default `http://localhost:5000`. | No. |
| `VITE_WS_URL` | Frontend WebSocket base URL; default `ws://localhost:5000`. | No. |
| `WS_URL` | Target URL for `scripts/loadtest.js`. | Yes for load tests. |
| `DURATION` | Load-test duration in seconds; default `60` (at least `20` for reconnect mode). | No. |
| `MAX_SPREAD_MS` | Maximum allowed receipt-time spread; default `1000`. | No. |
| `RECONNECT_TEST` | Set to `true` to enable reconnect testing; `--reconnect` also enables it. | No. |

## API reference

All endpoints are mounted by the Express app. Authenticated routes use `Authorization: Bearer <token>`. Unless shown otherwise, successful GETs return `200`; the generic error handler can return `500` for server or database errors.

| Method | Path | Auth | Request | Success response | Explicit error codes |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/health` | No | — | `{ "status": "ok" }` | — |
| POST | `/api/auth/signup` | No | `{email,password,name}` | `201 {token,user:{id,email,name,role}}` | 400, 409 |
| POST | `/api/auth/login` | No | `{email,password}` | `{token,user:{id,email,name,role}}` | 401 |
| GET | `/api/matches` | No | — | `{matches:[{id,name,format,status}]}` | — |
| GET | `/api/matches/:id/balls` | No | Optional `since`, `last`, or `before` query | `{balls:[...]}` | 400 for invalid `before` |
| GET | `/api/matches/:id/scorecard` | No | — | `{matchId,cycle,latestBall,innings}` | 404 |
| GET | `/api/matches/:id/summaries` | No | Optional `last` | `{summaries:[...]}` | 404 |
| GET | `/api/matches/:id/predictions/next` | No | — | `{target:{cycle,innings,over}}` or `{target:null}` | 404 |
| POST | `/api/matches/:id/predictions` | Bearer | `{innings,over,bucket}` | `201 {prediction}` | 400, 401, 404, 409 |
| GET | `/api/matches/:id/predictions?cycle=&innings=&over=` | Bearer | Query parameters | `{prediction}` (may be null) | 400, 401, 404 |
| GET | `/api/matches/:id/predictions/recent` | Bearer | — | `{prediction}` (may be null) | 401, 404 |
| GET | `/api/matches/:id/leaderboard` | No | — | `{leaderboard:[...]}` | 404 |
| GET | `/api/matches/:id/chat?last=N` | No | Optional `last` | `{messages:[...]}` | 404 |
| POST | `/api/matches/:id/chat` | Bearer | `{text}` | `201 {message:{id,name,text,createdAt}}` | 400, 401, 404, 422, 429 |
| POST | `/api/matches/:id/ask` | No | `{question}` | `{answer}` | 400, 404, 429 |
| POST | `/api/matches/:id/simulate` | Admin bearer | — | `{ball}` | 401, 403, 404 |

Prediction buckets are exactly `0-5`, `6-10` and `11+`. All match-specific routes other than balls accept only `demo`; the balls route does not validate the match id and returns an empty list for an id with no stored balls.

For balls, `since` returns every ball with a higher sequence; missing, non-numeric or negative values become `0`. `last` returns the newest results (default `50`, maximum `500`). `before` returns older results (default `30`, maximum `100`). Summary history defaults to the latest `5`, capped at `20`, and returns oldest first. Chat history defaults to `50`, capped at `100`, and returns oldest first.

The WebSocket endpoint is `/ws?matchId=demo&since=N`. Missing `matchId` defaults to `demo`; an unknown match or invalid `since` closes with code `1008`. Missing `since` connects live without replay.

| Message type | Key fields |
| --- | --- |
| `ball` | `matchId`, `seq`, `cycle`, `innings`, `over`, `ball`, batter/bowler, runs/extras, wicket/legal, commentary, timestamps. |
| `commentary` | `seq`, `text`. |
| `chat` | `id`, `name`, `text`, `createdAt`. |
| `leaderboard` | `leaderboard` array; entries contain `userId`, `name`, `points`, `predictions`. |
| `summary` | Stored summary fields: `matchId`, `cycle`, `innings`, `afterSeq`, `runs`, `wickets`, `overs`, `runRate`, `highlights`, timestamps. |

## Testing

From `backend`, `npm test` runs all Vitest unit and contract tests. To run the MongoDB-backed HTTP contract tests alone: `npm test -- tests/contract.test.js`. The contract tests use MongoDB Memory Server and mock Ask; they do not call external AI services.

From `frontend`, run `npm run lint` and `npm run build`. The frontend has no separate test script; its feed-order utility tests run in the backend Vitest suite.

For the load test, start the server and set the target URL from `backend`:

```powershell
$env:WS_URL = 'ws://localhost:5000/ws?matchId=demo'
npm run loadtest
```

It connects `50` clients for `DURATION` seconds, default `60`. Exit code `1` means a client failed to connect, no balls arrived, a ball's receipt-time spread exceeded `MAX_SPREAD_MS` (default `1000`), a sequence gap occurred, a client disconnected unexpectedly, or a ball message was invalid. Server-to-client delay uses `createdAt` and is meaningful only when server and test clocks are in sync.

Reconnect mode disconnects five clients after about `10` seconds, waits `5` seconds and reconnects them from their last sequence. It requires `DURATION` of at least `20` seconds and also checks for missing, duplicated or out-of-order replayed balls:

```powershell
$env:WS_URL = 'ws://localhost:5000/ws?matchId=demo'
$env:DURATION = '20'
$env:MAX_SPREAD_MS = '6000'
npm run loadtest:reconnect
```

The higher spread threshold accommodates the intentional five-second outage; the normal live-fanout threshold is `1000` ms.

## Deployment

- See [DEPLOY.md](DEPLOY.md) for the deployment instructions currently in the repository.
- It configures the backend as a Render Web Service rooted at `backend`, with `npm install` and `npm start`.
- It uses MongoDB Atlas through `MONGO_URI`; Render supplies `PORT`.
- It configures the frontend as a Vercel project rooted at `frontend`, with `VITE_API_URL` and `VITE_WS_URL`.
- `DEPLOY.md` currently lists different Gemini and Groq default model names than the source (`TODO: confirm`); the source defaults are in the environment table above.

## AI usage log

### AI in the product

| Use | Provider / model env | Data sent | Failure behavior |
| --- | --- | --- | --- |
| Chat moderation | Gemini / `GEMINI_MODEL` | Chat text, encoded in a classification prompt. | Blocklist still blocks; a Gemini error or any response other than `BLOCK` is allowed. |
| Ask intent | Gemini / `GEMINI_MODEL` | The question, encoded in an intent-classification prompt. | Keyword matching is used; application code still calculates answers. |
| Ball commentary | Groq / `GROQ_MODEL` | Batter, bowler, runs, extra type and wicket flag. | Template commentary is saved for failures, rate limits and queue overflow. |
| Innings summary | Gemini / `GEMINI_MODEL` | Innings, score, wickets, overs and run rate from `buildScorecard`. | Template highlights are used if generation or validation fails. |

### AI tools used to build this project

TODO: the author fills this in honestly (tools used and what each helped with)

## Known limitations

- The server only recognizes the `demo` match.
- Chat and Ask rate limits use in-memory maps and are per server process.
- The client keeps at most `200` balls; HTTP `since` and WebSocket replay are not limited to that window.
- HTTP `since` returns every newer ball in one response, so its payload grows with match history.
- Commentary generation is serialized with a `4`-second call gap; queue pressure and provider rate limits produce template text.
- Gemini moderation fails open when the provider errors or returns a non-`BLOCK` response; the local blocklist still applies.
- Summary number validation only checks digit-form numbers. Number words and names are not fully validated (`TODO: confirm`).
- The backend catches and logs MongoDB connection errors but still proceeds to listen; data operations then fail.
- A new page load fetches at most `20` saved summaries; older summaries are not fetched by the client.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for data models, request and event flow, and scaling trade-offs.
