import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderName: { type: String, required: true, trim: true, maxlength: 100 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: true, strict: 'throw' },
)

chatMessageSchema.index({ createdAt: -1 })

export default mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatMessageSchema)
