import { useEffect, useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../context/useAuth'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const buckets = ['0-5', '6-10', '11+']

const predictionOutcome = (points) => {
  if (points === null) {
    return {
      label: 'Waiting for result',
      message: 'Points are added when the over ends.',
      border: 'border-boundary',
      labelColor: 'text-boundary',
      badge: '',
    }
  }

  if (points === 10) {
    return {
      label: 'Correct pick',
      message: 'You picked the right run range.',
      border: 'border-boundary',
      labelColor: 'text-boundary',
      badge: 'bg-pitch-wash text-boundary',
    }
  }

  if (points === 3) {
    return {
      label: 'Close pick',
      message: 'You were one run range away.',
      border: 'border-boundary',
      labelColor: 'text-boundary',
      badge: 'bg-pitch-wash text-boundary',
    }
  }

  return {
    label: 'Wrong pick',
    message: 'No points this over.',
    border: 'border-wicket',
    labelColor: 'text-wicket',
    badge: 'bg-wicket/10 text-wicket',
  }
}

const PredictionFeedback = ({ prediction, showOver = false }) => {
  if (!prediction) return null

  const outcome = predictionOutcome(prediction.points)

  return (
    <div
      className={`mt-4 border-l-4 bg-white px-4 py-3 ${outcome.border}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          {showOver && (
            <p className="text-xs font-medium text-muted">
              Last result · Innings {prediction.innings}, over{' '}
              {prediction.over + 1}
            </p>
          )}
          <p
            className={`font-semibold ${outcome.labelColor} ${
              showOver ? 'mt-1' : ''
            }`}
          >
            {outcome.label}
          </p>
          <p className="mt-1 text-sm text-ink">
            Your pick: <strong>{prediction.bucket} runs</strong>
          </p>
          <p className="mt-1 text-sm text-muted">{outcome.message}</p>
        </div>
        {prediction.points !== null && (
          <span
            className={`shrink-0 px-2 py-1 text-sm font-bold ${
              outcome.badge
            }`}
          >
            {prediction.points} pts
          </span>
        )}
      </div>
    </div>
  )
}

const Predictions = ({ matchPosition, leaderboardUpdate }) => {
  const { token } = useAuth()
  const [nextTarget, setNextTarget] = useState(null)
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
            setNextTarget(data.target)
            setError('')
          }
        } catch (err) {
          if (!cancelled) {
            setNextTarget(null)
            setError(err.message)
          }
        }
      },
      matchPosition === 'waiting' ? 0 : 150,
    )

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [matchPosition])

  const target = nextTarget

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
      {target ? (
        <p className="mt-1 text-sm text-muted">
          Innings {target.innings}, over {target.over + 1}
        </p>
      ) : !error ? (
        <p className="mt-1 text-sm text-muted">
          There are no more overs to predict in this innings.
        </p>
      ) : null}
      {!token && (
        <p className="mt-3 border-l-2 border-boundary px-3 text-sm text-ink">
          Sign in to make a prediction.
        </p>
      )}
      <PredictionFeedback prediction={prediction} />
      <PredictionFeedback prediction={recentPrediction} showOver />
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
            disabled={
              !token || !target || Boolean(prediction) || loading
            }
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
