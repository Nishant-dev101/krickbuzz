export const buildFeedItems = (balls, summaries) => {
  const oldestSeq = balls.at(-1)?.seq ?? 0
  const ballItems = balls.map((ball) => ({
    type: 'ball',
    key: ball.seq,
    sortValue: ball.seq,
    ball,
  }))
  const summaryItems = summaries
    .filter((summary) => Number(summary.afterSeq) >= oldestSeq)
    .map((summary) => ({
      type: 'summary',
      key: `${summary.cycle}-${summary.innings}`,
      sortValue: Number(summary.afterSeq) + 0.5,
      summary,
    }))

  return [...ballItems, ...summaryItems].sort(
    (a, b) => b.sortValue - a.sortValue,
  )
}
