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
      <section
        className="mt-4 rounded-xl border border-gray-200 bg-white p-4"
        role="alert"
      >
        <p>{error}</p>
      </section>
    )
  if (!scorecard || !scorecard.innings.length) {
    return (
      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <p>No scorecard yet.</p>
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
      className="mt-4 rounded-xl border border-gray-200 bg-white p-4"
      aria-label="Current score"
      aria-live="polite"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">
        Innings {current.innings}
      </p>
      <div className="flex items-baseline gap-3">
        <strong className="text-4xl font-bold">
          {current.runs}/{current.wickets}
        </strong>
        <span className="text-gray-600">{current.overs} overs</span>
      </div>
      <p className="mt-2 text-gray-600">Run rate {current.runRate}</p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
        <dt className="font-semibold">Batting</dt>
        <dd>
          {latestBatter
            ? `${latestBatter.name} ${latestBatter.runs} (${latestBatter.balls})`
            : 'No batter'}
        </dd>
        <dt className="font-semibold">Bowling</dt>
        <dd>
          {latestBowler
            ? `${latestBowler.name} ${latestBowler.wickets}/${latestBowler.runs}`
            : 'No bowler'}
        </dd>
      </dl>
    </section>
  )
}

export default Scoreboard
