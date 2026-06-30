import React, { useState, useEffect } from 'react'
import {
  Bell, CheckCircle, AlertTriangle, Info, XCircle,
  Calendar, Clock, Trash2, Check, User, FileText,
  MessageSquare, Upload, Shield, Loader2, Users, Trash, CheckCheck
} from 'lucide-react'
import './Notifications.css'
import { apiGet, apiPatch, apiDelete } from '../api'

// ============ ICON MAPPING ============
const ICON_MAP = {
  'FileText': FileText,
  'Calendar': Calendar,
  'Upload': Upload,
  'Shield': Shield,
  'MessageSquare': MessageSquare,
  'User': User,
  'Users': Users,
  'Bell': Bell,
  'CheckCircle': CheckCircle,
  'AlertTriangle': AlertTriangle,
  'Info': Info,
  'XCircle': XCircle
}

// Map notificationType to visual type and icon
function mapNotificationType(notificationType) {
  const typeMap = {
    'MEETING_CREATED': { type: 'info', icon: 'Calendar' },
    'MEETING_UPDATED': { type: 'warning', icon: 'Calendar' },
    'MEETING_CANCELLED': { type: 'error', icon: 'XCircle' },
    'MEETING_REMINDER': { type: 'warning', icon: 'AlertTriangle' },
    'MEETING_STARTED': { type: 'success', icon: 'CheckCircle' },
    'MEETING_COMPLETED': { type: 'success', icon: 'CheckCircle' },
    'MEETING_POSTPONED': { type: 'warning', icon: 'Calendar' },
    'REPORT_ADDED': { type: 'info', icon: 'FileText' },
    'USER_CREATED': { type: 'info', icon: 'User' },
    'USER_UPDATED': { type: 'info', icon: 'User' },
    'USER_DEACTIVATED': { type: 'error', icon: 'Shield' },
    'FILE_UPLOADED': { type: 'success', icon: 'Upload' },
    'COMMENT_ADDED': { type: 'info', icon: 'MessageSquare' },
    'PROJECT_UPDATED': { type: 'success', icon: 'FileText' },
    'SYSTEM_UPDATE': { type: 'success', icon: 'CheckCircle' },
    'MAINTENANCE': { type: 'warning', icon: 'AlertTriangle' },
    'PASSWORD_RESET': { type: 'error', icon: 'Shield' },
    'WELCOME': { type: 'info', icon: 'Bell' }
  }
  return typeMap[notificationType] || { type: 'info', icon: 'Bell' }
}

const TYPE_CONFIG = {
  info: { color: '#2563eb', bg: '#dbeafe', icon: Info },
  success: { color: '#059669', bg: '#d1fae5', icon: CheckCircle },
  warning: { color: '#d97706', bg: '#fef3c7', icon: AlertTriangle },
  error: { color: '#dc2626', bg: '#fee2e2', icon: XCircle }
}

function getTimeGroup(dateString) {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now - date
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))

  if (diffHours < 24) return 'today'
  if (diffDays < 2) return 'yesterday'
  if (diffDays < 8) return 'lastWeek'
  if (diffDays < 32) return 'lastMonth'
  return 'tooLongAgo'
}

const GROUP_LABELS = {
  today: "Aujourd'hui",
  yesterday: 'Hier',
  lastWeek: 'Cette semaine',
  lastMonth: 'Ce mois-ci',
  tooLongAgo: 'Il y a longtemps'
}

const GROUP_ORDER = ['today', 'yesterday', 'lastWeek', 'lastMonth', 'tooLongAgo']

// Format time object { hour, minute, second, nano } to HH:MM string
function formatTimeObject(timeObj) {
  if (!timeObj || typeof timeObj.hour === 'undefined') return ''
  const h = String(timeObj.hour).padStart(2, '0')
  const m = String(timeObj.minute || 0).padStart(2, '0')
  return `${h}:${m}`
}

