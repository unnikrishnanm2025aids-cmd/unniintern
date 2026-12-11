import { jest } from '@jest/globals'
import request from 'supertest'

const userId = '64b000000000000000000099'
const adminId = '64b000000000000000000002'
const taskId = '64b000000000000000000001'

const mocks = {
  User: {
    create: jest.fn(),
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    exists: jest.fn(),
  },
  Task: {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findOneAndDelete: jest.fn(),
    countDocuments: jest.fn(),
  },
  Activity: { create: jest.fn() },
  ChatMessage: { find: jest.fn() },
  AdminBootstrap: {
    findOneAndUpdate: jest.fn(),
    deleteOne: jest.fn(),
  },
}

jest.unstable_mockModule('../src/models/User.js', () => ({ default: mocks.User }))
jest.unstable_mockModule('../src/models/Task.js', () => ({ default: mocks.Task }))
jest.unstable_mockModule('../src/models/Activity.js', () => ({ default: mocks.Activity }))
jest.unstable_mockModule('../src/models/ChatMessage.js', () => ({ default: mocks.ChatMessage }))
jest.unstable_mockModule('../src/models/AdminBootstrap.js', () => ({ default: mocks.AdminBootstrap }))

const { createApp } = await import('../src/app.js')
const { signAuthToken } = await import('../src/services/authService.js')

function queryResult(value) {
  const query = {
    select: jest.fn(() => query),
    sort: jest.fn(() => query),
    skip: jest.fn(() => query),
    limit: jest.fn(() => query),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
  return query
}

function makeUser(overrides = {}) {
  return {
    _id: userId,
    name: 'Alex Morgan',
    email: 'alex@example.com',
    role: 'member',
    createdAt: new Date('2026-11-30T00:00:00.000Z'),
    updatedAt: new Date('2026-11-30T00:00:00.000Z'),
    ...overrides,
  }
}

function makeTask(overrides = {}) {
  return {
    _id: taskId,
    title: 'Cover routes',
    description: '',
    category: 'Product',
    status: 'pending',
    priority: 'medium',
    dueDate: null,
    assignedTo: null,
    attachments: [],
    createdBy: adminId,
    createdAt: new Date('2026-11-30T00:00:00.000Z'),
    updatedAt: new Date('2026-11-30T00:00:00.000Z'),
    ...overrides,
  }
}

function adminRequest(app, method, path) {
  const token = signAuthToken(adminId)
  return request(app)[method](path).set('Cookie', `pulseworks_session=${token}`)
}

let app
let users
let currentTask

beforeEach(() => {
  jest.clearAllMocks()
  process.env.FRONTEND_ORIGINS = 'http://localhost:5173'
  process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-thirty-two-characters'
  process.env.ADMIN_BOOTSTRAP_SECRET = 'test-admin-bootstrap-secret-with-at-least-32-chars'

  users = new Map([
    [adminId, makeUser({ _id: adminId, role: 'admin', email: 'admin@example.com' })],
    [userId, makeUser()],
  ])
  currentTask = makeTask()

  mocks.User.create.mockImplementation(async (values) => {
    const user = makeUser(values)
    users.set(String(user._id), user)
    return user
  })
  mocks.User.findById.mockImplementation((id) => queryResult(users.get(String(id)) || null))
  mocks.User.findByIdAndUpdate.mockImplementation(async (id, changes) => {
    const updated = makeUser({ ...users.get(String(id)), ...changes })
    users.set(String(id), updated)
    return updated
  })
  mocks.User.findByIdAndDelete.mockImplementation(async (id) => users.get(String(id)) || null)
  mocks.User.find.mockReturnValue(queryResult([users.get(userId)]))
  mocks.User.findOne.mockReturnValue(queryResult(null))
  mocks.User.countDocuments.mockResolvedValue(2)
  mocks.User.exists.mockResolvedValue(null)

  mocks.Task.create.mockImplementation(async (values) => {
    currentTask = makeTask(values)
    return currentTask
  })
  mocks.Task.find.mockReturnValue(queryResult([currentTask]))
  mocks.Task.findOne.mockReturnValue(queryResult(currentTask))
  mocks.Task.findOneAndUpdate.mockImplementation(async (_filter, changes) => {
    currentTask = makeTask({ ...currentTask, ...changes })
    return currentTask
  })
  mocks.Task.findOneAndDelete.mockImplementation(async () => currentTask)
  mocks.Task.countDocuments.mockResolvedValue(1)
  mocks.Activity.create.mockImplementation(async (values) => ({ _id: taskId, ...values }))
  mocks.AdminBootstrap.findOneAndUpdate.mockResolvedValue({ _id: 'initial-admin' })
  mocks.AdminBootstrap.deleteOne.mockResolvedValue({ deletedCount: 1 })

  app = createApp()
})

describe('authentication routes', () => {
  it('registers a member, returns a safe public profile, and authenticates the session cookie', async () => {
    const registered = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'New Member',
        email: 'NEW@example.com',
        password: 'a-secure-password',
      })
      .expect(201)

    expect(registered.body.data).toMatchObject({
      id: userId,
      email: 'new@example.com',
      role: 'member',
    })
    expect(registered.body.data).not.toHaveProperty('passwordHash')
    expect(registered.headers['set-cookie'][0]).toContain('HttpOnly')

    const current = await request(app)
      .get('/api/auth/me')
      .set('Cookie', registered.headers['set-cookie'][0])
      .expect(200)
    expect(current.body.data).toMatchObject({ id: userId, role: 'member' })
  })

  it('rejects unauthenticated access to protected CRUD routes', async () => {
    await request(app).get('/api/tasks').expect(401)
    await request(app).get('/api/users').expect(401)
  })
})

