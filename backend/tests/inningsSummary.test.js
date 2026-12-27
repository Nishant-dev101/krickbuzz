import { describe, expect, it } from 'vitest'
import {
  templateHighlights,
  validateHighlights,
} from '../src/services/inningsSummary.js'

const facts = {
  innings: 1,
  runs: 168,
  wickets: 10,
  overs: '19.4',
  runRate: 8.54,
}

describe('innings summary highlights', () => {
  it('creates three template highlights with singular wicket wording', () => {
    expect(templateHighlights(facts)).toEqual([
      'Innings 1 closed on 168 runs from 19.4 overs.',
      'The side lost 10 wickets.',
      'They scored at a run rate of 8.54.',
    ])

    expect(templateHighlights({ ...facts, wickets: 1 })).toEqual([
      'Innings 1 closed on 168 runs from 19.4 overs.',
      'The side lost 1 wicket.',
      'They scored at a run rate of 8.54.',
    ])
  })

  it('accepts a valid array', () => {
    expect(
      validateHighlights(
        [
          'Innings 1 closed on 168 runs.',
          'The side lost 10 wickets.',
          'They scored at 8.54 runs per over.',
        ],
        facts,
      ),
    ).toBe(true)
  })

  it('rejects wrong length, invented numbers, long strings, and non-arrays', () => {
    expect(validateHighlights(['Only one'], facts)).toBe(false)
    expect(
      validateHighlights(
        ['168 runs', '10 wickets', 'A 99 run burst'],
        facts,
      ),
    ).toBe(false)
    expect(
      validateHighlights(
        ['168 runs', '10 wickets', 'x'.repeat(140)],
        facts,
      ),
    ).toBe(false)
    expect(validateHighlights('168 runs', facts)).toBe(false)
  })
})
