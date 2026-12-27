const StatusBanner = ({ status, error }) => {
  const isError = status === 'error'
  let label = 'Connecting…'
  if (isError) label = error || 'The live feed is unavailable.'
  else if (status === 'live') label = 'Live'
  else if (status === 'reconnecting') label = 'Reconnecting…'

  return (
    <p
      aria-live={isError ? 'assertive' : 'polite'}
      className={`flex min-w-0 items-center gap-2 text-sm ${
        isError ? 'text-wicket' : 'text-muted'
      }`}
      role={isError ? 'alert' : 'status'}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${
          status === 'live'
            ? 'live-pulse bg-boundary'
            : isError
              ? 'bg-wicket'
              : 'bg-muted'
        }`}
      />
      <span className="max-w-36 break-words">{label}</span>
    </p>
  )
}

export default StatusBanner
