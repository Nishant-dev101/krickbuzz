import { Ball } from '../models/Ball.js'
import { Prediction } from '../models/Prediction.js'
import { User } from '../models/User.js'

const buckets = ['0-5', '6-10', '11+']

export const bucketForRuns = (runs) => {
  if (runs <= 5) return '0-5'
  if (runs <= 10) return '6-10'
  return '11+'
}

export const pointsForPrediction = (predicted, actual) => {
  if (predicted === actual) return 10
  const difference = Math.abs(
    buckets.indexOf(predicted) - buckets.indexOf(actual),
  )
  return difference === 1 ? 3 : 0
}

export const scoreOver = async (matchId, cycle, innings, over) => {
  const [result] = await Ball.aggregate([
    { $match: { matchId, cycle, innings, over } },
    {
      $group: {
        _id: null,
        runs: {
          $sum: {
            $add: [{ $ifNull: ['$runs', 0] }, { $ifNull: ['$extras', 0] }],
          },
        },
      },
    },
  ])
  const actual = bucketForRuns(result?.runs ?? 0)

  await Prediction.updateMany(
    { matchId, cycle, innings, over, points: null },
    [
      {
        $set: {
          points: {
            $switch: {
              branches: [
                { case: { $eq: ['$bucket', actual] }, then: 10 },
                {
                  case: {
                    $eq: [
                      {
                        $abs: {
                          $subtract: [
                            { $indexOfArray: [buckets, '$bucket'] },
                            buckets.indexOf(actual),
                          ],
                        },
                      },
                      1,
                    ],
                  },
                  then: 3,
                },
              ],
              default: 0,
            },
          },
        },
      },
    ],
    { updatePipeline: true },
  )
}

export const getLeaderboard = async (matchId) => {
  const leaderboard = await Prediction.aggregate([
    { $match: { matchId, points: { $ne: null } } },
    {
      $group: {
        _id: '$userId',
        points: { $sum: '$points' },
        predictions: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: '$user.name',
        points: 1,
        predictions: 1,
      },
    },
    { $sort: { points: -1, name: 1 } },
    { $limit: 10 },
  ])

  return leaderboard
}
