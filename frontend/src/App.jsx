import { useMatchFeed } from './hooks/useMatchFeed'

function App() {
  const { balls, status } = useMatchFeed()

  return (
    <>
      <h1>Krikbuzz Live</h1>
      <p>{status}</p>
      <ul>
        {balls.map((b) => (
          <li key={b.seq}>
            #{b.seq} {b.over}.{b.ball} {b.bowler} to {b.batter}:{' '}
            {b.wicket ? 'WICKET' : b.extraType ?? b.runs}
          </li>
        ))}
      </ul>
    </>
  )
}

export default App