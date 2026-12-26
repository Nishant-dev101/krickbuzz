import { describe, expect, it } from 'vitest'
import {
  bucketForRuns,
  pointsForPrediction,
} from '../src/services/predictionScoring.js'

describe('prediction scoring', () => {
  it.each([
    [0, '0-5'],
    [5, '0-5'],
    [6, '6-10'],
    [10, '6-10'],
    [11, '11+'],
  ])('puts %i runs in bucket %s', (runs, bucket) => {
    expect(bucketForRuns(runs)).toBe(bucket)
  })

  it('awards exact, neighbouring, and incorrect prediction points', () => {
    expect(pointsForPrediction('6-10', '6-10')).toBe(10)
    expect(pointsForPrediction('0-5', '6-10')).toBe(3)
    expect(pointsForPrediction('0-5', '11+')).toBe(0)
  })
})
