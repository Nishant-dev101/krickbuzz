const SummaryBanner = ({ summary, onDismiss }) => {
  if (!summary) return null

  return (
    <section
      aria-live="polite"
      className="mb-4 border border-boundary bg-boundary px-4 py-4 text-white sm:px-5"
      role="status"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">
            Innings {summary.innings} complete
          </p>
          <p className="mt-1 font-display text-2xl font-bold">
            {summary.runs}/{summary.wickets} ({summary.overs} ov)
          </p>
          <p className="mt-1 text-sm text-white/80">
            Run rate {summary.runRate}
          </p>
        </div>
        <button
          aria-label="Dismiss innings summary"
          className="shrink-0 border border-white/40 px-3 py-2 text-sm font-semibold text-white hover:bg-white hover:text-boundary"
          onClick={onDismiss}
          type="button"
        >
          Dismiss
        </button>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-white/90">
        {summary.highlights.map((highlight) => (
          <li key={highlight}>{highlight}</li>
        ))}
      </ul>
    </section>
  )
}

export default SummaryBanner
