import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  text: { type: String, required: true, maxlength: 300 },
  createdAt: { type: Date, default: Date.now },
})

messageSchema.index({ matchId: 1, createdAt: -1 })

export const Message = mongoose.model('Message', messageSchema)