describe('task CRUD routes', () => {
  it('creates, reads, updates, and deletes tasks for an authenticated administrator', async () => {
    const created = await adminRequest(app, 'post', '/api/tasks')
      .send({ title: '  Ship route tests  ' })
      .expect(201)

    expect(mocks.Task.create).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Ship route tests',
      createdBy: adminId,
    }))
    expect(created.body.data).toMatchObject({ id: taskId, title: 'Ship route tests' })

    const found = await adminRequest(app, 'get', `/api/tasks/${taskId}`).expect(200)
    expect(found.body.data.id).toBe(taskId)

    const updated = await adminRequest(app, 'put', `/api/tasks/${taskId}`)
      .send({ status: 'completed' })
      .expect(200)
    expect(updated.body.data.status).toBe('completed')

    const deleted = await adminRequest(app, 'delete', `/api/tasks/${taskId}`).expect(200)
    expect(deleted.body).toEqual({ success: true, data: { id: taskId } })
  })
})

describe('user CRUD routes', () => {
  it('lists, creates, reads, updates, and deletes users for an administrator', async () => {
    const listed = await adminRequest(app, 'get', '/api/users').expect(200)
    expect(listed.body.data[0]).toMatchObject({ id: userId, email: 'alex@example.com' })

    const created = await adminRequest(app, 'post', '/api/users')
      .send({ name: 'New User', email: 'new@example.com', password: 'a-secure-password' })
      .expect(201)
    expect(created.body.data).toMatchObject({ id: userId, role: 'member' })
    expect(created.body.data).not.toHaveProperty('passwordHash')

    const found = await adminRequest(app, 'get', `/api/users/${userId}`).expect(200)
    expect(found.body.data.id).toBe(userId)

    const updated = await adminRequest(app, 'put', `/api/users/${userId}`)
      .send({ name: 'Updated User' })
      .expect(200)
    expect(updated.body.data.name).toBe('Updated User')

    const deleted = await adminRequest(app, 'delete', `/api/users/${userId}`).expect(200)
    expect(deleted.body).toEqual({ success: true, data: { id: userId } })
  })
})
