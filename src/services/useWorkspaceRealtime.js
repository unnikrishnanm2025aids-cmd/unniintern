import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { mapTask } from './taskApi.js'
import {
  fetchChatMessages,
  fetchWorkspaceActivity,
  getSocketBaseUrl,
  mapActivity,
  mapChatMessage,
} from './workspaceApi.js'

function mergeById(current, incoming) {
  const records = new Map(current.map((record) => [record.id, record]))
  incoming.forEach((record) => records.set(record.id, record))
  return [...records.values()].sort(
    (first, second) => new Date(second.createdAt) - new Date(first.createdAt),
  ).slice(0, 50)
}

export function useWorkspaceRealtime(user, onUnauthorized, onTaskCreated) {
  const userId = user?.id
  const socketRef = useRef(null)
  const [workspaceState, setWorkspaceState] = useState({
    userId: null,
    activities: [],
    messages: [],
    loading: true,
    loadError: '',
    connectionStatus: 'disconnected',
    connectionError: '',
    unreadCount: 0,
  })
  const [reloadCount, setReloadCount] = useState(0)
  const workspace = workspaceState.userId === userId
    ? workspaceState
    : {
      userId,
      activities: [],
      messages: [],
      loading: Boolean(userId),
      loadError: '',
      connectionStatus: userId ? 'connecting' : 'disconnected',
      connectionError: '',
      unreadCount: 0,
    }

  const updateWorkspace = useCallback((update) => {
    setWorkspaceState((current) => {
      const base = current.userId === userId
        ? current
        : {
          userId,
          activities: [],
          messages: [],
          loading: Boolean(userId),
          loadError: '',
          connectionStatus: userId ? 'connecting' : 'disconnected',
          connectionError: '',
          unreadCount: 0,
        }
      return { ...update(base), userId }
    })
  }, [userId])

  useEffect(() => {
    if (!userId) return undefined

    let active = true
    const controller = new AbortController()

    Promise.all([
      fetchWorkspaceActivity(controller.signal),
      fetchChatMessages(controller.signal),
    ])
      .then(([loadedActivities, loadedMessages]) => {
        if (!active) return
        updateWorkspace((current) => ({
          ...current,
          activities: mergeById(current.activities, loadedActivities),
          messages: mergeById(current.messages, loadedMessages).reverse(),
          loadError: '',
        }))
      })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return
        if (error.status === 401) onUnauthorized()
        updateWorkspace((current) => ({
          ...current,
          loadError: error.message || 'Workspace updates could not be loaded.',
        }))
      })
      .finally(() => {
        if (active) updateWorkspace((current) => ({ ...current, loading: false }))
      })

    const socket = io(getSocketBaseUrl(), { withCredentials: true })
    socketRef.current = socket
    socket.on('connect', () => {
      updateWorkspace((current) => ({
        ...current,
        connectionStatus: 'connected',
        connectionError: '',
      }))
    })
    socket.on('disconnect', () => {
      updateWorkspace((current) => ({
        ...current,
        connectionStatus: 'disconnected',
        connectionError: 'Live updates are disconnected. Check your connection.',
      }))
    })
    socket.on('connect_error', () => {
      updateWorkspace((current) => ({
        ...current,
        connectionStatus: 'disconnected',
        connectionError: 'Live updates could not connect. Retrying…',
      }))
    })
    socket.on('activity:new', (record) => {
      try {
        const activity = mapActivity(record)
        updateWorkspace((current) => ({
          ...current,
          activities: mergeById(current.activities, [activity]),
          unreadCount: current.unreadCount + 1,
        }))
      } catch (error) {
        updateWorkspace((current) => ({ ...current, loadError: error.message }))
      }
    })
    socket.on('chat:message', (record) => {
      try {
        const message = mapChatMessage(record)
        updateWorkspace((current) => ({
          ...current,
          messages: mergeById(current.messages, [message]).reverse(),
        }))
      } catch (error) {
        updateWorkspace((current) => ({ ...current, loadError: error.message }))
      }
    })
    socket.on('task:created', (record) => {
      try {
        if (active) onTaskCreated(mapTask(record))
      } catch (error) {
        updateWorkspace((current) => ({ ...current, loadError: error.message }))
      }
    })

    return () => {
      active = false
      controller.abort()
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [onTaskCreated, onUnauthorized, reloadCount, updateWorkspace, userId])

  const sendMessage = useCallback((text) => new Promise((resolve, reject) => {
    const socket = socketRef.current
    if (!socket?.connected) {
      reject(new Error('Reconnect to the live workspace before sending a message.'))
      return
    }
    socket.timeout(8000).emit('chat:send', { text }, (timeoutError, response) => {
      if (timeoutError) {
        reject(new Error('The message could not be delivered. Please try again.'))
      } else if (response?.success !== true) {
        reject(new Error(response?.message || 'The message could not be sent.'))
      } else {
        resolve()
      }
    })
  }), [])

  return {
    activities: workspace.activities,
    messages: workspace.messages,
    loading: workspace.loading,
    loadError: workspace.loadError,
    connectionStatus: workspace.connectionStatus,
    connectionError: workspace.connectionError,
    unreadCount: workspace.unreadCount,
    sendMessage,
    markActivityRead: () => updateWorkspace((current) => ({ ...current, unreadCount: 0 })),
    retry: () => setReloadCount((count) => count + 1),
  }
}
