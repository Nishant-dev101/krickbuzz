const SummaryCard = ({ summary }) => (
  <li className="feed-summary my-4 border border-boundary/30 bg-pitch-wash px-4 py-5 sm:px-5">
    <p className="text-xs font-bold uppercase tracking-wide text-boundary">
      Innings {summary.innings} complete
    </p>
    <p className="mt-2 font-display text-3xl font-bold leading-none">
      {summary.runs}/{summary.wickets}
      <span className="ml-2 text-base font-semibold text-muted">
        {summary.overs} ov
      </span>
    </p>
    <p className="mt-2 text-sm text-muted">
      Run rate {summary.runRate}
    </p>
    <ul className="mt-3 space-y-1 text-sm">
      {summary.highlights.map((highlight) => (
        <li key={highlight}>{highlight}</li>
      ))}
    </ul>
  </li>
)

export default SummaryCard
