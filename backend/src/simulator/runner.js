import { Ball } from '../models/Ball.js'
import { broadcast } from '../realtime/hub.js'
import { simulator, stateFromBalls } from './ballSimilator.js'

let state

export async function produceBall() {
  if (!state) throw new Error('Simulator not initialized')
  const ball = simulator(state)
  const saved = await Ball.create(ball)
  broadcast({ type: 'ball', ...saved.toObject() })
  return saved
}

export async function startSimulator() {
  const last = await Ball.findOne({ matchId: 'demo' }).sort({ seq: -1 }).lean()
  const balls = last
    ? await Ball.find({ matchId: 'demo', cycle: last.cycle }).sort({ seq: 1 }).lean()
    : []
  state = stateFromBalls(balls)
  state.seq = last ? last.seq : 0
  console.log('simulator resumed at seq', state.seq)

  const tick = async () => {
    try {
      await produceBall()
    } catch (err) {
      console.error('tick failed', err)
    }
    setTimeout(tick, 2500)
  }
  tick()
}

export function getState() {
  return state
}
