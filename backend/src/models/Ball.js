import mongoose from 'mongoose'

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    cycle: Number,
    innings: Number,
    over: Number,
    ball: Number,
    batter: String,
    bowler: String,
    runs: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    extraType: { type: String, default: null },
    wicket: { type: Boolean, default: false },
    legal: { type: Boolean, default: true },
    commentary: { type: String, default: null },
  },
  { timestamps: true },
)

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true })

export const Ball = mongoose.model('Ball', ballSchema)
