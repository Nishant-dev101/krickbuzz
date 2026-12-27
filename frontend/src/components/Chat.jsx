import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../api'
import { useAuth } from '../context/useAuth'

const mergeMessages = (...groups) => {
  const messages = new Map(
    groups.flat().map((message) => [message.id, message]),
  )
  return [...messages.values()]
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-50)
}

const Chat = ({ liveMessages }) => {
  const { token } = useAuth()
  const [history, setHistory] = useState([])
  const [sentMessages, setSentMessages] = useState([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const listRef = useRef(null)
  const messages = mergeMessages(history, liveMessages, sentMessages)

  useEffect(() => {
    let cancelled = false
    apiRequest('/api/matches/demo/chat?last=50')
      .then(({ messages: history }) => {
        if (!cancelled) {
          setHistory(history)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  const sendMessage = async (event) => {
    event.preventDefault()
    const messageText = text.trim()
    if (!messageText) return

    setLoading(true)
    setError('')
    try {
      const { message } = await apiRequest('/api/matches/demo/chat', {
        method: 'POST',
        body: { text: messageText },
      })
      setSentMessages((current) => mergeMessages(current, [message]))
      setText('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className="border-t-2 border-boundary bg-white px-5 py-5"
      aria-label="Fan chat"
    >
      <h2 className="font-display text-2xl font-semibold">Fan chat</h2>
      <ol
        ref={listRef}
        className="mt-3 max-h-64 space-y-2 overflow-y-auto"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {loadingHistory && (
          <li className="text-sm text-muted" role="status">
            Loading chat…
          </li>
        )}
        {!loadingHistory && !error && messages.length === 0 && (
          <li className="text-sm text-muted">
            No messages yet. Start the conversation.
          </li>
        )}
        {messages.map((message) => (
          <li className="text-sm" key={message.id}>
            <strong>{message.name}</strong>
            <span className="ml-2 break-words">{message.text}</span>
          </li>
        ))}
      </ol>
      {!token && (
        <p className="mt-3 text-sm text-muted">Sign in to join the chat.</p>
      )}
      <form className="mt-4 flex gap-2" onSubmit={sendMessage}>
        <label className="sr-only" htmlFor="chat-message">
          Write a message
        </label>
        <input
          className="min-w-0 flex-1 border border-line bg-paper px-3 py-2.5 text-sm"
          id="chat-message"
          name="message"
          maxLength={300}
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={!token || loading}
          placeholder="e.g. Great over…"
        />
        <button
          className="bg-boundary px-3 py-2.5 text-sm font-semibold text-white hover:bg-boundary-deep disabled:cursor-not-allowed disabled:opacity-50"
          type="submit"
          disabled={!token || loading || !text.trim()}
        >
          Send
        </button>
      </form>
      {error && (
        <p className="mt-3 text-sm text-wicket" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export default Chat
