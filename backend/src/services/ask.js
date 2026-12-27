import { Ball } from '../models/Ball.js'
import { buildScorecard } from './scorecard.js'
import { generateText } from './llm.js'

const intents = new Set([
  'top_scorer',
  'top_wicket_taker',
  'bowler_wickets',
  'batter_runs',
  'current_score',
  'run_rate',
  'most_sixes',
  'unsupported',
])
const noAnswer =
  "I can only answer from this match's recorded balls: top scorer, top wicket-taker, a bowler's wickets, a batter's runs, current score, run rate and most sixes."
const noPlayerData = "I don't have data for that player in this match loop."

const parseIntent = (response) => {
  try {
    const result = JSON.parse(response)
    if (
      !result ||
      !intents.has(result.intent) ||
      !(result.player === null || typeof result.player === 'string')
    ) {
      return null
    }
    return { intent: result.intent, player: result.player?.trim() || null }
  } catch {
    return null
  }
}

const classifyQuestion = async (question) => {
  const prompt = `Classify the question as top_scorer, top_wicket_taker, bowler_wickets, batter_runs, current_score, run_rate, most_sixes, or unsupported. Return only JSON like {"intent":"top_scorer","player":null}. For batter_runs or bowler_wickets, set player to the name mentioned in the question; otherwise set it to null. Never answer the question or provide statistics or numbers.\nQuestion: ${JSON.stringify(question)}`

  try {
    return parseIntent(await generateText(prompt))
  } catch {
    return null
  }
}

