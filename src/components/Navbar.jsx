import { useState } from 'react'
import Icon from './Icon.jsx'
import './Navbar.css'

const actionLabels = {
  created: 'created',
  updated: 'updated',
  deleted: 'deleted',
}

function Navbar({
  search,
  onSearchChange,
  onMenuClick,
  onHomeClick,
  user,
  onLogout,
  activityItems = [],
  unreadCount = 0,
  onNotificationsOpen,
  onOpenActivities,
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <header className="navbar">
      <button type="button" className="mobile-menu-button" onClick={onMenuClick} aria-label="Toggle navigation">
        <Icon name="menu" />
      </button>
      <a className="navbar-brand" href="#dashboard" aria-label="PulseWorks AI dashboard" onClick={onHomeClick}>
        <span className="navbar-logo" aria-hidden="true"><span /></span>
        <span>pulseworks<span className="brand-ai">.ai</span></span>
      </a>
      <div className="navbar-search">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search tasks..."
          aria-label="Search tasks"
        />
        <kbd>⌘ K</kbd>
      </div>
      <div className="navbar-actions">
        <div className="notification-wrap">
          <button
            type="button"
            className="icon-button notification-button"
            aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={notificationsOpen}
            onClick={() => {
              const opening = !notificationsOpen
              setNotificationsOpen(opening)
              if (opening) onNotificationsOpen?.()
            }}
          >
            <Icon name="bell" size={19} />
            {unreadCount > 0 && <span className="notification-dot" />}
          </button>
          {notificationsOpen && (
            <div className="notification-popover">
              <strong>Workspace notifications</strong>
              {activityItems.length ? (
                <ul className="notification-list">
                  {activityItems.slice(0, 4).map((activity) => (
                    <li key={activity.id}>
                      <span><b>{activity.actorName}</b> {actionLabels[activity.action]} <b>{activity.taskTitle}</b></span>
                      <small>{new Date(activity.createdAt).toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>You’re all caught up. New task updates will appear here.</p>
              )}
              <button
                type="button"
                className="notification-open-button"
                onClick={() => {
                  setNotificationsOpen(false)
                  onOpenActivities?.()
                }}
              >
                Open activity &amp; chat
              </button>
            </div>
          )}
        </div>
        <span className="navbar-separator" />
        <div className="profile-wrap">
          <button
            type="button"
            className="profile-button"
            aria-label={`${user.name}, ${user.role} account profile`}
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
          >
            <span className="avatar">{initials}</span>
            <span className="profile-copy"><strong>{user.name}</strong><small>{user.role}</small></span>
            <span className="profile-chevron" aria-hidden="true">⌄</span>
          </button>
          {profileOpen && (
            <div className="profile-popover" role="status">
              <span className="avatar">{initials}</span>
              <span className="profile-details">
                <strong>{user.name}</strong>
                <small>{user.email}</small>
                <small className="profile-role">{user.role}</small>
                <button type="button" className="profile-logout" onClick={onLogout}>Sign out</button>
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Navbar
