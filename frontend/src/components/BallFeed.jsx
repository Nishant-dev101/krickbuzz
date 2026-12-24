export default function BallFeed({ balls, status }) {
  if (status === 'loading') {
    return <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4" aria-live="polite"><p>Loading match feed...</p></section>
  }
  if (status?.startsWith('error')) {
    return <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4" role="alert"><p>{status}</p></section>
  }
  if (!balls.length) {
    return <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4"><p>No balls yet.</p></section>
  }

  return (
    <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4" aria-label="Ball-by-ball feed">
      <ul className="m-0 list-none p-0">
        {balls.map((ball) => (
          <li key={ball.seq} className="grid gap-1 border-b border-gray-100 py-3 last:border-0">
            <strong>#{ball.seq} {ball.over}.{ball.ball}</strong>
            <span>{ball.bowler} to {ball.batter}: {ball.wicket ? 'WICKET' : ball.extraType ?? ball.runs}</span>
            {ball.commentary && <em className="text-gray-600">{ball.commentary}</em>}
          </li>
        ))}
      </ul>
    </section>
  )
}
