# Architecture

## Overview

```text
                         +---------------------------+
                         | React client              |
                         | feed, scorecard, tabs     |
                         +----+-----------------+----+
                              | REST            | WebSocket
                              v                 v
                      +-------+-----+    +------+--------+
                      | Express API |    | WebSocket hub |
                      +--+------+---+    +------+--------+
                         |      |                 ^
          Ask / chat /   |      | balls           | broadcast
          predictions    v      v                 |
                      +--+------+-----------------+--+
                      | MongoDB: Balls, users, etc.  |
                      +--^-----------------------^---+
                         |                       |
                 save ball|                       | read facts
                 +-------+------+       +--------+--------+
                 | Simulator    |       | Background jobs |
                 +--------------+       | Groq commentary |
                                        | Gemini summary  |
                                        +-----------------+

REST Ask -> Gemini intent classifier -> code queries MongoDB -> answer
REST chat -> local blocklist + Gemini moderation -> save -> hub broadcast
```

The Express app and WebSocket server share the HTTP server. Only the `demo` match is currently recognized.

## Source of truth

Saved `Ball` documents are the recorded delivery facts. `buildScorecard` derives scores, wickets, legal-ball overs, run rate and player figures from them. `scoreOver` derives the actual run bucket from balls and writes points to `Prediction`; `getLeaderboard` sums those stored points. Ask the Match uses `getCycleStats` and `buildScorecard` on stored balls.

## Data model

All models use MongoDB's default `_id` field and index; the default `__v` version field is also present. Types below are Mongoose schema types.

### Ball

| Field | Type | Purpose |
| --- | --- | --- |
| `matchId` | String, required | Match identifier; currently `demo`. |
| `seq` | Number, required | Match-wide delivery sequence, used for ordering and replay. |
| `cycle` | Number | Match loop number; increments after innings two ends. |
| `innings` | Number | Innings number, `1` or `2`. |
| `over` | Number | Zero-based over index. |
| `ball` | Number | Position based on legal balls in the over; illegal deliveries do not advance it. |
| `batter`, `bowler` | String | Simulated player names. |
| `runs`, `extras` | Number, default `0` | Batter runs and extras for the delivery. |
| `extraType` | String or null, default null | Extra classification. |
| `wicket` | Boolean, default false | Whether the delivery records a wicket. |
| `legal` | Boolean, default true | Whether the delivery counts toward overs. |
| `commentary` | String or null, default null | Commentary saved after ball creation. |
| `createdAt`, `updatedAt` | Date, automatic | Added by Mongoose timestamps. |

Index: unique `{matchId, seq}` prevents duplicate sequence numbers per match and supports sequence lookup.

### User

| Field | Type | Purpose |
| --- | --- | --- |
| `email` | String, required, lowercase, trimmed | Login identifier. |
| `passwordHash` | String, required, excluded from queries by default | bcrypt password hash. |
| `name` | String, required, trimmed | Display name. |
| `role` | String, `fan` or `admin`, default `fan` | Server-side access role. |
| `createdAt` | Date, default now | Account creation time. |

Index: unique `email`, to prevent duplicate accounts.

### Prediction

| Field | Type | Purpose |
| --- | --- | --- |
| `matchId` | String, required | Match identifier. |
| `userId` | ObjectId, ref `User`, required | Prediction owner. |
| `cycle`, `innings`, `over` | Number, required | Target over coordinates. |
| `bucket` | String, enum `0-5`, `6-10`, `11+`, required | Predicted over runs. |
| `points` | Number, default null | Null until scored; then `10`, `3` or `0`. |
| `createdAt` | Date, default now | Prediction creation time. |

Index: unique `{matchId, userId, cycle, innings, over}` enforces one prediction per user and over.

### Message

| Field | Type | Purpose |
| --- | --- | --- |
| `matchId` | String, required | Match identifier. |
| `userId` | ObjectId, ref `User`, required | Message author. |
| `name` | String, required | Author name copied for display. |
| `text` | String, required, maximum 300 characters | Moderated chat text. |
| `createdAt` | Date, default now | Message time. |

Index: `{matchId, createdAt: -1}` supports newest-first history lookup.

### Summary

| Field | Type | Purpose |
| --- | --- | --- |
| `matchId`, `cycle`, `innings` | String, Number, Number; required | Identifies the finished innings. |
| `afterSeq` | Number, required | Sequence of the last ball in the innings. |
| `runs`, `wickets`, `runRate` | Number, required | Scorecard facts. |
| `overs` | String, required | Legal overs in display form, such as `19.4`. |
| `highlights` | Array of Strings, required | Three generated or template highlights. |
| `createdAt`, `updatedAt` | Date, automatic | Added by Mongoose timestamps. |

Index: unique `{matchId, cycle, innings}` prevents duplicate summaries for an innings.

## Ball lifecycle

1. On first use, `loadState` rebuilds the current simulator state from the latest cycle's balls and restores the latest match-wide sequence.
2. `simulator` builds a ball with `seq = state.seq + 1`, then advances the in-memory state. `INNINGS_OVERS` sets the legal-over limit, defaulting to `20`; ten wickets also ends an innings.
3. `produceBall` saves the ball with `Ball.create`.
4. It broadcasts `{type: "ball", ...}` to connected sockets for that match.
5. It queues commentary with `queueCommentary`. If comparing the state position from before and after the simulation shows an innings/cycle change, it starts `createInningsSummary` without awaiting it.
6. For a completed over or innings, it awaits `scoreOver`, gets the leaderboard and broadcasts `{type: "leaderboard", leaderboard}`.