// Build a readable message from the API notification object
function buildNotificationMessage(notification) {
  const { notificationType, object, objective, president, room, date, time } = notification

  switch (notificationType) {
    case 'MEETING_CREATED':
      return `Une nouvelle réunion "${object || 'Sans titre'}" a été programmée${date ? ` le ${date}` : ''}${time ? ` à ${formatTimeObject(time)}` : ''}${room ? ` en salle ${room}` : ''}.`
    case 'MEETING_UPDATED':
      return `La réunion "${object || 'Sans titre'}" a été modifiée.`
    case 'MEETING_CANCELLED':
      return `La réunion "${object || 'Sans titre'}" a été annulée.`
    case 'MEETING_REMINDER':
      return `Rappel : La réunion "${object || 'Sans titre'}" est prévue${date ? ` le ${date}` : ''}${time ? ` à ${formatTimeObject(time)}` : ''}.`
    case 'MEETING_STARTED':
      return `La réunion "${object || 'Sans titre'}" a commencé.`
    case 'MEETING_COMPLETED':
      return `La réunion "${object || 'Sans titre'}" est terminée.`
    case 'MEETING_POSTPONED':
      return `La réunion "${object || 'Sans titre'}" a été reportée${date ? ` au ${date}` : ''}.`
    case 'REPORT_ADDED':
      return `Un compte rendu a été ajouté pour la réunion "${object || 'Sans titre'}".`
    case 'USER_CREATED':
      return `L'utilisateur "${object || 'Nouvel utilisateur'}" a été créé.`
    case 'USER_UPDATED':
      return `L'utilisateur "${object || 'Utilisateur'}" a été mis à jour.`
    case 'USER_DEACTIVATED':
      return `L'utilisateur "${object || 'Utilisateur'}" a été désactivé.`
    case 'FILE_UPLOADED':
      return `Des fichiers ont été uploadés${object ? ` pour "${object}"` : ''}.`
    case 'COMMENT_ADDED':
      return `Un nouveau commentaire a été ajouté${object ? ` sur "${object}"` : ''}.`
    case 'PROJECT_UPDATED':
      return `Le projet "${object || 'Projet'}" a été mis à jour.`
    case 'SYSTEM_UPDATE':
      return object || 'Une mise à jour système a été effectuée.'
    case 'MAINTENANCE':
      return object || 'Une maintenance est prévue.'
    case 'PASSWORD_RESET':
      return object || 'Un mot de passe a été réinitialisé.'
    case 'WELCOME':
      return object || 'Bienvenue sur la plateforme !'
    default:
      return object || objective || 'Nouvelle notification'
  }
}

// Map API notification to component format
function mapApiNotification(n) {
  const typeMapping = mapNotificationType(n.notificationType)
  const typeCfg = TYPE_CONFIG[typeMapping.type] || TYPE_CONFIG.info
  const Icon = ICON_MAP[typeMapping.icon] || Bell

  return {
    id: n.id,
    title: n.title || n.notificationType || 'Notification',
    message: buildNotificationMessage(n),
    type: typeMapping.type,
    date: n.createdAt || n.readAt || new Date().toISOString(),
    read: n.read || false,
    icon: Icon,
    actor: n.president || 'Système',
    raw: n
  }
}

// Helper to notify Layout that count changed
function notifyCountChanged() {
  window.dispatchEvent(new CustomEvent('refreshNotificationCount'))
}

