import { useState } from 'react'
import './WorkspaceActivity.css'

const activityVerbs = {
  created: 'created',
  updated: 'updated',
  deleted: 'deleted',
}

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Just now' : dateTimeFormat.format(date)
}

function WorkspaceActivity({
  user,
  activities,
  messages,
  loading,
  loadError,
  connectionStatus,
  connectionError,
  onSendMessage,
  onRetry,
}) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const submitMessage = async (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return

    setSending(true)
    setSendError('')
    try {
      await onSendMessage(text)
      setDraft('')
    } catch (error) {
      setSendError(error.message || 'The message could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="workspace-live" aria-label="Workspace activity and chat">
      <div className="workspace-live-heading">
        <div>
          <h2>Live workspace</h2>
          <p>Stay in sync with task updates and your team.</p>
        </div>
        <span className={`live-status live-status-${connectionStatus}`}>
          <span aria-hidden="true" />
          {connectionStatus === 'connected' ? 'Live' : 'Reconnecting'}
        </span>
      </div>

      {connectionError && <p className="live-error" role="status">{connectionError}</p>}
      {loadError && (
        <div className="live-error" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      <div className="workspace-live-grid">
        <section className="live-panel activity-panel" aria-labelledby="activity-title">
          <header className="live-panel-heading">
            <div>
              <h3 id="activity-title">Activity feed</h3>
              <p>Recent changes in your workspace</p>
            </div>
            <span className="live-panel-count">{activities.length}</span>
          </header>
          {loading ? (
            <p className="live-empty" role="status">Loading activity…</p>
          ) : activities.length ? (
            <ol className="activity-list">
              {activities.map((activity) => (
                <li className="activity-item" key={activity.id}>
                  <span className={`activity-marker activity-marker-${activity.action}`} aria-hidden="true">
                    {activity.action === 'created' ? '+' : activity.action === 'deleted' ? '−' : '↻'}
                  </span>
                  <div className="activity-copy">
                    <p>
                      <strong>{activity.actorName}</strong> {activityVerbs[activity.action]}{' '}
                      <strong>{activity.taskTitle}</strong>
                    </p>
                    <time dateTime={activity.createdAt}>{formatTime(activity.createdAt)}</time>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="live-empty">Task changes will appear here as they happen.</p>
          )}
        </section>

        <section className="live-panel chat-panel" aria-labelledby="chat-title">
          <header className="live-panel-heading">
            <div>
              <h3 id="chat-title">Workspace chat</h3>
              <p>Messages are visible to signed-in teammates.</p>
            </div>
          </header>
          <div className="chat-messages" aria-live="polite" aria-relevant="additions">
            {loading ? (
              <p className="live-empty" role="status">Loading messages…</p>
            ) : messages.length ? (
              messages.map((message) => (
                <article
                  className={`chat-message${message.senderId === user.id ? ' chat-message-own' : ''}`}
                  key={message.id}
                >
                  <div className="chat-message-meta">
                    <strong>{message.senderId === user.id ? 'You' : message.senderName}</strong>
                    <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                  </div>
                  <p>{message.text}</p>
                </article>
              ))
            ) : (
              <p className="live-empty">No messages yet. Start the conversation.</p>
            )}
          </div>
          {sendError && <p className="chat-send-error" role="alert">{sendError}</p>}
          <form className="chat-compose" onSubmit={submitMessage}>
            <label className="sr-only" htmlFor="workspace-message">Message your workspace</label>
            <input
              id="workspace-message"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              maxLength={500}
              disabled={sending || connectionStatus !== 'connected'}
            />
            <button type="submit" disabled={!draft.trim() || sending || connectionStatus !== 'connected'}>
              {sending ? 'Sending…' : 'Send'}
            </button>
          </form>
        </section>
      </div>
    </section>
  )
}

export default WorkspaceActivity
