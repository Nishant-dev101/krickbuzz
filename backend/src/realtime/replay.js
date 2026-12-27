export const REPLAY_BATCH_SIZE = 500

export const replayMissedBalls = async ({
  since,
  fetchBatch,
  buffer,
  isOpen,
  sendMessage,
}) => {
  let lastSeq = since

  while (isOpen()) {
    const balls = await fetchBatch(lastSeq)
    if (!isOpen()) return lastSeq

    for (const ball of balls) {
      if (!isOpen()) return lastSeq
      sendMessage({ type: 'ball', ...ball })
      lastSeq = ball.seq
    }

    if (balls.length < REPLAY_BATCH_SIZE) break
    await new Promise((resolve) => setImmediate(resolve))
  }

  if (!isOpen()) return lastSeq

  const messages = buffer.splice(0)
  const bufferedBalls = new Map()
  for (const message of messages) {
    if (
      message.type === 'ball' &&
      message.seq > lastSeq &&
      !bufferedBalls.has(message.seq)
    ) {
      bufferedBalls.set(message.seq, message)
    }
  }

  const sortedBalls = [...bufferedBalls.values()].sort(
    (a, b) => a.seq - b.seq,
  )
  let nextBallIndex = 0

  for (const message of messages) {
    if (!isOpen()) return lastSeq
    if (message.type !== 'ball') {
      sendMessage(message)
      continue
    }
    if (message.seq <= lastSeq) continue

    const ball = sortedBalls[nextBallIndex++]
    if (ball) {
      sendMessage(ball)
      lastSeq = ball.seq
    }
  }

  return lastSeq
}