export default function Notifications() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    fetchNotifications()
    fetchUnreadCount()
  }, [])

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      const response = await apiGet('/api/notifications')
      const data = await response.json()
      const mapped = Array.isArray(data) ? data.map(mapApiNotification) : []
      setNotifications(mapped)
    } catch (err) {
      showToastMessage('Erreur lors du chargement des notifications', 'error')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchUnreadCount = async () => {
    try {
      const response = await apiGet('/api/notifications/count')
      const data = await response.json()
      setUnreadCount(typeof data === 'number' ? data : data.count || 0)
    } catch (err) {
      console.error('Failed to fetch unread count:', err)
    }
  }

  const markAsRead = async (id) => {
    const notification = notifications.find(n => n.id === id)
    if (!notification || notification.read) return

    try {
      await apiPatch(`/api/notifications/${id}/read`)
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
      notifyCountChanged()
    } catch (err) {
      showToastMessage('Erreur lors du marquage comme lu', 'error')
      console.error(err)
    }
  }

  const markAllAsRead = async () => {
    try {
      await apiPatch('/api/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      setUnreadCount(0)
      notifyCountChanged()
      showToastMessage('✅ Toutes les notifications marquées comme lues', 'success')
    } catch (err) {
      showToastMessage('Erreur lors du marquage global', 'error')
      console.error(err)
    }
  }

  const deleteNotification = async (id) => {
    try {
      await apiDelete(`/api/notifications/${id}`)
      const wasUnread = notifications.find(n => n.id === id)?.read === false
      setNotifications(prev => prev.filter(n => n.id !== id))
      if (wasUnread) {
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
      notifyCountChanged()
      showToastMessage('Notification supprimée', 'info')
    } catch (err) {
      showToastMessage('Erreur lors de la suppression', 'error')
      console.error(err)
    }
  }

  const deleteAllNotifications = async () => {
    try {
      await apiDelete('/api/notifications/all')
      setNotifications([])
      setUnreadCount(0)
      notifyCountChanged()
      showToastMessage('✅ Toutes les notifications supprimées', 'success')
    } catch (err) {
      showToastMessage('Erreur lors de la suppression globale', 'error')
      console.error(err)
    }
  }

  // Group notifications
  const grouped = {}
  GROUP_ORDER.forEach(key => grouped[key] = [])
  notifications.forEach(n => {
    const group = getTimeGroup(n.date)
    if (grouped[group]) grouped[group].push(n)
  })

  const formatTime = (dateString) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now - date
    const diffMins = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))

    if (diffMins < 1) return "À l'instant"
    if (diffMins < 60) return `Il y a ${diffMins} min`
    if (diffHours < 24) return `Il y a ${diffHours} h`
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <div className="notifications-page">
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div className="page-header">
        <div className="header-content">
          <div className="header-title">
            <h1>
              <Bell size={28} style={{ marginRight: 10, verticalAlign: 'middle' }} />
              Notifications
            </h1>
          </div>
          <p className="text-muted">
            {unreadCount > 0
              ? `${unreadCount} notification${unreadCount > 1 ? 's' : ''} non lue${unreadCount > 1 ? 's' : ''}`
              : 'Aucune notification non lue'}
          </p>
        </div>
        <div className="header-actions">
          {unreadCount > 0 && (
            <button className="btn-primary" onClick={markAllAsRead}>
              <Check size={18} />
              <span>Tout marquer comme lu</span>
            </button>
          )}
          {notifications.length > 0 && (
            <>
              <div onClick={markAllAsRead} className="mark-all-read-link">
                <CheckCheck
                  size={24}
                  style={{
                    marginRight: 8,
                    color: isHovered ? '#3b82f6' : 'currentColor', // blue on hover, default otherwise
                    transition: 'color 0.2s ease',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={() => setIsHovered(true)}
                  onMouseLeave={() => setIsHovered(false)}
                />                {/* <span>Voir tout</span> */}
              </div>
              <button className="btn-danger" onClick={deleteAllNotifications}>
                <Trash size={18} />
                <span>Tout supprimer</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="loading-state">
          <Loader2 size={32} className="spin" />
          <p>Chargement des notifications...</p>
        </div>
      )}

      {/* Notifications List */}
      {!loading && (
        <div className="notifications-list">
          {GROUP_ORDER.map(groupKey => {
            const items = grouped[groupKey]
            if (items.length === 0) return null

            return (
              <div className="notification-group" key={groupKey}>
                <div className="group-header">
                  <Clock size={14} />
                  <span>{GROUP_LABELS[groupKey]}</span>
                  <span className="group-count">{items.length}</span>
                </div>

                <div className="group-items">
                  {items.map(notification => {
                    const typeCfg = TYPE_CONFIG[notification.type] || TYPE_CONFIG.info
                    const Icon = notification.icon || typeCfg.icon

                    return (
                      <div
                        key={notification.id}
                        className={`notification-card ${notification.read ? 'read' : 'unread'}`}
                        onClick={() => markAsRead(notification.id)}
                      >
                        <div className="notification-icon-wrap" style={{ backgroundColor: typeCfg.bg, color: typeCfg.color }}>
                          <Icon size={20} />
                        </div>

                        <div className="notification-content">
                          <div className="notification-title-row">
                            <h4 className="notification-title">{notification.title}</h4>
                            <span className="notification-time">
                              <Clock size={12} />
                              {formatTime(notification.date)}
                            </span>
                          </div>
                          <p className="notification-message">{notification.message}</p>
                          <div className="notification-meta">
                            <span className="notification-actor">
                              <User size={12} />
                              {notification.actor}
                            </span>
                            {!notification.read && <span className="unread-dot"></span>}
                          </div>
                        </div>

                        <button
                          className="notification-delete"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteNotification(notification.id)
                          }}
                          title="Supprimer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}

          {notifications.length === 0 && (
            <div className="empty-state">
              <Bell size={48} />
              <h3>Aucune notification</h3>
              <p>Vous n'avez pas encore de notifications.</p>
            </div>
          )}
        </div>
      )}

      <div className="footer">
        © 2026 Province de Settat - Administration Provinciale. Tous droits réservés.
      </div>
    </div>
  )
}