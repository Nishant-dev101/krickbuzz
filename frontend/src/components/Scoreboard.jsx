import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const Scoreboard = ({ scoreRefreshKey }) => {
  const [scorecard, setScorecard] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    let timer

    const load = async () => {
      setError('')
      try {
        const response = await fetch(`${API}/api/matches/demo/scorecard`)
        const data = await response.json()
        if (
          response.status === 404 &&
          data.error === 'No balls found'
        ) {
          if (!cancelled) setScorecard({ innings: [] })
          return
        }
        if (!response.ok)
          throw new Error(data.error || 'Failed to load scorecard')
        if (!cancelled) setScorecard(data)
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    timer = setTimeout(load, scoreRefreshKey === 'waiting' ? 0 : 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [scoreRefreshKey])

  if (error)
    return (
      <section className="border-l-4 border-wicket bg-white p-5" role="alert">
        <h2 className="font-semibold">Score unavailable</h2>
        <p className="mt-1 text-sm text-muted">{error}</p>
      </section>
    )
  if (loading && !scorecard) {
    return (
      <section
        className="border-l-4 border-score-lime bg-boundary p-6 text-white"
        aria-live="polite"
      >
        <p className="text-sm text-white/75">India vs Australia · T20</p>
        <h2 className="mt-2 font-display text-2xl font-semibold">
          Loading score...
        </h2>
      </section>
    )
  }
  if (!scorecard || !scorecard.innings.length) {
    return (
      <section className="border-l-4 border-score-lime bg-boundary p-6 text-white">
        <p className="text-sm text-white/75">India vs Australia · T20</p>
        <h2 className="mt-2 font-display text-3xl font-semibold">
          Waiting for the first ball
        </h2>
      </section>
    )
  }

  const current = scorecard.innings.at(-1)
  const latestBall = scorecard.latestBall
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
            India vs Australia · T20 · Cycle {scorecard.cycle}
          </p>
          <h2
            className="mt-3 font-display text-5xl font-bold leading-none tracking-tight sm:text-7xl"
          >
            <span>
              {current.runs}
              <span className="mx-2 text-score-lime/70">/</span>
              {current.wickets}
            </span>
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
