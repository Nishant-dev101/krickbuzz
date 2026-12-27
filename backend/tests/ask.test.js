import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  aggregate: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
  generateText: vi.fn(),
}))

vi.mock('../src/models/Ball.js', () => ({
  Ball: {
    aggregate: mocks.aggregate,
    find: mocks.find,
    findOne: mocks.findOne,
  },
}))
vi.mock('../src/services/llm.js', () => ({
  generateText: mocks.generateText,
  generateGroqText: vi.fn(),
}))

import { Ball } from '../src/models/Ball.js'
import { answerQuestion } from '../src/services/ask.js'

const query = (result) => ({
  sort() {
    return this
  },
  select() {
    return this
  },
  lean: async () => result,
})

describe('answerQuestion', () => {
  beforeEach(() => {
    vi.mocked(Ball.findOne).mockClear()
    vi.mocked(Ball.find).mockClear()
    vi.mocked(Ball.aggregate).mockResolvedValue([
      {
        batters: [{ _id: 'Gill', runs: 12, sixes: 1 }],
        bowlers: [{ _id: 'Starc', wickets: 1 }],
      },
    ])
    vi.mocked(Ball.findOne).mockReturnValue(query({ cycle: 2 }))
    vi.mocked(Ball.find).mockReturnValue(
      query([
        {
          innings: 1,
          batter: 'Gill',
          bowler: 'Starc',
          runs: 4,
          extras: 0,
          legal: true,
          wicket: false,
        },
      ]),
    )
  })

  it('answers player questions from case-insensitive match data', async () => {
    vi.mocked(mocks.generateText).mockResolvedValue(
      '{"intent":"batter_runs","player":"gIlL"}',
    )

    await expect(
      answerQuestion('How many runs has Gill scored?'),
    ).resolves.toBe('In the current match loop, Gill has scored 12 runs.')

    vi.mocked(mocks.generateText).mockResolvedValue(
      '{"intent":"batter_runs","player":"Unknown Player"}',
    )
    await expect(
      answerQuestion('How many runs has an unknown player scored?'),
    ).resolves.toBe("I don't have data for that player in this match loop.")
  })

  it('answers bowler wicket questions from match data', async () => {
    vi.mocked(mocks.generateText).mockResolvedValue(
      '{"intent":"bowler_wickets","player":"sTaRc"}',
    )

    await expect(
      answerQuestion('How many wickets has Starc taken?'),
    ).resolves.toBe(
      'In the current match loop, Starc has taken 1 wicket.',
    )

    vi.mocked(mocks.generateText).mockResolvedValue(
      '{"intent":"bowler_wickets","player":"Unknown Bowler"}',
    )
    await expect(
      answerQuestion('How many wickets has Unknown Bowler taken?'),
    ).resolves.toBe("I don't have data for that player in this match loop.")
  })

  it('falls back to bowler wicket keyword matching', async () => {
    vi.mocked(mocks.generateText).mockRejectedValue(new Error('unavailable'))

    await expect(
      answerQuestion('How many wickets has Starc taken?'),
    ).resolves.toBe(
      'In the current match loop, Starc has taken 1 wicket.',
    )
  })

  it('uses scorecard values when Gemini classification fails', async () => {
    vi.mocked(mocks.generateText).mockRejectedValue(new Error('unavailable'))

    await expect(answerQuestion("What's the current score?")).resolves.toBe(
      'The current match-loop score is 4/0 after 0.1 overs.',
    )
  })

  it('falls back to keyword matching for supported questions', async () => {
    vi.mocked(mocks.generateText).mockRejectedValue(new Error('unavailable'))

    await expect(
      answerQuestion('Who is the top wicket-taker?'),
    ).resolves.toBe(
      'The top wicket-taker in the current match loop is Starc with 1 wicket.',
    )
  })

  it('returns the fixed refusal for unsupported questions', async () => {
    vi.mocked(mocks.generateText).mockResolvedValue(
      '{"intent":"unsupported","player":null}',
    )

    await expect(answerQuestion('Will it rain tomorrow?')).resolves.toContain(
      "I can only answer from this match's recorded balls",
    )
    expect(Ball.findOne).not.toHaveBeenCalled()
  })
})
