import { describe, expect, it } from 'vitest'
import {
  replayMissedBalls,
  REPLAY_BATCH_SIZE,
} from '../src/realtime/replay.js'

describe('replayMissedBalls', () => {
  it('replays batches before buffered live balls without gaps or duplicates', async () => {
    const balls = Array.from({ length: 1250 }, (_, index) => ({
      seq: index + 1,
    }))
    const buffer = []
    const sent = []
    const cursors = []
    let bufferedLiveBall = false

    await replayMissedBalls({
      since: 0,
      fetchBatch: async (cursor) => {
        cursors.push(cursor)
        if (cursor === 500 && !bufferedLiveBall) {
          buffer.push(
            { type: 'ball', seq: 1252 },
            { type: 'ball', seq: 1251 },
            { type: 'ball', seq: 1252 },
          )
          bufferedLiveBall = true
        }
        return balls
          .filter((ball) => ball.seq > cursor)
          .slice(0, REPLAY_BATCH_SIZE)
      },
      buffer,
      isOpen: () => true,
      sendMessage: (message) => sent.push(message),
    })

    expect(cursors).toEqual([0, 500, 1000])
    expect(sent.map(({ seq }) => seq)).toEqual(
      Array.from({ length: 1252 }, (_, index) => index + 1),
    )
  })

  it('stops sending when the socket closes during replay', async () => {
    let isOpen = true
    const sent = []

    await replayMissedBalls({
      since: 0,
      fetchBatch: async () =>
        Array.from({ length: REPLAY_BATCH_SIZE }, (_, index) => ({
          seq: index + 1,
        })),
      buffer: [],
      isOpen: () => isOpen,
      sendMessage: (message) => {
        sent.push(message)
        isOpen = false
      },
    })

    expect(sent).toEqual([{ type: 'ball', seq: 1 }])
  })
})
