import { useMatchFeed } from './hooks/useMatchFeed'
import Scoreboard from './components/Scoreboard'
import BallFeed from './components/BallFeed'

function App() {
  const { balls, status } = useMatchFeed()

  return (
    <main className="mx-auto w-[min(720px,calc(100%-2rem))] py-6 pb-12">
      <header className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Krikbuzz Live</h1>
        <p className="text-sm text-gray-600" aria-live="polite">{status}</p>
      </header>
      <Scoreboard lastBallSeq={balls[0]?.seq} />
      <BallFeed balls={balls} status={status} />
    </main>
  )
}

export default App