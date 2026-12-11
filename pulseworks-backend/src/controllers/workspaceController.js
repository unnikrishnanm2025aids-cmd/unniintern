import Activity from '../models/Activity.js'
import ChatMessage from '../models/ChatMessage.js'
import { publicActivity } from '../services/activityService.js'

function publicMessage(message) {
  const record = message.toObject ? message.toObject() : message
  return {
    id: String(record._id ?? record.id),
    senderId: String(record.senderId),
    senderName: record.senderName,
    text: record.text,
    createdAt: record.createdAt,
  }
}

export async function listActivity(req, res) {
  const filter = req.user.role === 'admin' ? {} : { ownerId: req.user.id }
  const activities = await Activity.find(filter)
    .sort({ createdAt: -1 })
    .limit(50)
  return res.json({ success: true, data: activities.map(publicActivity) })
}

export async function listChatMessages(_req, res) {
  const messages = await ChatMessage.find({})
    .sort({ createdAt: -1 })
    .limit(50)
  return res.json({ success: true, data: messages.reverse().map(publicMessage) })
}
