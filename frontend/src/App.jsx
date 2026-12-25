import { useMatchFeed } from './hooks/useMatchFeed'
import Scoreboard from './components/Scoreboard'
import BallFeed from './components/BallFeed'
import AuthForm from './components/AuthForm'
import { useAuth } from './context/useAuth'

const App = () => {
  const { balls, status } = useMatchFeed()
  const { token, user, logout } = useAuth()

  return (
    <main className="mx-auto w-[min(720px,calc(100%-2rem))] py-6 pb-12">
      <header className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Krikbuzz Live</h1>
        <p className="text-sm text-gray-600" aria-live="polite">
          {status}
        </p>
      </header>
      {token ? (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4">
          <p>{user ? `Signed in as ${user.name}` : 'Signed in'}</p>
          <button
            className="text-sm text-violet-800 underline"
            type="button"
            onClick={logout}
          >
            Sign out
          </button>
        </div>
      ) : (
        <AuthForm />
      )}
      <Scoreboard balls={balls} lastBallSeq={balls[0]?.seq} />
      <BallFeed balls={balls} status={status} />
    </main>
  )
}

export default App
