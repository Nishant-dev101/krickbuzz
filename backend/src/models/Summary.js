import mongoose from 'mongoose'

const summarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true },
    afterSeq: { type: Number, required: true },
    runs: { type: Number, required: true },
    wickets: { type: Number, required: true },
    overs: { type: String, required: true },
    runRate: { type: Number, required: true },
    highlights: [{ type: String, required: true }],
  },
  { timestamps: true },
)

summarySchema.index(
  { matchId: 1, cycle: 1, innings: 1 },
  { unique: true },
)

export const Summary = mongoose.model('Summary', summarySchema)
