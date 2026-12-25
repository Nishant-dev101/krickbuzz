import { describe, expect, it } from 'vitest'
import { buildScorecard } from '../src/services/scorecard.js'

const ball = (overrides = {}) => ({
  innings: 1,
  over: 0,
  ball: 1,
  batter: 'Gill',
  bowler: 'Starc',
  runs: 0,
  extras: 0,
  extraType: null,
  wicket: false,
  legal: true,
  ...overrides,
})

describe('buildScorecard', () => {
  it('returns empty innings for an empty list', () => {
    expect(buildScorecard([])).toEqual({ innings: [] })
  })

  it('counts wides as runs without a legal ball', () => {
    const result = buildScorecard([
      ball({ runs: 0, extras: 1, extraType: 'wide', legal: false }),
    ])
    expect(result.innings[0]).toMatchObject({
      runs: 1,
      legalBalls: 0,
      overs: '0.0',
      extras: 1,
    })
  })

  it('counts no-balls as runs without a legal ball', () => {
    const result = buildScorecard([
      ball({ runs: 1, extras: 1, extraType: 'noball', legal: false }),
    ])
    expect(result.innings[0]).toMatchObject({
      runs: 2,
      legalBalls: 0,
      overs: '0.0',
      extras: 1,
    })
  })

  it('displays six and eight legal balls as overs', () => {
    const six = Array.from({ length: 6 }, () => ball())
    const eight = Array.from({ length: 8 }, (_, index) =>
      ball({ ball: index + 1 }),
    )
    expect(buildScorecard(six).innings[0].overs).toBe('1.0')
    expect(buildScorecard(eight).innings[0].overs).toBe('1.2')
  })

  it('increments wickets', () => {
    expect(buildScorecard([ball({ wicket: true })]).innings[0].wickets).toBe(1)
  })

  it('rounds run rate to two decimals', () => {
    const result = buildScorecard([ball({ runs: 4 }), ball({ runs: 2 })])
    expect(result.innings[0].runRate).toBe(18)
  })

  it('separates two innings', () => {
    const result = buildScorecard([
      ball({ innings: 1, runs: 4 }),
      ball({ innings: 2, runs: 1 }),
    ])
    expect(result.innings.map((inning) => inning.innings)).toEqual([1, 2])
  })

  it('calculates batter and bowler stats', () => {
    const result = buildScorecard([
      ball({ runs: 4 }),
      ball({ runs: 6 }),
      ball({ wicket: true }),
    ])
    expect(result.innings[0].batters[0]).toEqual({
      name: 'Gill',
      runs: 10,
      balls: 3,
      fours: 1,
      sixes: 1,
    })
    expect(result.innings[0].bowlers[0]).toEqual({
      name: 'Starc',
      legalBalls: 3,
      runs: 10,
      wickets: 1,
    })
  })
})
