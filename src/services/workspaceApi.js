import { getApiBaseUrl } from '../config/api.js'

const activityActions = new Set(['created', 'updated', 'deleted'])

async function request(path, signal) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })

  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('The workspace service returned an invalid response.')
  }

  if (!response.ok || result?.success !== true) {
    const error = new Error(
      typeof result?.message === 'string'
        ? result.message
        : `Workspace request failed (HTTP ${response.status}).`,
    )
    error.status = response.status
    throw error
  }
  return result.data
}

export function mapActivity(activity) {
  if (
    !activity ||
    typeof activity.id !== 'string' ||
    typeof activity.actorId !== 'string' ||
    typeof activity.actorName !== 'string' ||
    typeof activity.taskId !== 'string' ||
    typeof activity.taskTitle !== 'string' ||
    !activityActions.has(activity.action) ||
    typeof activity.createdAt !== 'string'
  ) {
    throw new Error('The workspace service returned invalid activity data.')
  }
  return activity
}

export function mapChatMessage(message) {
  if (
    !message ||
    typeof message.id !== 'string' ||
    typeof message.senderId !== 'string' ||
    typeof message.senderName !== 'string' ||
    typeof message.text !== 'string' ||
    typeof message.createdAt !== 'string'
  ) {
    throw new Error('The workspace service returned an invalid chat message.')
  }
  return message
}

export async function fetchWorkspaceActivity(signal) {
  const data = await request('/workspace/activity', signal)
  if (!Array.isArray(data)) {
    throw new Error('The workspace service returned invalid activity data.')
  }
  return data.map(mapActivity)
}

export async function fetchChatMessages(signal) {
  const data = await request('/workspace/chat/messages', signal)
  if (!Array.isArray(data)) {
    throw new Error('The workspace service returned invalid chat history.')
  }
  return data.map(mapChatMessage)
}

export function getSocketBaseUrl() {
  return new URL(getApiBaseUrl()).origin
}
