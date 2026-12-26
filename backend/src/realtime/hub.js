import { WebSocketServer, WebSocket } from 'ws'
import { Ball } from '../models/Ball.js'

let wss

export const attachHub = (server) => {
  wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, 'http://localhost')
    const matchId = url.searchParams.get('matchId') || 'demo'
    const sinceParam = url.searchParams.get('since')

    ws.live = sinceParam === null
    ws.buffer = []
    ws.matchId = matchId

    if (!ws.live) {
      try {
        const missed = await Ball.find({
          matchId,
          seq: { $gt: Number(sinceParam) || 0 },
        })
          .sort({ seq: 1 })
          .limit(1000)
          .lean()
        let last = Number(sinceParam) || 0
        for (const ball of missed) {
          ws.send(JSON.stringify({ type: 'ball', ...ball }))
          last = ball.seq
        }
        for (const message of ws.buffer) {
          if (message.type !== 'ball') {
            ws.send(JSON.stringify(message))
            continue
          }
          if (message.seq > last) {
            ws.send(JSON.stringify(message))
            last = message.seq
          }
        }
        ws.buffer = []
        ws.live = true
      } catch (err) {
        console.error('replay failed', err)
        ws.close()
      }
    }
  })

  return wss
}

export const broadcast = (messageObject) => {
  if (!wss) return
  const msg = JSON.stringify(messageObject)
  wss.clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return
    if (ws.live) ws.send(msg)
    else ws.buffer.push(messageObject)
  })
}

export const getClientCount = () => {
  return wss ? wss.clients.size : 0
}
