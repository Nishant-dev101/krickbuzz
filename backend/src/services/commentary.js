import { Ball } from '../models/Ball.js'
import { broadcast } from '../realtime/hub.js'
import { generateGroqText } from './llm.js'

const queue = []
let processing = false

const ballFields = (ball) => ({
  batter: ball.batter,
  bowler: ball.bowler,
  runs: ball.runs,
  extraType: ball.extraType,
  wicket: ball.wicket,
})

const numberWords = new Map([
  ['zero', 0],
  ['one', 1],
  ['two', 2],
  ['three', 3],
  ['four', 4],
  ['five', 5],
  ['six', 6],
  ['seven', 7],
  ['eight', 8],
  ['nine', 9],
  ['ten', 10],
  ['eleven', 11],
  ['twelve', 12],
  ['thirteen', 13],
  ['fourteen', 14],
  ['fifteen', 15],
  ['sixteen', 16],
  ['seventeen', 17],
  ['eighteen', 18],
  ['nineteen', 19],
  ['twenty', 20],
  ['thirty', 30],
  ['forty', 40],
  ['fifty', 50],
  ['sixty', 60],
  ['seventy', 70],
  ['eighty', 80],
  ['ninety', 90],
  ['hundred', 100],
  ['thousand', 1000],
])

const promptFor = (ball) =>
  `Write one line under 140 characters about this delivery.
Use only facts from the data below.
The only number you may mention is the runs value.
show full emotion and exclamation.
Return only the line.
${JSON.stringify(ballFields(ball))}`

const hasOnlyBallNumbers = (text, ball) => {
  const digits = text.match(/\d+(?:\.\d+)?/g) || []
  const words = text.toLowerCase().match(/\b[a-z]+\b/g) || []
  const numbers = [
    ...digits.map(Number),
    ...words.filter((word) => numberWords.has(word)).map((word) => numberWords.get(word)),
  ]
  return numbers.every((number) => number === ball.runs)
}

const invalidReason = (text, ball) => {
  if (typeof text !== 'string' || !text.trim()) return 'empty response'
  if (text.trim().length >= 140) return 'response is too long'
  if (/[\r\n]/.test(text)) return 'response spans multiple lines'
  if (!hasOnlyBallNumbers(text, ball)) return 'response contains an unsupported number'
  return null
}

const templateCommentary = (ball) => {
  const { batter, bowler, runs, extraType, wicket } = ball

  if (wicket) return `Wicket! ${batter} is out to ${bowler}.`
  if (extraType === 'wide') return `Wide from ${bowler}.`
  if (extraType === 'noball') return `No-ball from ${bowler}.`
  if (extraType === 'bye') return `Bye off ${bowler}.`
  if (extraType === 'legbye') return `Leg bye off ${bowler}.`
  if (runs === 6) return `Six! ${batter} clears the boundary off ${bowler}.`
  if (runs === 4) return `Four! ${batter} finds the boundary off ${bowler}.`
  if (runs > 0) {
    return `${batter} takes ${runs} run${runs === 1 ? '' : 's'} off ${bowler}.`
  }
  return `Dot ball from ${bowler} to ${batter}.`
}

const saveCommentary = async (ball, text) => {
  const result = await Ball.updateOne(
    { matchId: ball.matchId, seq: ball.seq },
    { $set: { commentary: text } },
  )
  if (result.matchedCount) {
    broadcast(ball.matchId, { type: 'commentary', seq: ball.seq, text })
  }
}

const GROQ_GAP_MS = 4000
const RATE_LIMIT_PAUSE_MS = 60_000
let nextGroqCallAt = 0

const writeCommentary = async (ball) => {
  if (Date.now() < nextGroqCallAt) return templateCommentary(ball)
  nextGroqCallAt = Date.now() + GROQ_GAP_MS

  try {
    const text = await generateGroqText(promptFor(ball))
    const reason = invalidReason(text, ball)
    if (!reason) return text

    console.warn(`Groq commentary rejected (${reason}); using template`)
  } catch (error) {
    if (error.message.includes('(429)')) {
      nextGroqCallAt = Date.now() + RATE_LIMIT_PAUSE_MS
    }
    console.warn(`Groq commentary failed (${error.message}); using template`)
  }
  return templateCommentary(ball)
}

const processNext = async () => {
  if (processing || !queue.length) return

  processing = true
  const ball = queue.shift()
  try {
    await saveCommentary(ball, await writeCommentary(ball))
  } catch (error) {
    console.error('commentary save failed', error)
  } finally {
    processing = false
    void processNext()
  }
}

export const queueCommentary = (ball) => {
  if (queue.length >= 3) {
    console.warn('Groq commentary queue is full; using template')
    void saveCommentary(ball, templateCommentary(ball)).catch((error) => {
      console.error('commentary save failed', error)
    })
    return
  }

  queue.push(ball)
  void processNext()
}
