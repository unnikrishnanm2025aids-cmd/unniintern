import mongoose from 'mongoose'

const activitySchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true, trim: true, maxlength: 100 },
    taskId: { type: String, required: true, maxlength: 24 },
    taskTitle: { type: String, required: true, trim: true, maxlength: 80 },
    action: {
      type: String,
      enum: ['created', 'updated', 'deleted'],
      required: true,
    },
  },
  { timestamps: true, strict: 'throw' },
)

activitySchema.index({ createdAt: -1 })

export default mongoose.models.Activity || mongoose.model('Activity', activitySchema)
