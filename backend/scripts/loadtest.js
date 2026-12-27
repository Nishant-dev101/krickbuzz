import WebSocket from 'ws'

const CLIENT_COUNT = 50
const RECONNECT_COUNT = 5
const DURATION_SECONDS = Number(process.env.DURATION ?? 60)
const DURATION_MS = DURATION_SECONDS * 1000
const MAX_SPREAD_MS = Number(process.env.MAX_SPREAD_MS ?? 1000)
const reconnectTest =
  process.env.RECONNECT_TEST === 'true' || process.argv.includes('--reconnect')
const url = process.env.WS_URL

if (!url) throw new Error('Set WS_URL to the live-feed WebSocket URL')
if (!Number.isFinite(DURATION_SECONDS) || DURATION_SECONDS <= 0) {
  throw new Error('DURATION must be a positive number of seconds')
}
if (!Number.isFinite(MAX_SPREAD_MS) || MAX_SPREAD_MS < 0) {
  throw new Error('MAX_SPREAD_MS must be a non-negative number')
}
if (reconnectTest && DURATION_SECONDS < 20) {
  throw new Error('DURATION must be at least 20 seconds for reconnect testing')
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const urlWithSince = (since) => {
  const reconnectUrl = new URL(url)
  reconnectUrl.searchParams.set('since', String(since))
  return reconnectUrl.toString()
}

const clients = Array.from({ length: CLIENT_COUNT }, (_, index) => ({
  id: index + 1,
  socket: null,
  connected: false,
  intentionalClose: false,
  unexpectedClose: false,
  receivedAtBySeq: new Map(),
  receivedOrder: [],
  serverDelays: [],
  invalidBallMessages: 0,
  lastSeq: 0,
  reconnectFromSeq: 0,
  reconnectOrder: [],
}))

const connect = (client, since, trackReconnect = false) =>
  new Promise((resolve) => {
    const socket = new WebSocket(
      since === undefined ? url : urlWithSince(since),
    )
    client.socket = socket
    client.intentionalClose = false
    if (trackReconnect) client.reconnectOrder = []

    let settled = false
    const finish = (connected) => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      resolve(connected)
    }
    const timeout = setTimeout(() => {
      console.error(`Client ${client.id} connection timed out.`)
      socket.terminate()
      finish(false)
    }, 10_000)

    socket.on('open', () => {
      client.connected = true
      finish(true)
    })

    socket.on('message', (message) => {
      if (client.socket !== socket) return

      let data
      try {
        data = JSON.parse(message.toString())
      } catch {
        client.invalidBallMessages++
        return
      }
      if (data.type !== 'ball') return

      const seq = Number(data.seq)
      if (!Number.isInteger(seq)) {
        client.invalidBallMessages++
        return
      }

      const receivedAt = Date.now()
      if (!client.receivedAtBySeq.has(seq)) {
        client.receivedAtBySeq.set(seq, receivedAt)
      }
      client.receivedOrder.push(seq)
      if (trackReconnect) client.reconnectOrder.push(seq)
      client.lastSeq = Math.max(client.lastSeq, seq)

      const createdAt = Date.parse(data.createdAt)
      if (Number.isFinite(createdAt)) {
        client.serverDelays.push(receivedAt - createdAt)
      } else {
        client.invalidBallMessages++
      }
    })

    socket.on('error', (error) => {
      if (!settled) {
        console.error(`Client ${client.id} connection failed: ${error.message}`)
      }
      finish(false)
    })

    socket.on('close', () => {
      if (client.socket === socket) {
        client.socket = null
        client.connected = false
        if (!client.intentionalClose) client.unexpectedClose = true
      }
      finish(false)
    })
  })

const disconnect = (client) => {
  if (!client.socket) return
  const socket = client.socket
  client.intentionalClose = true
  client.connected = false
  client.socket = null
  socket.close()
  const terminateTimer = setTimeout(() => socket.terminate(), 1000)
  terminateTimer.unref()
}

const initialResults = await Promise.all(clients.map((client) => connect(client)))
const initialConnected = initialResults.filter(Boolean).length
const startedAt = Date.now()
const stopAt = startedAt + DURATION_MS
const reconnectClients = reconnectTest ? clients.slice(0, RECONNECT_COUNT) : []
let reconnectResults = []

console.log(
  `Connected ${initialConnected}/${CLIENT_COUNT} clients; measuring for ${DURATION_SECONDS} seconds.`,
)

if (reconnectTest) {
  await wait(10_000)
  for (const client of reconnectClients) {
    client.reconnectFromSeq = client.lastSeq
    disconnect(client)
  }

  await wait(5000)
  reconnectResults = await Promise.all(
    reconnectClients.map((client) =>
      connect(client, client.reconnectFromSeq, true),
    ),
  )
}

