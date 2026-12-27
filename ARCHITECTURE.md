# Architecture

## Diagram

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

## Trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| MongoDB stores balls and product records | Durable state and queryable history. | Scorecard, Ask and leaderboard queries aggregate stored records. |
| In-memory rate limits | Simple single-process implementation. | Limits are not shared across instances, reset on restart, and inactive keys are not periodically removed. |
| `ws` hub in the API process | Shares the HTTP server and broadcasts directly. | Fan-out, buffers and sockets are process-local; at high connection counts, fan-out and memory pressure grow. Redis Pub/Sub across multiple hubs is not implemented. |
| One simulator process | Keeps in-memory state progression single-writer. | No leader election or multi-instance coordination exists. |
| Template AI fallbacks | Commentary and summaries remain available during provider errors or limits. | Text may be repetitive; some deliveries use templates instead of model output. |
| Client ball cap of `200` | Bounds the rendered feed. | Older client-visible balls stop loading at the cap. |
| Saved summaries with a unique index | History survives refresh; duplicate innings are prevented. | The client loads at most the latest `20`; older summaries are not fetched. |
| Unbounded HTTP `since` results | Returns every ball after the requested sequence. | Response size and memory use grow with the missed range; reconnect storms can increase MongoDB load. |
| Direct chat broadcast | Simple realtime delivery. | Every chat message is broadcast to each matching connected socket; batching or sampling is not implemented. |
| Live scorecard and leaderboard queries | Values reflect stored delivery and prediction data. | Repeated requests can aggregate the same data; caching is not implemented. |
