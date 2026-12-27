import { config } from '../config.js'

const BATTERS = [
  'Rohit',
  'Gill',
  'Kohli',
  'Iyer',
  'Pant',
  'Hardik',
  'Jadeja',
  'Axar',
  'Kuldeep',
  'Bumrah',
  'Siraj',
]
const BOWLERS = ['Starc', 'Cummins', 'Hazlewood', 'Zampa', 'Maxwell']

const OUTCOMES = [
  { runs: 0, weight: 30 },
  { runs: 1, weight: 30 },
  { runs: 2, weight: 10 },
  { runs: 4, weight: 12 },
  { runs: 6, weight: 6 },
  { wicket: true, weight: 5 },
  { extraType: 'wide', weight: 4 },
  { extraType: 'noball', weight: 3 },
]
const TOTAL_WEIGHT = OUTCOMES.reduce((sum, outcome) => sum + outcome.weight, 0)

const pick = () => {
  let r = Math.random() * TOTAL_WEIGHT
  for (const outcome of OUTCOMES) {
    r -= outcome.weight
    if (r < 0) return outcome
  }
  return OUTCOMES[0]
}

export const createState = () => {
  return { seq: 0, cycle: 1, innings: 1, over: 0, legalInOver: 0, wickets: 0 }
}

const buildBall = (state) => {
  const outcome = pick()
  const isExtra = Boolean(outcome.extraType)
  return {
    matchId: 'demo',
    seq: state.seq + 1,
    cycle: state.cycle,
    innings: state.innings,
    over: state.over,
    ball: state.legalInOver + 1,
    batter: BATTERS[state.wickets],
    bowler: BOWLERS[state.over % BOWLERS.length],
    runs: outcome.runs ?? 0,
    extras: isExtra ? 1 : 0,
    extraType: outcome.extraType ?? null,
    wicket: Boolean(outcome.wicket),
    legal: !isExtra,
  }
}

export const advance = (state, ball) => {
  state.seq = ball.seq
  if (ball.legal) state.legalInOver++
  if (ball.wicket) state.wickets++
  if (state.legalInOver === 6) {
    state.over++
    state.legalInOver = 0
  }

  if (
    state.wickets === 10 ||
    state.over === (Number.isInteger(config.inningsOvers) && config.inningsOvers > 0
      ? config.inningsOvers
      : 20)
  ) {
    state.over = 0
    state.legalInOver = 0
    state.wickets = 0
    if (state.innings === 1) state.innings = 2
    else {
      state.innings = 1
      state.cycle++
    }
  }
}

export const simulator = (state) => {
  const ball = buildBall(state)
  advance(state, ball)
  return ball
}

export const stateFromBalls = (balls) => {
  const state = createState()
  state.cycle = balls.length ? balls[0].cycle : 1
  for (const ball of balls) advance(state, ball)
  return state
}
