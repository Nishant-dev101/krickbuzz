import { useState } from 'react'
import { useMatchFeed } from './hooks/useMatchFeed'
import Scoreboard from './components/Scoreboard'
import BallFeed from './components/BallFeed'
import AuthForm from './components/AuthForm'
import Predictions from './components/Predictions'
import Leaderboard from './components/Leaderboard'
import Chat from './components/Chat'
import AskMatch from './components/AskMatch'
import Tabs from './components/Tabs'
import StatusBanner from './components/StatusBanner'
import { useAuth } from './context/useAuth'
import SummaryBanner from './components/SummaryBanner'

const App = () => {
  const {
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
  } = useMatchFeed()
  const { token, user, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('live')
  const latestBall = balls[0]
  const matchPosition = latestBall
    ? `${latestBall.cycle}-${latestBall.innings}-${latestBall.over}`
    : 'waiting'
  const scoreRefreshKey = latestBall?.seq ?? 'waiting'
  const tabs = [
    { id: 'live', label: 'Live' },
    { id: 'predict', label: 'Predict' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'chat', label: 'Chat' },
    { id: 'ask', label: 'Ask' },
  ]

  return (
    <div className="min-h-screen">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-boundary"
        href="#main-content"
      >
        Skip to content
      </a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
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
              <p className="mt-1 text-xs text-muted">
                India vs Australia · Live
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <StatusBanner status={status} error={error} />
            {token && (
              <button
                className="flex shrink-0 items-center gap-2 rounded-full border border-line px-2 py-1.5 text-xs hover:border-boundary sm:gap-3 sm:px-3 sm:text-sm"
                type="button"
                onClick={logout}
                aria-label={`Sign out${user ? ` ${user.name}` : ''}`}
              >
                {user?.name && (
                  <span className="hidden max-w-24 truncate font-medium sm:inline">
                    {user.name}
                  </span>
                )}
                <span className="text-muted">Sign out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        className="mx-auto max-w-[1180px] px-3 pb-10 pt-4 sm:px-6 sm:pt-8 lg:px-8"
        id="main-content"
        tabIndex={-1}
      >
        {!token && (
          <div className="mb-5">
            <AuthForm />
          </div>
        )}
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
        <div className="mt-4">
          <section
            aria-labelledby="tab-live"
            className={`space-y-4 ${activeTab === 'live' ? 'panel-enter' : ''}`}
            hidden={activeTab !== 'live'}
            id="panel-live"
            role="tabpanel"
            tabIndex={0}
          >
            <SummaryBanner summary={banner} onDismiss={dismissBanner} />
            <Scoreboard scoreRefreshKey={scoreRefreshKey} />
            <BallFeed
              balls={balls}
              status={status}
              error={error}
              summaries={summaries}
              hasMore={hasMoreBalls}
              loadingOlder={loadingOlder}
              onLoadOlder={loadOlder}
            />
          </section>
          <section
            aria-labelledby="tab-predict"
            className={activeTab === 'predict' ? 'panel-enter' : ''}
            hidden={activeTab !== 'predict'}
            id="panel-predict"
            role="tabpanel"
            tabIndex={0}
          >
            <Predictions
              matchPosition={matchPosition}
              leaderboardUpdate={leaderboard}
            />
          </section>
          <section
            aria-labelledby="tab-leaderboard"
            className={activeTab === 'leaderboard' ? 'panel-enter' : ''}
            hidden={activeTab !== 'leaderboard'}
            id="panel-leaderboard"
            role="tabpanel"
            tabIndex={0}
          >
            <Leaderboard updates={leaderboard} />
          </section>
          <section
            aria-labelledby="tab-chat"
            className={activeTab === 'chat' ? 'panel-enter' : ''}
            hidden={activeTab !== 'chat'}
            id="panel-chat"
            role="tabpanel"
            tabIndex={0}
          >
            <Chat liveMessages={chats} />
          </section>
          <section
            aria-labelledby="tab-ask"
            className={activeTab === 'ask' ? 'panel-enter' : ''}
            hidden={activeTab !== 'ask'}
            id="panel-ask"
            role="tabpanel"
            tabIndex={0}
          >
            <AskMatch />
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
