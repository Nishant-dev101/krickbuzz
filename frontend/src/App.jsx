import { useMatchFeed } from './hooks/useMatchFeed'
import Scoreboard from './components/Scoreboard'
import BallFeed from './components/BallFeed'
import AuthForm from './components/AuthForm'
import Predictions from './components/Predictions'
import Leaderboard from './components/Leaderboard'
import Chat from './components/Chat'
import AskMatch from './components/AskMatch'
import { useAuth } from './context/useAuth'

const App = () => {
  const { balls, status, leaderboard, chats } = useMatchFeed()
  const { token, user, logout } = useAuth()

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <svg
              aria-hidden="true"
              className="size-9 shrink-0"
              viewBox="0 0 36 36"
              fill="none"
            >
              <circle cx="18" cy="18" r="16" fill="#15583f" />
              <path
                d="M10 7.5c5.8 5.2 10.2 15.8 16 21M7 12c5.8 5.2 10.2 15.8 16 21"
                stroke="#d5eb86"
                strokeWidth="1.5"
              />
            </svg>
            <div>
              <h1 className="font-display text-2xl font-bold leading-none tracking-tight">
                krickbuzz
              </h1>
              <p className="mt-1 text-xs text-muted">Live match centre</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <p
              className="flex items-center gap-2 text-sm text-muted"
              aria-live="polite"
            >
              <span
                className={`size-2 rounded-full ${
                  status === 'live' ? 'bg-boundary' : 'bg-wicket'
                }`}
              />
              {status === 'live'
                ? 'Live'
                : status === 'reconnecting'
                  ? 'Reconnecting'
                  : status === 'loading'
                    ? 'Connecting'
                    : 'Feed unavailable'}
            </p>
            {token && (
              <button
                className="flex items-center gap-3 rounded-full border border-line px-3 py-1.5 text-sm hover:border-boundary"
                type="button"
                onClick={logout}
                aria-label={`Sign out${user ? ` ${user.name}` : ''}`}
              >
                {user?.name && <span className="font-medium">{user.name}</span>}
                <span className="text-muted">Sign out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <Scoreboard balls={balls} lastBallSeq={balls[0]?.seq} />
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
          <BallFeed balls={balls} status={status} />
          <aside className="space-y-5">
            {!token && <AuthForm />}
            <Predictions
              lastBallSeq={balls[0]?.seq}
              leaderboardUpdate={leaderboard}
            />
            <AskMatch />
            <Chat liveMessages={chats} />
            <Leaderboard updates={leaderboard} />
          </aside>
        </div>
      </main>
    </div>
  )
}

export default App
