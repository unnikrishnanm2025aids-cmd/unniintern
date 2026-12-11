import { useState } from 'react'
import Icon from './Icon.jsx'
import './TaskCard.css'

function formatDueDate(value) {
  if (!value) return 'No due date'
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
    new Date(year, month - 1, day),
  )
}

function TaskCard({
  task,
  onStatusChange,
  onDelete,
  onAttachmentDelete,
  onSummarize,
  disabled = false,
}) {
  const [summary, setSummary] = useState('')
  const [summaryError, setSummaryError] = useState('')
  const [isSummarizing, setIsSummarizing] = useState(false)
  const isComplete = task.status === 'Completed'
  const attachments = task.attachments || []

  const handleSummarize = async () => {
    setIsSummarizing(true)
    setSummaryError('')
    try {
      setSummary(await onSummarize(task.id))
    } catch (error) {
      setSummaryError(error.message || 'The task could not be summarized.')
    } finally {
      setIsSummarizing(false)
    }
  }

  return (
    <article className={`task-card${isComplete ? ' task-card-completed' : ''}`}>
      <button
        type="button"
        className={`task-check${isComplete ? ' task-check-checked' : ''}`}
        aria-label={isComplete ? `Reopen ${task.title}` : `Complete ${task.title}`}
        onClick={() => onStatusChange(task.id, isComplete ? 'To do' : 'Completed')}
        disabled={disabled}
      >
        {isComplete ? <Icon name="check" size={14} /> : null}
      </button>
      <div className="task-card-main">
        <div className="task-title-row">
          <h3>{task.title}</h3>
          <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>
            <span aria-hidden="true" />{task.priority}
          </span>
        </div>
        <p className="task-description">{task.description}</p>
        <div className="task-ai-summary">
          <button
            type="button"
            className="task-summary-button"
            onClick={handleSummarize}
            disabled={disabled || isSummarizing}
          >
            {isSummarizing ? 'Summarizing…' : summary ? 'Refresh AI summary' : 'Summarize with AI'}
          </button>
          {summary && <p className="task-summary-text" aria-live="polite">{summary}</p>}
          {summaryError && <p className="task-summary-error" role="alert">{summaryError}</p>}
        </div>
        <div className="task-metadata">
          <span className="category-badge">{task.category}</span>
          <span className={`status-badge status-${task.status.toLowerCase().replace(' ', '-')}`}>
            {task.status}
          </span>
          <span className="task-due-date"><Icon name="calendar" size={14} /> Due {formatDueDate(task.dueDate)}</span>
        </div>
        <div className="task-attachments">
          <strong>Attachments</strong>
          {attachments.length ? (
            <div className="task-attachment-list">
              {attachments.map((attachment) => (
                <div className="task-attachment" key={attachment.id}>
                  <a
                    className="task-attachment-link"
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${attachment.originalName}`}
                  >
                    <img src={attachment.url} alt={attachment.originalName} loading="lazy" />
                  </a>
                  <button
                    type="button"
                    className="task-attachment-remove"
                    onClick={() => onAttachmentDelete(task.id, attachment.id)}
                    disabled={disabled}
                    aria-label={`Remove attachment ${attachment.originalName}`}
                    title={`Remove ${attachment.originalName}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <span className="task-attachments-empty">No attachments</span>
          )}
        </div>
      </div>
      <button
        type="button"
        className="task-delete-button"
        aria-label={`Delete ${task.title}`}
        onClick={() => onDelete(task.id)}
        disabled={disabled}
      >
        <Icon name="trash" size={16} />
      </button>
    </article>
  )
}

export default TaskCard
