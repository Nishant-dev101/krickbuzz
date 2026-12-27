import { describe, expect, it } from 'vitest'
import { buildFeedItems } from '../../frontend/src/utils/buildFeedItems.js'

const ball = (seq) => ({ seq })
const summary = (afterSeq, cycle = 1, innings = 1) => ({
  afterSeq,
  cycle,
  innings,
})

describe('buildFeedItems', () => {
  it('places a summary between the next ball and its last ball', () => {
    const items = buildFeedItems(
      [ball(12), ball(10)],
      [summary(10)],
    )

    expect(items.map((item) => item.type)).toEqual([
      'ball',
      'summary',
      'ball',
    ])
    expect(items[1].sortValue).toBe(10.5)
  })

  it('hides summaries older than the loaded window', () => {
    const items = buildFeedItems(
      [ball(12), ball(11)],
      [summary(10)],
    )

    expect(items.map((item) => item.type)).toEqual(['ball', 'ball'])
  })

  it('sorts balls and visible summaries newest first', () => {
    const items = buildFeedItems(
      [ball(12), ball(11), ball(10)],
      [summary(10)],
    )

    expect(items.map((item) => item.sortValue)).toEqual([12, 11, 10.5, 10])
  })
})
