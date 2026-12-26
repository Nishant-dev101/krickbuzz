import { useEffect, useRef, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const WS = import.meta.env.VITE_WS_URL || 'ws://localhost:5000'

export const useMatchFeed = () => {
  const [balls, setBalls] = useState([])
  const [status, setStatus] = useState('loading')
  const [leaderboard, setLeaderboard] = useState(null)
  const [chats, setChats] = useState([])
  const lastSeq = useRef(0)

  useEffect(() => {
    let ws
    let timer
    let retry = 0
    let stopped = false

    const addBall = (ball) => {
      if (ball.seq <= lastSeq.current) return
      lastSeq.current = ball.seq
      setBalls((previous) => [ball, ...previous])
    }

    const connect = () => {
      ws = new WebSocket(`${WS}/ws?matchId=demo&since=${lastSeq.current}`)

      ws.onopen = () => {
        retry = 0
        setStatus('live')
      }

      ws.onmessage = (message) => {
        const data = JSON.parse(message.data)
        if (data.type === 'ball') addBall(data)
        if (data.type === 'leaderboard') setLeaderboard(data.leaderboard)
        if (data.type === 'chat') {
          setChats((previous) => [...previous.slice(-49), data])
        }
        if (data.type === 'commentary') {
          setBalls((previous) =>
            previous.map((ball) =>
              ball.seq === data.seq ? { ...ball, commentary: data.text } : ball,
            ),
          )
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
      try {
        const response = await fetch(`${API}/api/matches/demo/balls?last=50`)
        const { balls: history } = await response.json()
        if (stopped) return
        if (history.length) {
          lastSeq.current = history[history.length - 1].seq
          setBalls([...history].reverse())
        }
      } catch (err) {
        console.error('history failed', err)
        setStatus('error loading history')
      }
      if (!stopped) connect()
    }

    init()

    return () => {
      stopped = true
      clearTimeout(timer)
      ws && ws.close()
    }
  }, [])

  return { balls, status, leaderboard, chats }
}
