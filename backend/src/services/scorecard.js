export const buildScorecard = (balls) => {
  const inningsMap = new Map()

  for (const ball of balls) {
    if (!inningsMap.has(ball.innings)) {
      inningsMap.set(ball.innings, {
        innings: ball.innings,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        extras: 0,
        batters: new Map(),
        bowlers: new Map(),
      })
    }

    const innings = inningsMap.get(ball.innings)
    const runs = Number(ball.runs || 0)
    const extras = Number(ball.extras || 0)
    innings.runs += runs + extras
    innings.extras += extras

    if (ball.wicket) innings.wickets++
    if (ball.legal) innings.legalBalls++

    if (!innings.batters.has(ball.batter)) {
      innings.batters.set(ball.batter, {
        name: ball.batter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
      })
    }
    const batter = innings.batters.get(ball.batter)
    batter.runs += runs
    if (ball.legal) batter.balls++
    if (ball.runs === 4) batter.fours++
    if (ball.runs === 6) batter.sixes++

    if (!innings.bowlers.has(ball.bowler)) {
      innings.bowlers.set(ball.bowler, {
        name: ball.bowler,
        legalBalls: 0,
        runs: 0,
        wickets: 0,
      })
    }
    const bowler = innings.bowlers.get(ball.bowler)
    if (ball.legal) bowler.legalBalls++
    bowler.runs += runs + extras
    if (ball.wicket) bowler.wickets++
  }

  const innings = [...inningsMap.keys()]
    .sort((a, b) => a - b)
    .map((inningsNumber) => {
      const item = inningsMap.get(inningsNumber)
      const completeOvers = Math.floor(item.legalBalls / 6)
      const remainingBalls = item.legalBalls % 6
      return {
        innings: item.innings,
        runs: item.runs,
        wickets: item.wickets,
        legalBalls: item.legalBalls,
        overs: `${completeOvers}.${remainingBalls}`,
        runRate: item.legalBalls
          ? Number(((item.runs * 6) / item.legalBalls).toFixed(2))
          : 0,
        extras: item.extras,
        batters: [...item.batters.values()],
        bowlers: [...item.bowlers.values()],
      }
    })

  return { innings }
}
