import mongoose from 'mongoose'

const predictionSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  cycle: { type: Number, required: true },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
  points: { type: Number, default: null },
  createdAt: { type: Date, default: Date.now },
})

predictionSchema.index(
  { matchId: 1, userId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true },
)

export const Prediction = mongoose.model('Prediction', predictionSchema)
