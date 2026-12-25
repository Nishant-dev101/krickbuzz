import { Ball } from '../models/Ball.js'
import { broadcast } from '../realtime/hub.js'
import { simulator, stateFromBalls } from './ballSimilator.js'

let state
let stateLoad

const loadState = async () => {
  if (!stateLoad) {
    stateLoad = (async () => {
      const last = await Ball.findOne({ matchId: 'demo' })
        .sort({ seq: -1 })
        .lean()
      const balls = last
        ? await Ball.find({ matchId: 'demo', cycle: last.cycle })
            .sort({ seq: 1 })
            .lean()
        : []
      state = stateFromBalls(balls)
      state.seq = last ? last.seq : 0
    })()
  }

  try {
    await stateLoad
  } catch (err) {
    stateLoad = null
    throw err
  }
}

export const produceBall = async () => {
  await loadState()
  const ball = simulator(state)
  const saved = await Ball.create(ball)
  broadcast({ type: 'ball', ...saved.toObject() })
  return saved
}

export const startSimulator = async () => {
  await loadState()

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

export const getState = () => {
  return state
}
