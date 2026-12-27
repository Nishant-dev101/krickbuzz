import { WebSocketServer, WebSocket } from 'ws'
import { Ball } from '../models/Ball.js'
import { replayMissedBalls, REPLAY_BATCH_SIZE } from './replay.js'

let wss

export const broadcastToSockets = (clients, matchId, messageObject) => {
  const message = JSON.stringify(messageObject)
  for (const ws of clients) {
    if (ws.matchId !== matchId || ws.readyState !== WebSocket.OPEN) continue
    if (ws.live) ws.send(message)
    else ws.buffer.push(messageObject)
  }
}

export const attachHub = (server) => {
  wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, 'http://localhost')
    const matchId = url.searchParams.get('matchId') || 'demo'
    const sinceParam = url.searchParams.get('since')

    if (matchId !== 'demo') {
      ws.close(1008, 'Unknown match')
      return
    }

    ws.live = sinceParam === null
    ws.buffer = []
    ws.matchId = matchId

    let isAlive = true
    const heartbeat = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        ws.terminate()
        return
      }
      if (!isAlive) {
        ws.terminate()
        return
      }
      isAlive = false
      ws.ping()
    }, 30_000)
    ws.on('pong', () => {
      isAlive = true
    })
    ws.on('close', () => {
      clearInterval(heartbeat)
    })

    if (sinceParam !== null) {
      const since = Number(sinceParam)
      if (!sinceParam.trim() || !Number.isInteger(since) || since < 0) {
        ws.close(1008, 'Invalid sequence')
        return
      }

      try {
        await replayMissedBalls({
          since,
          fetchBatch: (cursor) =>
            Ball.find({ matchId, seq: { $gt: cursor } })
              .sort({ seq: 1 })
              .limit(REPLAY_BATCH_SIZE)
              .lean(),
          buffer: ws.buffer,
          isOpen: () => ws.readyState === WebSocket.OPEN,
          sendMessage: (message) => ws.send(JSON.stringify(message)),
        })
        if (ws.readyState === WebSocket.OPEN) ws.live = true
      } catch (err) {
        console.error('replay failed', err)
        if (ws.readyState === WebSocket.OPEN) ws.close()
      }
    }
  })

  return wss
}

export const broadcast = (matchId, messageObject) => {
  if (!wss) return
  broadcastToSockets(wss.clients, matchId, messageObject)
}

export const getClientCount = () => {
  return wss ? wss.clients.size : 0
}
