import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  broadcast: vi.fn(),
  generateGroqText: vi.fn(),
  updateOne: vi.fn(),
}))

vi.mock('../src/models/Ball.js', () => ({
  Ball: { updateOne: mocks.updateOne },
}))
vi.mock('../src/realtime/hub.js', () => ({
  broadcast: mocks.broadcast,
}))
vi.mock('../src/services/llm.js', () => ({
  generateText: vi.fn(),
  generateGroqText: mocks.generateGroqText,
}))

import { Ball } from '../src/models/Ball.js'
import { broadcast } from '../src/realtime/hub.js'
import { queueCommentary } from '../src/services/commentary.js'

const makeBall = (seq) => ({
  matchId: 'demo',
  seq,
  over: 0,
  ball: seq,
  batter: 'Gill',
  bowler: 'Starc',
  runs: 4,
  extraType: null,
  wicket: false,
})

describe('queueCommentary', () => {
  beforeEach(() => {
    vi.mocked(Ball.updateOne).mockReset().mockResolvedValue({ matchedCount: 1 })
    vi.mocked(broadcast).mockReset()
    vi.mocked(mocks.generateGroqText).mockReset()
  })

  it('serializes generation and uses templates for rate-limited work', async () => {
    let releaseFirst
    let active = 0
    let maxActive = 0
    vi.mocked(mocks.generateGroqText).mockImplementation(async () => {
      active += 1
      maxActive = Math.max(maxActive, active)
      if (vi.mocked(mocks.generateGroqText).mock.calls.length === 1) {
        await new Promise((resolve) => {
          releaseFirst = resolve
        })
      } else {
        await new Promise((resolve) => setTimeout(resolve, 1))
      }
      active -= 1
      return 'Gill scores 99 runs.'
    })

    queueCommentary(makeBall(1))
    for (let seq = 2; seq <= 5; seq += 1) {
      queueCommentary(makeBall(seq))
    }

    await vi.waitFor(() => expect(Ball.updateOne).toHaveBeenCalledTimes(1))
    expect(mocks.generateGroqText).toHaveBeenCalledTimes(1)
    releaseFirst()
    await vi.waitFor(() => expect(Ball.updateOne).toHaveBeenCalledTimes(5))

    expect(mocks.generateGroqText).toHaveBeenCalledTimes(1)
    expect(maxActive).toBe(1)
    expect(Ball.updateOne.mock.calls[0][1].$set.commentary).toBe(
      'Four! Gill finds the boundary off Starc.',
    )
    expect(broadcast).toHaveBeenCalledWith('demo', {
      type: 'commentary',
      seq: 5,
      text: 'Four! Gill finds the boundary off Starc.',
    })

    vi.mocked(mocks.generateGroqText).mockResolvedValueOnce('Six! Gill clears it.')
    queueCommentary({ ...makeBall(6), ball: 1 })
    await vi.waitFor(() => expect(Ball.updateOne).toHaveBeenCalledTimes(6))
    expect(Ball.updateOne.mock.calls[5][1].$set.commentary).toBe(
      'Four! Gill finds the boundary off Starc.',
    )
  })

  it('uses a template when Groq fails', async () => {
    vi.mocked(mocks.generateGroqText).mockRejectedValue(new Error('timeout'))

    queueCommentary(makeBall(7))
    await vi.waitFor(() => expect(Ball.updateOne).toHaveBeenCalledTimes(1))

    expect(Ball.updateOne.mock.calls[0][1].$set.commentary).toBe(
      'Four! Gill finds the boundary off Starc.',
    )
  })
})
