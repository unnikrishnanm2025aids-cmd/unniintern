import { Server } from 'socket.io'
import { z } from 'zod'
import ChatMessage from '../models/ChatMessage.js'
import User from '../models/User.js'
import { getAuthTokenFromCookie } from '../middleware/authenticate.js'
import { verifyAuthToken } from './authService.js'

const chatPayloadSchema = z.strictObject({
  text: z.string().trim().min(1).max(500),
})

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

function acknowledge(callback, response) {
  if (typeof callback === 'function') callback(response)
}

export function attachSocketServer(httpServer, allowedOrigins) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  })

  io.use(async (socket, next) => {
    try {
      const token = getAuthTokenFromCookie(socket.handshake.headers.cookie)
      const claims = verifyAuthToken(token)
      if (!claims) return next(new Error('Authentication required.'))

      const user = await User.findById(claims.userId).select('name email role')
      if (!user) return next(new Error('Authentication required.'))

      socket.data.user = {
        id: String(user._id ?? user.id),
        name: user.name,
        role: user.role === 'admin' ? 'admin' : 'member',
      }
      return next()
    } catch {
      console.error('[socket authentication] Failed to authenticate a connection.')
      return next(new Error('Authentication failed.'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    socket.join('workspace:chat')
    socket.join(`user:${user.id}`)
    if (user.role === 'admin') socket.join('admins')

    socket.on('chat:send', async (payload, callback) => {
      const parsed = chatPayloadSchema.safeParse(payload)
      if (!parsed.success) {
        acknowledge(callback, { success: false, message: 'Enter a message up to 500 characters.' })
        return
      }

      try {
        const message = await ChatMessage.create({
          senderId: user.id,
          senderName: user.name,
          text: parsed.data.text,
        })
        const data = publicMessage(message)
        io.to('workspace:chat').emit('chat:message', data)
        acknowledge(callback, { success: true, data })
      } catch {
        console.error('[socket chat] Message could not be saved.')
        acknowledge(callback, { success: false, message: 'Message could not be sent. Please try again.' })
      }
    })
  })

  return io
}
