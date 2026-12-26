const BallFeed = ({ balls, status }) => {
  if (status === 'loading') {
    return (
      <section className="bg-white px-5 py-6 sm:px-7" aria-live="polite">
        <p className="text-muted">Loading the latest deliveries…</p>
      </section>
    )
  }

  if (status?.startsWith('error')) {
    return (
      <section
        className="border-l-4 border-wicket bg-white px-5 py-6 sm:px-7"
        role="alert"
      >
        <h2 className="font-semibold">The live feed paused</h2>
        <p className="mt-1 text-sm text-muted">
          {status}. Reconnecting automatically.
        </p>
      </section>
    )
  }

  if (!balls.length) {
    return (
      <section className="bg-white px-5 py-6 sm:px-7">
        <h2 className="font-display text-2xl font-semibold">Ball by ball</h2>
        <p className="mt-2 text-sm text-muted">
          The first delivery will appear here.
        </p>
      </section>
    )
  }

  return (
    <section
      className="bg-white px-5 py-6 sm:px-7"
      aria-label="Ball-by-ball feed"
    >
      <header className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold">Ball by ball</h2>
          <p className="mt-1 text-sm text-muted">Latest deliveries first</p>
        </div>
        <span className="text-xs text-muted">{balls.length} shown</span>
      </header>
      <ul className="max-h-[42rem] divide-y divide-line overflow-y-auto">
        {balls.map((ball) => (
          <li
            key={ball.seq}
            className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-3"
          >
            <span className="score-digits text-lg font-bold text-boundary">
              {ball.over}.{ball.ball}
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">
                {ball.bowler} <span className="font-normal text-muted">to</span>{' '}
                {ball.batter}
              </p>
              {ball.commentary && (
                <p className="mt-0.5 text-sm text-muted">{ball.commentary}</p>
              )}
            </div>
            <span
              className={`min-w-14 text-right text-sm font-semibold ${
                ball.wicket ? 'text-wicket' : 'text-ink'
              }`}
            >
              {ball.wicket
                ? 'Wicket'
                : ball.extraType === 'wide'
                  ? 'Wide'
                  : ball.extraType === 'noball'
                    ? 'No ball'
                    : `${ball.runs} run${ball.runs === 1 ? '' : 's'}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default BallFeed