The commentary queue and summary job can save and broadcast later. The simulator waits for database ball creation and over scoring, but does not await the LLM work. Its loop schedules the next tick 2.5 seconds after the current tick attempt finishes.

## Reconnect and missed balls

On page load, `useMatchFeed` fetches the latest `30` balls and saved summaries, then connects with `?matchId=demo&since=<last seq>`. It retains the highest sequence separately from the capped display list and ignores received balls whose `seq` is not higher.

The hub registers a reconnecting socket as non-live before querying MongoDB, so new broadcasts are buffered during replay. It fetches sorted batches of `500` balls using the last sent sequence as a cursor, yielding between full batches. After replay it flushes buffered messages: replayed balls are skipped, new balls are deduplicated by sequence and sent in order, and other buffered messages are sent. The socket then becomes live. This buffer-first order prevents a ball created during the database replay from falling between the history query and live delivery.

The client initially displays at most `200` balls. Scrolling to older entries requests up to `30` balls at a time, until the display cap is reached. Summary cards are sorted by `afterSeq + 0.5` and hidden when older than the current loaded ball window. HTTP `since` retrieval itself has no result limit.

## Predictions

`GET /predictions/next` returns the current over if it has not started, or the next target over otherwise. A POST is rejected after any ball exists for the requested current-cycle over. The unique compound index closes the race between duplicate submissions.

At over completion (six legal balls) or innings end, `scoreOver` sums `runs + extras` from balls, maps the total to `0-5`, `6-10` or `11+`, then updates predictions with `points: null`. An exact bucket earns `10`; an immediately adjacent bucket earns `3`; the remaining bucket earns `0`. Updates only match null points, preventing a second score. “The next one” means the adjacent bucket in that ordered list.

## Chat and moderation

Chat POST requires a bearer token, trims and validates text to 1–300 characters, and allows at most `5` messages per user in `10` seconds. Ask has a separate limit of `10` requests per IP per minute. Both rate limiters store timestamps in process-local maps; inactive keys are not periodically removed. A normalized local blocklist runs before a Gemini moderation request (3-second timeout). The local list blocks matching messages; if Gemini fails or returns anything other than `BLOCK`, the message is allowed. Accepted messages are saved before the hub broadcasts them.

## AI grounding

- **Commentary:** `queueCommentary` serializes Groq calls (3-second request timeout), with a `4`-second call gap, and at most three waiting items. It sends batter, bowler, runs, extra type and wicket status. Responses must be non-empty, single-line, shorter than `140` characters, and numeric tokens must equal the ball's `runs`. Rate limits, failures and queue overflow use templates. The check does not validate every prose claim or player name.
- **Ask the Match:** Gemini receives the question only to classify an allowed intent and optional player name (4-second default request timeout). The output is parsed against a fixed intent set. `getCycleStats` aggregates batter and bowler figures from saved balls; `buildScorecard` calculates score and run rate. Answers and their numbers are produced by code. If classification fails, keyword matching is used; unsupported or unavailable data returns a fixed refusal.
- **Innings summary:** `createInningsSummary` gets score facts from `buildScorecard`, then asks Gemini to phrase three highlights (6-second timeout). It strips optional JSON fences before parsing. The validator requires three non-empty strings under `140` characters and allows only digit-form numbers found in the facts. Otherwise it uses `templateHighlights`. A unique index prevents duplicate documents; it saves before broadcasting and silently ignores duplicate-key errors.
- **Moderation:** Gemini classifies message text as `ALLOW` or `BLOCK` (3-second timeout); local blocklist runs first. Moderation errors fail open after the local check.

Commentary and summary LLM work is not awaited by the ball loop. Ask and chat moderation do await their classifier/moderation call in their HTTP request. The summary validator does not check number words or player names, so number invention in those forms is not fully ruled out (`TODO: confirm`).

## Trade-offs and decisions

| Decision | Why | Cost |
| --- | --- | --- |
| MongoDB stores balls and product records | Durable state and queryable history. | Scorecard/Ask/leaderboard queries scan or aggregate stored records. |
| In-memory rate limits | Simple single-process implementation. | Limits are not shared across instances, reset on restart, and inactive keys are not periodically removed. |
| `ws` hub in the API process | Shares the HTTP server and broadcasts directly. | Fan-out, buffers and sockets are process-local. |
| Template fallbacks | Keep commentary and summaries available during provider errors or limits. | Text may be repetitive; some deliveries do not receive model-generated text. |
| Client ball cap of `200` | Bounds the rendered feed. | Older client-visible balls stop loading at the cap. |
| Saved summaries with a unique index | History survives page refresh; duplicate innings are prevented. | New page loads request at most the latest `20`; older summaries are not fetched. |
| Unbounded HTTP `since` results | Matches the every-ball-after-cursor contract. | Response size and memory use grow with the missed range. |
| One simulator process | Keeps the in-memory state progression single-writer. | No leader election or multi-instance coordination exists. |

## What breaks first at 100,000 fans

These are risks and possible mitigations, not implemented features:

1. **Single-process hub fan-out, socket buffers and event loop:** run multiple hub instances with Redis Pub/Sub and keep the simulator on one instance. Neither is implemented.
2. **Chat broadcast to every connected socket:** batch or sample chat delivery. Not implemented.
3. **Reconnect storms querying MongoDB in batches:** cache recent balls in memory or Redis. Not implemented.
4. **Repeated scorecard and leaderboard aggregation:** cache scorecard and leaderboard results. Not implemented.
5. **Process-local rate limits:** move limits to a shared store such as Redis. Not implemented.
6. **LLM quotas and serialized commentary throughput:** use a managed queue/workers and provider quotas. Not implemented.
