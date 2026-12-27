import { Ball } from '../models/Ball.js'
import { Summary } from '../models/Summary.js'
import { broadcast } from '../realtime/hub.js'
import { buildScorecard } from './scorecard.js'
import { generateText } from './llm.js'

export const templateHighlights = (facts) => [
  `Innings ${facts.innings} closed on ${facts.runs} runs from ${facts.overs} overs.`,
  `The side lost ${facts.wickets} wicket${facts.wickets === 1 ? '' : 's'}.`,
  `They scored at a run rate of ${facts.runRate}.`,
]

const numbersInFacts = (facts) => {
  const numbers = new Set([
    Number(facts.innings),
    Number(facts.runs),
    Number(facts.wickets),
    Number(facts.runRate),
  ])

  const overs = String(facts.overs)
  const oversNumbers = overs.match(/\d+(?:\.\d+)?/g) || []
  for (const number of oversNumbers) {
    numbers.add(Number(number))
  }
  overs.split('.').forEach((number) => numbers.add(Number(number)))
  return numbers
}

export const validateHighlights = (value, facts) => {
  if (!Array.isArray(value) || value.length !== 3) return false

  const allowedNumbers = numbersInFacts(facts)
  for (const highlight of value) {
    if (typeof highlight !== 'string') return false
    const text = highlight.trim()
    if (!text || text.length >= 140) return false

    const numbers = text.match(/\d+(?:\.\d+)?/g) || []
    if (numbers.some((number) => !allowedNumbers.has(Number(number)))) {
      return false
    }
  }
  return true
}

const stripJsonFence = (text) =>
  text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

const promptFor = (facts) =>
  `You phrase an innings summary. Facts: ${JSON.stringify(facts)}.
Return exactly 3 short highlights as a JSON array.
Use only the numbers in the facts. Use no other numbers or player names.
Keep each highlight under 140 characters.`

export const createInningsSummary = async ({
  matchId,
  cycle,
  innings,
  afterSeq,
}) => {
  try {
    const balls = await Ball.find({ matchId, cycle, innings })
      .sort({ seq: 1 })
      .lean()
    const current = buildScorecard(balls).innings.find(
      (item) => item.innings === innings,
    )
    if (!current) return

    const facts = {
      innings,
      runs: current.runs,
      wickets: current.wickets,
      overs: current.overs,
      runRate: current.runRate,
    }

    let highlights = templateHighlights(facts)
    try {
      const response = await generateText(promptFor(facts), {
        timeoutMs: 6000,
        maxOutputTokens: 128,
      })
      const parsed = JSON.parse(stripJsonFence(response))
      if (validateHighlights(parsed, facts)) highlights = parsed
    } catch (error) {
      console.warn('Innings summary text generation failed', error.message)
    }

    const summary = await Summary.create({
      matchId,
      cycle,
      innings,
      afterSeq,
      runs: facts.runs,
      wickets: facts.wickets,
      overs: facts.overs,
      runRate: facts.runRate,
      highlights,
    })
    broadcast(matchId, { type: 'summary', ...summary.toObject() })
  } catch (error) {
    if (error?.code === 11000) return
    console.error('Innings summary failed', error)
  }
}
