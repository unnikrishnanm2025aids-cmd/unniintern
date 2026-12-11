import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const mocks = vi.hoisted(() => ({
  Task: {
    findOne: vi.fn(),
  },
  User: {
    findById: vi.fn(),
  },
}))

vi.mock('../src/models/Task.js', () => ({ default: mocks.Task }))
vi.mock('../src/models/User.js', () => ({ default: mocks.User }))

import { createApp } from '../src/app.js'
import { signAuthToken } from '../src/services/authService.js'

const app = createApp()
const taskId = '64b000000000000000000001'
let userId = 0

function queryResult(value) {
  const query = {
    select: vi.fn(() => query),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
  return query
}

function summaryRequest(path = `/api/tasks/${taskId}/summary`) {
  const token = signAuthToken(`64b000000000000000${String(userId).padStart(6, '0')}`)
  return request(app)
    .post(path)
    .set('Cookie', `pulseworks_session=${token}`)
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.FRONTEND_ORIGINS = 'http://localhost:5173'
  process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-thirty-two-characters'
  process.env.OPENAI_API_KEY = 'test-openai-key'
  process.env.OPENAI_MODEL = 'test-summary-model'
  userId += 1

  mocks.User.findById.mockReturnValue(queryResult({
    _id: `64b000000000000000${String(userId).padStart(4, '0')}`,
    name: 'Test Member',
    email: 'member@example.com',
    role: 'member',
  }))
  mocks.Task.findOne.mockReturnValue(queryResult({
    title: 'Ship the dashboard',
    description: 'Finish the dashboard and review it with the team.',
    category: 'Engineering',
    status: 'in-progress',
    priority: 'high',
    dueDate: new Date('2026-12-10T00:00:00.000Z'),
  }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ choices: [{ message: { content: 'Finish and review the dashboard with the team.' } }] }),
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AI task summaries', () => {
  it('summarizes an owned task through the server-side provider proxy', async () => {
    const response = await summaryRequest().expect(200)

    expect(response.body).toEqual({
      success: true,
      data: { summary: 'Finish and review the dashboard with the team.' },
    })
    expect(mocks.Task.findOne).toHaveBeenCalledWith({
      _id: taskId,
      createdBy: expect.any(String),
    })
    expect(fetch).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-openai-key',
          'Content-Type': 'application/json',
        },
        body: expect.stringContaining('"model":"test-summary-model"'),
      }),
    )
    expect(JSON.stringify(response.body)).not.toContain('test-openai-key')
  })

  it('requires authentication and validates task IDs before proxying', async () => {
    await request(app).post(`/api/tasks/${taskId}/summary`).expect(401)
    await summaryRequest('/api/tasks/not-an-id/summary').expect(400)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('returns a safe configuration error when the provider key is missing', async () => {
    delete process.env.OPENAI_API_KEY
    const response = await summaryRequest().expect(503)
    expect(response.body.message).toBe('AI summarization is not configured on the server.')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('limits each authenticated user to ten summaries per minute', async () => {
    for (let index = 0; index < 10; index += 1) {
      await summaryRequest().expect(200)
    }

    const limited = await summaryRequest().expect(429)
    expect(limited.headers['retry-after']).toMatch(/^\d+$/)
    expect(limited.body.message).toMatch(/Too many summary requests/)
    expect(fetch).toHaveBeenCalledTimes(10)
  })

  it('does not expose provider errors or malformed output', async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 500 })
    const upstreamFailure = await summaryRequest().expect(502)
    expect(upstreamFailure.body.message).toBe(
      'The AI summarization service is temporarily unavailable.',
    )

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '' } }] }),
    })
    const invalidOutput = await summaryRequest().expect(502)
    expect(invalidOutput.body.message).toBe(
      'The AI summarization service returned an invalid response.',
    )
  })
})