const remaining = stopAt - Date.now()
if (remaining > 0) await wait(remaining)

for (const client of clients) disconnect(client)

const seqs = new Set(clients.flatMap((client) => [...client.receivedAtBySeq.keys()]))
const spreads = [...seqs].map((seq) => {
  const times = clients
    .map((client) => client.receivedAtBySeq.get(seq))
    .filter((time) => time !== undefined)
  return Math.max(...times) - Math.min(...times)
})
const sortedSpreads = [...spreads].sort((a, b) => a - b)
const averageSpread = spreads.length
  ? spreads.reduce((sum, spread) => sum + spread, 0) / spreads.length
  : null
const p95Spread = sortedSpreads.length
  ? sortedSpreads[Math.ceil(sortedSpreads.length * 0.95) - 1]
  : null
const serverDelays = clients.flatMap((client) => client.serverDelays)
const maxServerDelay = serverDelays.length
  ? Math.max(...serverDelays)
  : null
const missingByClient = []

for (const client of clients) {
  const firstSeq = client.receivedOrder[0]
  if (firstSeq === undefined) continue

  const missing = []
  for (let seq = firstSeq; seq <= client.lastSeq; seq += 1) {
    if (!client.receivedAtBySeq.has(seq)) missing.push(seq)
  }
  if (missing.length) missingByClient.push({ id: client.id, missing })
}

const formatMs = (value) =>
  value === null ? 'n/a' : `${value.toFixed(1)} ms`

console.log(`Clients connected: ${initialConnected}/${CLIENT_COUNT}`)
if (reconnectTest) {
  console.log(
    `Reconnects successful: ${reconnectResults.filter(Boolean).length}/${reconnectClients.length}`,
  )
}
console.log(`Balls seen: ${seqs.size}`)
console.log(
  `Spread (ms): min ${formatMs(spreads.length ? Math.min(...spreads) : null)}, average ${formatMs(averageSpread)}, p95 ${formatMs(p95Spread)}, max ${formatMs(spreads.length ? Math.max(...spreads) : null)}`,
)
console.log(`Max server-to-client delay: ${formatMs(maxServerDelay)}`)
console.log(
  'Server-to-client delay is only reliable when server and test clocks are in sync (for example, when run locally).',
)

if (missingByClient.length) {
  for (const { id, missing } of missingByClient) {
    console.log(`Client ${id} missing seq: ${missing.join(', ')}`)
  }
} else {
  console.log('No client sequence gaps.')
}

const failures = []
if (initialConnected < CLIENT_COUNT) {
  failures.push(`only ${initialConnected} of ${CLIENT_COUNT} clients connected`)
}
if (!seqs.size) failures.push('no balls were received')
if (spreads.some((spread) => spread > MAX_SPREAD_MS)) {
  failures.push(`a ball spread exceeded ${MAX_SPREAD_MS} ms`)
}
if (missingByClient.length) failures.push('one or more clients missed a sequence')
if (clients.some((client) => client.unexpectedClose)) {
  failures.push('one or more clients disconnected unexpectedly')
}
if (clients.some((client) => client.invalidBallMessages)) {
  failures.push('one or more invalid ball messages were received')
}

if (reconnectTest) {
  if (reconnectResults.filter(Boolean).length < RECONNECT_COUNT) {
    failures.push('not all reconnect-test clients reconnected')
  }

  const reconnectSet = new Set(reconnectClients)
  const expectedLastSeq = Math.max(
    0,
    ...clients
      .filter((client) => !reconnectSet.has(client))
      .map((client) => client.lastSeq),
  )

  for (const client of reconnectClients) {
    let previousSeq = client.reconnectFromSeq
    const seen = new Set()
    const issues = []

    for (const seq of client.reconnectOrder) {
      if (seen.has(seq)) {
        issues.push(`duplicate ${seq}`)
        continue
      }
      seen.add(seq)
      if (seq <= previousSeq) {
        issues.push(`out-of-order ${seq}`)
      } else if (seq > previousSeq + 1) {
        issues.push(`missing ${previousSeq + 1}-${seq - 1}`)
      }
      previousSeq = seq
    }

    if (previousSeq < expectedLastSeq) {
      issues.push(`missing ${previousSeq + 1}-${expectedLastSeq}`)
    }
    if (issues.length) {
      failures.push(`reconnect client ${client.id}: ${issues.join(', ')}`)
    }
  }
}

if (failures.length) {
  console.error(`FAIL: ${failures.join('; ')}`)
  process.exitCode = 1
} else {
  console.log('PASS: realtime spread and sequence checks passed.')
}
