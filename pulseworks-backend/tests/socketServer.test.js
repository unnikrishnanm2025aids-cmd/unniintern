import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createServer } from 'node:http'
import { io as createClient } from 'socket.io-client'
import { signAuthToken } from '../src/services/authService.js'

const mocks = vi.hoisted(() => ({
  User: { findById: vi.fn() },
  ChatMessage: { create: vi.fn() },
}))

vi.mock('../src/models/User.js', () => ({ default: mocks.User }))
vi.mock('../src/models/ChatMessage.js', () => ({ default: mocks.ChatMessage }))

import { attachSocketServer } from '../src/services/socketServer.js'

const userId = '64b000000000000000000099'
const user = { _id: userId, name: 'Member One', role: 'member' }
let server
let socketServer
let client

function userQuery(value) {
  const query = {
    select: vi.fn(() => query),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
  return query
}

async function startSocketServer() {
  server = createServer()
  socketServer = attachSocketServer(server, ['http://localhost:5173'])
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${server.address().port}`
}

async function connectClient(url, authenticated = true) {
  client = createClient(url, {
    forceNew: true,
    reconnection: false,
    transports: ['websocket'],
    ...(authenticated
      ? { extraHeaders: { Cookie: `pulseworks_session=${signAuthToken(userId)}` } }
      : {}),
  })
  return new Promise((resolve, reject) => {
    client.once('connect', resolve)
    client.once('connect_error', reject)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-thirty-two-characters'
  mocks.User.findById.mockReturnValue(userQuery(user))
  mocks.ChatMessage.create.mockImplementation(async (values) => ({
    _id: '64b000000000000000000001',
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    ...values,
  }))
})

afterEach(async () => {
  client?.close()
  if (socketServer) {
    await new Promise((resolve) => socketServer.close(resolve))
  }
})

describe('authenticated Socket.IO workspace chat', () => {
  it('rejects connections without the authenticated session cookie', async () => {
    const url = await startSocketServer()
    await expect(connectClient(url, false)).rejects.toMatchObject({
      message: 'Authentication required.',
    })
    expect(mocks.User.findById).not.toHaveBeenCalled()
  })

  it('persists and broadcasts validated messages from authenticated users', async () => {
    const url = await startSocketServer()
    await connectClient(url)

    const messageEvent = new Promise((resolve) => client.once('chat:message', resolve))
    const acknowledgement = new Promise((resolve) => {
      client.emit('chat:send', { text: '  Ready to ship?  ' }, resolve)
    })

    await expect(acknowledgement).resolves.toMatchObject({
      success: true,
      data: { senderId: userId, text: 'Ready to ship?' },
    })
    await expect(messageEvent).resolves.toMatchObject({
      senderId: userId,
      senderName: 'Member One',
      text: 'Ready to ship?',
    })
    expect(mocks.ChatMessage.create).toHaveBeenCalledWith({
      senderId: userId,
      senderName: 'Member One',
      text: 'Ready to ship?',
    })
  })

  it('rejects blank and oversized messages without saving them', async () => {
    const url = await startSocketServer()
    await connectClient(url)

    const blankAcknowledgement = new Promise((resolve) => {
      client.emit('chat:send', { text: '   ' }, resolve)
    })
    await expect(blankAcknowledgement).resolves.toMatchObject({ success: false })

    const oversizedAcknowledgement = new Promise((resolve) => {
      client.emit('chat:send', { text: 'x'.repeat(501) }, resolve)
    })
    await expect(oversizedAcknowledgement).resolves.toMatchObject({ success: false })
    expect(mocks.ChatMessage.create).not.toHaveBeenCalled()
  })
})
