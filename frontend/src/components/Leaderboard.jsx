import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const Leaderboard = ({ updates }) => {
  const [leaderboard, setLeaderboard] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    fetch(`${API}/api/matches/demo/leaderboard`)
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok)
          throw new Error(data.error || 'Could not load leaderboard')
        if (!cancelled) setLeaderboard(data.leaderboard)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const entries = updates ?? leaderboard

  return (
    <section
      className="border-t border-line bg-white px-5 py-5"
      aria-label="Leaderboard"
      aria-live="polite"
    >
      <h2 className="font-display text-2xl font-semibold">Top fans</h2>
      <p className="mt-1 text-sm text-muted">
        Points from scored over predictions
      </p>
      {error && (
        <p className="mt-3 text-sm text-wicket" role="alert">
          {error}
        </p>
      )}
      {!entries && !error && (
        <p className="mt-3 text-sm text-muted">Loading the leaderboard…</p>
      )}
      {entries?.length === 0 && (
        <p className="mt-3 text-sm text-muted">
          The first scored prediction will appear here.
        </p>
      )}
      {entries?.length > 0 && (
        <ol className="mt-3 divide-y divide-line">
          {entries.map((entry, index) => (
            <li
              className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 py-3"
              key={entry.userId}
            >
              <span className="score-digits text-lg font-bold text-muted">
                {index + 1}
              </span>
              <span className="truncate font-medium">{entry.name}</span>
              <span className="text-right">
                <strong className="text-boundary">{entry.points}</strong>
                <span className="ml-1 text-xs text-muted">pts</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default Leaderboard
