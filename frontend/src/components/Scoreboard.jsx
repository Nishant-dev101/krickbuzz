import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const Scoreboard = ({ balls, lastBallSeq }) => {
  const [scorecard, setScorecard] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let timer

    const load = async () => {
      setError('')
      try {
        const response = await fetch(`${API}/api/matches/demo/scorecard`)
        const data = await response.json()
        if (!response.ok)
          throw new Error(data.error || 'Failed to load scorecard')
        if (!cancelled) setScorecard(data)
      } catch (err) {
        if (!cancelled) setError(err.message)
      }
    }

    timer = setTimeout(load, lastBallSeq ? 300 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [lastBallSeq])

  if (error)
    return (
      <section className="border-l-4 border-wicket bg-white p-5" role="alert">
        <h2 className="font-semibold">Score unavailable</h2>
        <p className="mt-1 text-sm text-muted">{error}</p>
      </section>
    )
  if (!scorecard || !scorecard.innings.length) {
    return (
      <section className="border-l-4 border-score-lime bg-boundary p-6 text-white">
        <p className="text-sm text-white/75">Demo T20</p>
        <h2 className="mt-2 font-display text-3xl font-semibold">
          Waiting for the first ball
        </h2>
      </section>
    )
  }

  const current = scorecard.innings.at(-1)
  const latestBall = balls.find(
    (ball) =>
      ball.cycle === scorecard.cycle && ball.innings === current.innings,
  )
  const latestBatter = current.batters.find(
    (batter) => batter.name === latestBall?.batter,
  )
  const latestBowler = current.bowlers.find(
    (bowler) => bowler.name === latestBall?.bowler,
  )

  return (
    <section
      className="relative overflow-hidden border-l-4 border-score-lime bg-boundary px-5 py-6 text-white sm:px-8 sm:py-7"
      aria-label="Current score"
      aria-live="polite"
    >
      <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="text-sm text-white/70">
            Demo T20 · Cycle {scorecard.cycle}
          </p>
          <h2 className="mt-3 font-display text-5xl font-bold leading-none tracking-tight sm:text-7xl">
            {current.runs}
            <span className="mx-2 text-score-lime/70">/</span>
            {current.wickets}
          </h2>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/80">
            <span>Innings {current.innings}</span>
            <span>Overs {current.overs}</span>
            <span>Run rate {current.runRate}</span>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-5 border-t border-white/20 pt-4 sm:min-w-64 sm:grid-cols-1 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
          <div>
            <dt className="text-xs text-white/65">Batting</dt>
            <dd className="mt-1 font-semibold">
              {latestBatter
                ? `${latestBatter.name}  ${latestBatter.runs} (${latestBatter.balls})`
                : 'No batter'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-white/65">Bowling</dt>
            <dd className="mt-1 font-semibold">
              {latestBowler
                ? `${latestBowler.name}  ${latestBowler.wickets}/${latestBowler.runs}`
                : 'No bowler'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

export default Scoreboard
