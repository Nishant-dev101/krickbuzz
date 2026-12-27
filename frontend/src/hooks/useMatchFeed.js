import { useEffect, useRef, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const WS = import.meta.env.VITE_WS_URL || 'ws://localhost:5000'
const PAGE_SIZE = 30
const MAX_BALLS = 200

export const mergeSummaries = (...groups) => {
  const summaries = new Map(
    groups
      .flat()
      .filter(Boolean)
      .map((summary) => [
        `${summary.cycle}-${summary.innings}`,
        summary,
      ]),
  )
  return [...summaries.values()].sort(
    (a, b) => Number(a.afterSeq) - Number(b.afterSeq),
  )
}

export const useMatchFeed = () => {
  const [balls, setBalls] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [leaderboard, setLeaderboard] = useState(null)
  const [chats, setChats] = useState([])
  const [summaries, setSummaries] = useState([])
  const [banner, setBanner] = useState(null)
  const [hasMoreBalls, setHasMoreBalls] = useState(true)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const lastSeq = useRef(0)
  const bannerTimer = useRef(null)
  const summariesRef = useRef([])
  const ballsRef = useRef([])
  const commentaryBySeq = useRef(new Map())
  const loadingOlderRef = useRef(false)

  const setFeedBalls = (balls) => {
    const next = balls.map((ball) => {
      const commentary = commentaryBySeq.current.get(ball.seq)
      if (commentary !== undefined) return { ...ball, commentary }
      if (ball.commentary) {
        commentaryBySeq.current.set(ball.seq, ball.commentary)
      }
      return ball
    })
    const visibleSeqs = new Set(next.map((ball) => ball.seq))

    for (const seq of commentaryBySeq.current.keys()) {
      if (!visibleSeqs.has(seq)) commentaryBySeq.current.delete(seq)
    }

    ballsRef.current = next
    setBalls(next)
  }

  const dismissBanner = () => {
    clearTimeout(bannerTimer.current)
    bannerTimer.current = null
    setBanner(null)
  }

  const loadOlder = async () => {
    if (loadingOlderRef.current) return
    loadingOlderRef.current = true
    setLoadingOlder(true)

    try {
      const oldest = ballsRef.current.at(-1)?.seq
      if (!oldest) return

      const response = await fetch(
        `${API}/api/matches/demo/balls?before=${oldest}&last=${PAGE_SIZE}`,
      )
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Failed to load older deliveries')
      }

      const existing = new Set(ballsRef.current.map((ball) => ball.seq))
      const older = [...data.balls]
        .reverse()
        .filter((ball) => !existing.has(ball.seq))
      const next = [...ballsRef.current, ...older].slice(0, MAX_BALLS)
      setFeedBalls(next)
      setHasMoreBalls(
        data.balls.length === PAGE_SIZE && next.length < MAX_BALLS,
      )
    } catch (err) {
      setError(err.message)
    } finally {
      loadingOlderRef.current = false
      setLoadingOlder(false)
    }
  }

  useEffect(() => {
    let ws
    let timer
    let retry = 0
    let stopped = false

    const fetchSummaries = async () => {
      try {
        const response = await fetch(
          `${API}/api/matches/demo/summaries?last=20`,
        )
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Failed to fetch summaries')
        if (!stopped) {
          const merged = mergeSummaries(
            summariesRef.current,
            data.summaries,
          )
          summariesRef.current = merged
          setSummaries(merged)
        }
      } catch (err) {
        if (!stopped) console.error('summary history failed', err)
      }
    }

    const addBall = (ball) => {
      if (ball.seq <= lastSeq.current) return
      lastSeq.current = ball.seq
      const next = [ball, ...ballsRef.current].slice(0, MAX_BALLS)
      setFeedBalls(next)
    }

    const connect = () => {
      ws = new WebSocket(`${WS}/ws?matchId=demo&since=${lastSeq.current}`)

      ws.onopen = () => {
        retry = 0
        setStatus('live')
        setError('')
        void fetchSummaries()
      }

      ws.onmessage = (message) => {
        try {
          const data = JSON.parse(message.data)
          if (data.type === 'ball') addBall(data)
          if (data.type === 'leaderboard') setLeaderboard(data.leaderboard)
          if (data.type === 'chat') {
            setChats((previous) => [...previous.slice(-49), data])
          }
          if (data.type === 'summary') {
            const key = `${data.cycle}-${data.innings}`
            const exists = summariesRef.current.some(
              (summary) =>
                `${summary.cycle}-${summary.innings}` === key,
            )
            if (!exists) {
              const merged = mergeSummaries(summariesRef.current, [data])
              summariesRef.current = merged
              setSummaries(merged)
              clearTimeout(bannerTimer.current)
              setBanner(data)
              bannerTimer.current = setTimeout(() => {
                setBanner(null)
                bannerTimer.current = null
              }, 10_000)
            }
          }
          if (data.type === 'commentary') {
            commentaryBySeq.current.set(data.seq, data.text)
            setFeedBalls(ballsRef.current)
          }
        } catch {
          setError('Received an invalid live-feed update.')
          setStatus('error')
          ws.close()
        }
      }

      ws.onclose = () => {
        if (stopped) return
        setStatus('reconnecting')
        const delay = Math.min(1000 * 2 ** retry++, 10000) + Math.random() * 500
        timer = setTimeout(connect, delay)
      }
      ws.onerror = () => ws.close()
    }

    const init = async () => {
      await fetchSummaries()
      try {
        const response = await fetch(
          `${API}/api/matches/demo/balls?last=${PAGE_SIZE}`,
        )
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || 'Could not load the recent deliveries')
        }
        const { balls: history } = data
        if (stopped) return
        if (history.length) {
          lastSeq.current = history[history.length - 1].seq
          const next = [...history].reverse().slice(0, MAX_BALLS)
          setFeedBalls(next)
          setHasMoreBalls(history.length === PAGE_SIZE)
        }
      } catch (err) {
        if (!stopped) {
          setError(err.message)
          setStatus('error')
        }
      }
      if (!stopped) connect()
    }

    init()

    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(bannerTimer.current)
      ws && ws.close()
    }
  }, [])

  return {
    balls,
    status,
    error,
    leaderboard,
    chats,
    summaries,
    banner,
    dismissBanner,
    hasMoreBalls,
    loadingOlder,
    loadOlder,
  }
}
