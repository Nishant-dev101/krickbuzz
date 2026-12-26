import { useEffect, useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../context/useAuth'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const buckets = ['0-5', '6-10', '11+']

const Predictions = ({ lastBallSeq, leaderboardUpdate }) => {
  const { token } = useAuth()
  const [nextTarget, setNextTarget] = useState({ seq: null, target: null })
  const [savedPrediction, setSavedPrediction] = useState(null)
  const [recent, setRecent] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(
            `${API}/api/matches/demo/predictions/next`,
          )
          const data = await response.json()
          if (!response.ok)
            throw new Error(data.error || 'Could not load the next over')
          if (!cancelled) {
            setNextTarget({ seq: lastBallSeq ?? 0, target: data.target })
            setError('')
          }
        } catch (err) {
          if (!cancelled) {
            setNextTarget({ seq: lastBallSeq ?? 0, target: null })
            setError(err.message)
          }
        }
      },
      lastBallSeq ? 100 : 0,
    )

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [lastBallSeq])

  const targetIsCurrent = nextTarget.seq === (lastBallSeq ?? 0)
  const target = targetIsCurrent ? nextTarget.target : null

  useEffect(() => {
    if (!token || !target) return

    let cancelled = false
    apiRequest(
      `/api/matches/demo/predictions?cycle=${target.cycle}&innings=${target.innings}&over=${target.over}`,
    )
      .then(({ prediction: saved }) => {
        if (!cancelled) setSavedPrediction({ token, prediction: saved })
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [target, token])

  useEffect(() => {
    if (!token) return

    let cancelled = false
    apiRequest('/api/matches/demo/predictions/recent')
      .then(({ prediction: recent }) => {
        if (!cancelled) setRecent({ token, prediction: recent })
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })

    return () => {
      cancelled = true
    }
  }, [leaderboardUpdate, token])

  const prediction =
    savedPrediction?.token === token &&
    savedPrediction.prediction?.cycle === target?.cycle &&
    savedPrediction.prediction?.innings === target?.innings &&
    savedPrediction.prediction?.over === target?.over
      ? savedPrediction.prediction
      : null
  const recentPrediction = recent?.token === token ? recent.prediction : null

  const submitPrediction = async (bucket) => {
    setLoading(true)
    setError('')
    try {
      const { prediction: saved } = await apiRequest(
        '/api/matches/demo/predictions',
        {
          method: 'POST',
          body: { innings: target.innings, over: target.over, bucket },
        },
      )
      setSavedPrediction({ token, prediction: saved })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className="border-t-2 border-boundary bg-pitch-wash px-5 py-5"
      aria-label="Run prediction"
    >
      <h2 className="font-display text-2xl font-semibold">
        Pick the next over
      </h2>
      {!targetIsCurrent ? (
        <p className="mt-2 text-sm text-muted">Finding the next open over…</p>
      ) : target ? (
        <p className="mt-1 text-sm text-muted">
          Innings {target.innings}, over {target.over + 1}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted">
          There are no more overs to predict in this innings.
        </p>
      )}
      {!token && (
        <p className="mt-3 border-l-2 border-boundary px-3 text-sm text-ink">
          Sign in to make a prediction.
        </p>
      )}
      {prediction && (
        <div className="mt-4 border-l-2 border-boundary bg-white/70 px-3 py-2 text-sm">
          <p>
            Your pick: <strong>{prediction.bucket} runs</strong>
          </p>
          <p className="mt-0.5 text-muted">
            {prediction.points === null
              ? 'Points will be added when the over ends.'
              : `${prediction.points} points`}
          </p>
        </div>
      )}
      {recentPrediction && (
        <p className="mt-3 text-sm text-muted">
          Last result: innings {recentPrediction.innings}, over{' '}
          {recentPrediction.over + 1} — {recentPrediction.bucket} runs,{' '}
          {recentPrediction.points} points.
        </p>
      )}
      {error && (
        <p
          className="mt-3 border-l-2 border-wicket px-3 text-sm text-wicket"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="mt-4 grid grid-cols-3 gap-2">
        {buckets.map((bucket) => (
          <button
            className="border border-boundary/30 bg-white px-2 py-2.5 text-sm font-semibold text-boundary hover:border-boundary hover:bg-boundary hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
            disabled={!token || !target || Boolean(prediction) || loading}
            key={bucket}
            onClick={() => submitPrediction(bucket)}
            type="button"
          >
            {bucket} runs
          </button>
        ))}
      </div>
    </section>
  )
}

export default Predictions
