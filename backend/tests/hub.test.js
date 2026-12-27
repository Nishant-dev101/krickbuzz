import { createServer } from 'node:http'
import { describe, expect, it, vi } from 'vitest'
import WebSocket from 'ws'
import { attachHub, broadcastToSockets } from '../src/realtime/hub.js'

const socket = (matchId, live = true, readyState = WebSocket.OPEN) => ({
  matchId,
  live,
  readyState,
  buffer: [],
  send: vi.fn(),
})

describe('broadcastToSockets', () => {
  it('sends or buffers messages only for the requested match', () => {
    const liveDemo = socket('demo')
    const replayingDemo = socket('demo', false)
    const otherMatch = socket('other')
    const closedDemo = socket('demo', true, WebSocket.CLOSED)
    const message = { type: 'ball', seq: 1 }

    broadcastToSockets(
      [liveDemo, replayingDemo, otherMatch, closedDemo],
      'demo',
      message,
    )

    expect(liveDemo.send).toHaveBeenCalledWith(JSON.stringify(message))
    expect(replayingDemo.buffer).toEqual([message])
    expect(otherMatch.send).not.toHaveBeenCalled()
    expect(otherMatch.buffer).toEqual([])
    expect(closedDemo.send).not.toHaveBeenCalled()
  })
})

describe('WebSocket connection validation', () => {
  it.each([
    ['?matchId=unknown', 'Unknown match'],
    ['?matchId=demo&since=invalid', 'Invalid sequence'],
  ])(
    'closes invalid connections with policy code 1008',
    async (query, reason) => {
      const server = createServer()
      const hub = attachHub(server)
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

      try {
        const address = server.address()
        const socket = new WebSocket(
          `ws://127.0.0.1:${address.port}/ws${query}`,
        )
        const closed = await new Promise((resolve) => {
          socket.once('close', (code, reason) =>
            resolve({ code, reason: reason.toString() }),
          )
        })

        expect(closed.code).toBe(1008)
        expect(closed.reason).toBe(reason)
      } finally {
        await new Promise((resolve) => hub.close(resolve))
        await new Promise((resolve) => server.close(resolve))
      }
    },
  )
})