const fallbackIntent = (question, batters, bowlers = []) => {
  const lower = question.toLowerCase()
  const normalizedQuestion = ` ${lower.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  if (
    /\b(top|most|highest)\b.{0,30}\bwickets?\b/.test(lower) ||
    /\bwicket[\s-]?takers?\b/.test(lower)
  ) {
    return { intent: 'top_wicket_taker', player: null }
  }
  if (
    /\b(top|highest)[\s-]+(?:run[\s-]+)?scorer\b|\bmost runs\b|\bhighest runs\b/.test(
      lower,
    )
  ) {
    return { intent: 'top_scorer', player: null }
  }
  if (/\bmost six(?:es)?\b|\bhighest number of six(?:es)?\b/.test(lower)) {
    return { intent: 'most_sixes', player: null }
  }
  if (/\brun[\s-]?rate\b/.test(lower)) {
    return { intent: 'run_rate', player: null }
  }
  if (/\bwickets?\b/.test(lower)) {
    const bowler = bowlers.find(({ _id }) => {
      if (typeof _id !== 'string') return false
      const name = ` ${_id.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
      return normalizedQuestion.includes(name)
    })
    const unknownPlayer =
      question.match(
        /\bhow many wickets (?:has|does|did)\s+(.+?)\s+(?:take|taken)\b/i,
      )?.[1] ||
      question.match(/\bwickets (?:by|for)\s+(.+?)(?:[?!.,]|$)/i)?.[1] ||
      question.match(
        /\bwickets?\s+(?:taken|taken by|took)\s+(?:by\s+)?(.+?)(?:[?!.,]|$)/i,
      )?.[1] ||
      question.match(/\bwhat did\s+(.+?)\s+(?:take|scored)\b/i)?.[1]
    const player = bowler?._id || unknownPlayer?.trim()
    if (player) return { intent: 'bowler_wickets', player }
  }

  if (/\b(runs?|score|scored)\b/.test(lower)) {
    const batter = batters.find(({ _id }) => {
      if (typeof _id !== 'string') return false
      const name = ` ${_id.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
      return normalizedQuestion.includes(name)
    })
    const unknownPlayer =
      question.match(
        /\bhow many runs (?:has|does|did)\s+(.+?)(?=\s+(?:score|scored|have)\b|[?!.,]|$)/i,
      )?.[1] ||
      question.match(/\bruns (?:by|for)\s+(.+?)(?:[?!.,]|$)/i)?.[1] ||
      question.match(/\bwhat did\s+(.+?)\s+(?:score|scored)\b/i)?.[1]
    const player = batter?._id || unknownPlayer?.trim()
    if (player) return { intent: 'batter_runs', player }
  }
  if (/\b(current|live|present) score\b|\bscore now\b/.test(lower)) {
    return { intent: 'current_score', player: null }
  }
  return { intent: 'unsupported', player: null }
}

const getCurrentCycle = async (matchId) => {
  const latestBall = await Ball.findOne({ matchId })
    .sort({ cycle: -1, seq: -1 })
    .select('cycle')
    .lean()
  return latestBall?.cycle
}

const getCycleStats = async (matchId, cycle) => {
  const [stats] = await Ball.aggregate([
    { $match: { matchId, cycle } },
    {
      $facet: {
        batters: [
          { $match: { batter: { $type: 'string' } } },
          {
            $group: {
              _id: '$batter',
              runs: { $sum: { $ifNull: ['$runs', 0] } },
              sixes: {
                $sum: { $cond: [{ $eq: ['$runs', 6] }, 1, 0] },
              },
            },
          },
          { $sort: { runs: -1, _id: 1 } },
        ],
        bowlers: [
          { $match: { bowler: { $type: 'string' } } },
          {
            $group: {
              _id: '$bowler',
              wickets: { $sum: { $cond: ['$wicket', 1, 0] } },
            },
          },
          { $sort: { wickets: -1, _id: 1 } },
        ],
      },
    },
  ])
  return stats || { batters: [], bowlers: [] }
}

const answerFromStats = async (intent, stats, matchId, cycle) => {
  const { batters, bowlers } = stats
  if (intent.intent === 'top_scorer' && batters.length) {
    const [leader] = batters
    return `The top scorer in the current match loop is ${leader._id} with ${leader.runs} ${leader.runs === 1 ? 'run' : 'runs'}.`
  }

  if (intent.intent === 'top_wicket_taker' && bowlers.length) {
    const [leader] = bowlers
    if (!leader.wickets) {
      return 'No wickets have been recorded in the current match loop.'
    }
    return `The top wicket-taker in the current match loop is ${leader._id} with ${leader.wickets} ${leader.wickets === 1 ? 'wicket' : 'wickets'}.`
  }

  if (intent.intent === 'most_sixes' && batters.length) {
    const leader = [...batters].sort(
      (a, b) => b.sixes - a.sixes || a._id.localeCompare(b._id),
    )[0]
    if (!leader.sixes) {
      return 'No sixes have been recorded in the current match loop.'
    }
    return `In the current match loop, ${leader._id} has hit ${leader.sixes} ${leader.sixes === 1 ? 'six' : 'sixes'}.`
  }

  if (intent.intent === 'batter_runs') {
    const batter = batters.find(
      ({ _id }) => _id.toLowerCase() === intent.player?.toLowerCase(),
    )
    if (!batter) return noPlayerData
    return `In the current match loop, ${batter._id} has scored ${batter.runs} ${batter.runs === 1 ? 'run' : 'runs'}.`
  }

  if (intent.intent === 'bowler_wickets') {
    const bowler = bowlers.find(
      ({ _id }) => _id.toLowerCase() === intent.player?.toLowerCase(),
    )
    if (!bowler) return noPlayerData
    return `In the current match loop, ${bowler._id} has taken ${bowler.wickets} ${bowler.wickets === 1 ? 'wicket' : 'wickets'}.`
  }

  if (intent.intent === 'current_score' || intent.intent === 'run_rate') {
    const balls = await Ball.find({ matchId, cycle }).sort({ seq: 1 }).lean()
    const currentInnings = buildScorecard(balls).innings.at(-1)
    if (!currentInnings) return noAnswer

    if (intent.intent === 'current_score') {
      return `The current match-loop score is ${currentInnings.runs}/${currentInnings.wickets} after ${currentInnings.overs} overs.`
    }
    return `The current match-loop run rate is ${currentInnings.runRate}.`
  }

  return noAnswer
}

export const answerQuestion = async (question, matchId = 'demo') => {
  const classification = await classifyQuestion(question)
  if (classification?.intent === 'unsupported') return noAnswer

  const cycle = await getCurrentCycle(matchId)
  if (cycle === undefined) {
    const intent = classification || fallbackIntent(question, [])
    return intent.intent === 'batter_runs' ? noPlayerData : noAnswer
  }

  const stats = await getCycleStats(matchId, cycle)
  const intent =
    classification ||
    fallbackIntent(question, stats.batters, stats.bowlers)
  if (intent.intent === 'unsupported') return noAnswer

  return answerFromStats(intent, stats, matchId, cycle)
}
