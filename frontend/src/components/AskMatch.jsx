import { useState } from 'react'
import { apiRequest } from '../api'

const examples = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'How many wickets has Starc taken?',
  'How many runs has Gill scored?',
  "What's the current score?",
  'What is the run rate?',
  'Who has hit the most sixes?',
]

const AskMatch = () => {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submitQuestion = async (event) => {
    event.preventDefault()
    const questionText = question.trim()
    if (!questionText || loading) return

    setLoading(true)
    setError('')
    setAnswer('')
    try {
      const result = await apiRequest('/api/matches/demo/ask', {
        method: 'POST',
        body: { question: questionText },
      })
      setAnswer(result.answer)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className="border-t-2 border-boundary bg-pitch-wash px-5 py-5"
      aria-label="Ask the match"
    >
      <h2 className="font-display text-2xl font-semibold">Ask the match</h2>
      <p className="mt-1 text-sm text-muted">
        Answers use this match loop&apos;s recorded deliveries.
      </p>
      {!answer && !error && !loading && (
        <p className="mt-3 text-sm text-muted">
          Ask about the score, run rate, or a player&apos;s stats.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {examples.map((example) => (
          <button
            className="border border-boundary/30 bg-white px-2 py-1 text-left text-xs text-boundary hover:border-boundary"
            key={example}
            type="button"
            disabled={loading}
            onClick={() => {
              setQuestion(example)
              setError('')
              setAnswer('')
            }}
          >
            {example}
          </button>
        ))}
      </div>
      <form className="mt-4 flex gap-2" onSubmit={submitQuestion}>
        <label className="sr-only" htmlFor="match-question">
          Ask a question about the match
        </label>
        <input
          className="min-w-0 flex-1 border border-line bg-white px-3 py-2.5 text-sm"
          id="match-question"
          name="question"
          maxLength={200}
          autoComplete="off"
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value)
            setError('')
            setAnswer('')
          }}
          disabled={loading}
          placeholder="e.g. Who scored most runs…"
          required
        />
        <button
          className="bg-boundary px-3 py-2.5 text-sm font-semibold text-white hover:bg-boundary-deep disabled:cursor-not-allowed disabled:opacity-50"
          type="submit"
          disabled={loading || !question.trim()}
        >
          Ask
        </button>
      </form>
      {loading && (
        <p className="mt-3 text-sm text-muted" role="status">
          Checking the scorebook…
        </p>
      )}
      {answer && (
        <p
          className="mt-3 border-l-2 border-boundary bg-white/70 px-3 py-2 text-sm"
          aria-live="polite"
        >
          {answer}
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-wicket" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export default AskMatch
