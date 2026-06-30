import React, { useState, useEffect, useCallback } from 'react'
import {
  Search, Plus, Filter, ChevronDown, X, Edit, Trash2, Eye,
  Save, Mail, User, Phone, Tag, Link2, LayoutGrid, List,
  CheckCircle, XCircle, Users, UserCheck, UserPlus, Building2,
  AlertTriangle, Loader2, MapPin, Landmark, Home, Briefcase,
  Shield, Crown
} from 'lucide-react'
import { apiGet, apiPost, apiPut, apiDelete } from '../api.js'
import './Participants.css'

// ============ CONFIRM DIALOG COMPONENT ============
function ConfirmDialog({ isOpen, title, message, onConfirm, onCancel, confirmText = 'Confirmer', cancelText = 'Annuler', type = 'warning' }) {
  if (!isOpen) return null

  const typeConfig = {
    warning: { color: '#f59e0b', bg: '#fffbeb', border: '#fcd34d', icon: AlertTriangle },
    danger: { color: '#dc2626', bg: '#fef2f2', border: '#fca5a5', icon: AlertTriangle },
    info: { color: '#2563eb', bg: '#eff6ff', border: '#93c5fd', icon: AlertTriangle }
  }

  const config = typeConfig[type] || typeConfig.warning
  const Icon = config.icon

  return (
    <div className="modal-overlay" style={{ zIndex: 2000 }} onClick={onCancel}>
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()} style={{
        background: '#fff',
        borderRadius: 12,
        padding: 24,
        maxWidth: 420,
        width: '90%',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
        animation: 'dialogSlideIn 0.2s ease'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10,
            backgroundColor: config.bg,
            border: `1px solid ${config.border}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
          }}>
            <Icon size={22} style={{ color: config.color }} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: '0 0 6px 0', fontSize: 17, fontWeight: 600, color: '#111827' }}>{title}</h3>
            <p style={{ margin: 0, fontSize: 14, color: '#6b7280', lineHeight: 1.5 }}>{message}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '8px 16px', borderRadius: 8, border: '1px solid #e5e7eb',
              background: '#fff', color: '#374151', fontSize: 14, fontWeight: 500,
              cursor: 'pointer', transition: 'all 0.15s'
            }}
            onMouseEnter={(e) => { e.target.style.backgroundColor = '#f9fafb'; e.target.style.borderColor = '#d1d5db' }}
            onMouseLeave={(e) => { e.target.style.backgroundColor = '#fff'; e.target.style.borderColor = '#e5e7eb' }}
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: config.color, color: '#fff', fontSize: 14, fontWeight: 500,
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: `0 1px 3px ${config.color}40`
            }}
            onMouseEnter={(e) => { e.target.style.opacity = '0.9'; e.target.style.transform = 'translateY(-1px)' }}
            onMouseLeave={(e) => { e.target.style.opacity = '1'; e.target.style.transform = 'translateY(0)' }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

// ============ TYPE CONFIGURATION (matches real API types) ============
const TYPE_CONFIG = {
  ANNEX: { label: 'Annexe', color: '#2563eb', bg: '#dbeafe', icon: Home },
  CAIDAT: { label: 'Caïdat', color: '#7c3aed', bg: '#ede9fe', icon: Shield },
  COMMUNE: { label: 'Commune', color: '#059669', bg: '#d1fae5', icon: Landmark },
  PACHALIK: { label: 'Pachalik', color: '#b45309', bg: '#fef3c7', icon: Crown },
  SERVICE_EXTERNE: { label: 'Service Externe', color: '#f59e0b', bg: '#fef3c7', icon: Briefcase },
  SERVICE_INTERNE: { label: 'Service Interne', color: '#2563eb', bg: '#dbeafe', icon: UserCheck }
}

const getTypeConfig = (type) => TYPE_CONFIG[type] || { label: type, color: '#6b7280', bg: '#f3f4f6', icon: User }

// Flatten grouped API response into array
const flattenParticipants = (groupedData) => {
  if (!groupedData || typeof groupedData !== 'object') return []
  const result = []
  Object.entries(groupedData).forEach(([type, items]) => {
    if (Array.isArray(items)) {
      items.forEach(item => result.push(item))
    }
  })
  return result
}

// ============ MAIN COMPONENT ============
export default function ParticipantsPage() {
  const [participants, setParticipants] = useState([])
  const [linkedUsers, setLinkedUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [linkedFilter, setLinkedFilter] = useState('all')
  const [sortBy, setSortBy] = useState('name-asc')
  const [viewMode, setViewMode] = useState('list')
  const [showModal, setShowModal] = useState(false)
  const [editingParticipant, setEditingParticipant] = useState(null)
  const [detailsParticipant, setDetailsParticipant] = useState(null)
  const [selectedParticipants, setSelectedParticipants] = useState([])
  const [toast, setToast] = useState(null)
  const [errors, setErrors] = useState({})

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false, title: '', message: '', type: 'warning', confirmText: 'Confirmer', onConfirm: null
  })

  const showConfirm = ({ title, message, type = 'warning', confirmText = 'Confirmer', onConfirm }) => {
    setConfirmDialog({ isOpen: true, title, message, type, confirmText, onConfirm })
  }

  const closeConfirm = () => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false }))
  }

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  // ============ API CALLS ============
  const fetchParticipants = useCallback(async () => {
    setLoading(true)
    try {
      const response = await apiGet('/api/participants')
      const data = await response.json()
      setParticipants(flattenParticipants(data))
    } catch (err) {
      showToastMessage(err.message || 'Erreur de chargement', 'error')
      setParticipants([])
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchLinkedUsers = useCallback(async () => {
    try {
      const response = await apiGet('/api/users')
      const data = await response.json()
      // data= data.filter(user => user.role === 'USER') // Filter only users with role 'USER'
      setLinkedUsers(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load linked users:', err)
      setLinkedUsers([])
    }
  }, [])

  useEffect(() => {
    fetchParticipants()
    fetchLinkedUsers()
  }, [fetchParticipants, fetchLinkedUsers])

  // ============ FORM ============
  const [formData, setFormData] = useState({
    fullName: '',
    representativeName: '',
    email: '',
    phone: '',
    participantType: 'ANNEX',
    linkedUserId: ''
  })

  const resetForm = () => {
    setFormData({ fullName: '', representativeName: '', email: '', phone: '', participantType: 'ANNEX', linkedUserId: '' })
    setErrors({})
    setEditingParticipant(null)
  }

  const openModal = () => {
    resetForm()
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    resetForm()
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }))
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.fullName.trim()) newErrors.fullName = 'Nom complet requis'
    if (!formData.email.trim()) {
      newErrors.email = 'Email requis'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Email invalide'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) {
      showToastMessage('Veuillez corriger les erreurs', 'error')
      return
    }

    const payload = {
      fullName: formData.fullName,
      representativeName: formData.representativeName || '',
      email: formData.email,
      phone: formData.phone || '',
      participantType: formData.participantType,
      linkedUserId: formData.linkedUserId ? parseInt(formData.linkedUserId) : null
    }

    try {
      if (editingParticipant) {
        await apiPut(`/api/participants/${editingParticipant.id}`, payload)
        showToastMessage('✅ Participant modifié', 'success')
      } else {
        await apiPost('/api/participants', payload)
        showToastMessage('✅ Participant créé', 'success')
      }
      await fetchParticipants()
      closeModal()
    } catch (err) {
      showToastMessage(err.message || 'Erreur lors de l\'enregistrement', 'error')
    }
  }

  const handleEdit = (participant) => {
    setFormData({
      fullName: participant.fullName || '',
      representativeName: participant.representativeName || '',
      email: participant.email || '',
      phone: participant.phone || '',
      participantType: participant.participantType || 'ANNEX',
      linkedUserId: participant.linkedUserId || ''
    })
    setEditingParticipant(participant)
    setShowModal(true)
  }

  const handleDelete = (id) => {
    showConfirm({
      title: 'Supprimer le participant',
      message: 'Êtes-vous sûr de vouloir supprimer ce participant ? Cette action est irréversible.',
      type: 'danger',
      confirmText: 'Supprimer',
      onConfirm: async () => {
        try {
          await apiDelete(`/api/participants/${id}`)
          setSelectedParticipants(prev => prev.filter(pid => pid !== id))
          showToastMessage('Participant supprimé', 'info')
          await fetchParticipants()
        } catch (err) {
          showToastMessage(err.message || 'Erreur de suppression', 'error')
        }
        closeConfirm()
      }
    })
  }

  const handleBulkDelete = () => {
    showConfirm({
      title: 'Suppression multiple',
      message: `Êtes-vous sûr de vouloir supprimer ${selectedParticipants.length} participant${selectedParticipants.length > 1 ? 's' : ''} ? Cette action est irréversible.`,
      type: 'danger',
      confirmText: 'Supprimer',
      onConfirm: async () => {
        try {
          for (const id of selectedParticipants) {
            await apiDelete(`/api/participants/${id}`)
          }
          showToastMessage(`${selectedParticipants.length} participants supprimés`, 'info')
          setSelectedParticipants([])
          await fetchParticipants()
        } catch (err) {
          showToastMessage(err.message || 'Erreur de suppression', 'error')
        }
        closeConfirm()
      }
    })
  }

  const handleLinkUser = async (participantId, userId) => {
    try {
      await apiPost(`/api/participants/${participantId}/link-user/${userId}`, {})
      showToastMessage('Utilisateur lié avec succès', 'success')
      await fetchParticipants()
    } catch (err) {
      showToastMessage(err.message || 'Erreur de liaison', 'error')
    }
  }

  const handleUnlinkUser = async (participantId) => {
    try {
      await apiDelete(`/api/participants/${participantId}/unlink-user`)
      showToastMessage('Liaison supprimée', 'info')
      await fetchParticipants()
    } catch (err) {
      showToastMessage(err.message || 'Erreur de déliaison', 'error')
    }
  }

  // ============ SELECTION ============
  const toggleSelectParticipant = (id) => {
    setSelectedParticipants(prev =>
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    const allIds = filteredParticipants.map(p => p.id)
    const allSelected = allIds.every(id => selectedParticipants.includes(id))
    if (allSelected) {
      setSelectedParticipants(prev => prev.filter(id => !allIds.includes(id)))
    } else {
      setSelectedParticipants(prev => [...new Set([...prev, ...allIds])])
    }
  }

  // ============ FILTERING & SORTING ============
  const filteredParticipants = participants.filter(p => {
    const fullName = (p.fullName || '').toLowerCase()
    const repName = (p.representativeName || '').toLowerCase()
    const matchesSearch =
      fullName.includes(searchQuery.toLowerCase()) ||
      repName.includes(searchQuery.toLowerCase()) ||
      (p.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.phone || '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = typeFilter === 'all' || p.participantType === typeFilter
    const matchesLinked = linkedFilter === 'all' ||
      (linkedFilter === 'linked' && p.linkedUserId) ||
      (linkedFilter === 'unlinked' && !p.linkedUserId)
    return matchesSearch && matchesType && matchesLinked
  }).sort((a, b) => {
    const nameA = (a.fullName || '').toLowerCase()
    const nameB = (b.fullName || '').toLowerCase()
    if (sortBy === 'name-asc') return nameA.localeCompare(nameB)
    if (sortBy === 'name-desc') return nameB.localeCompare(nameA)
    if (sortBy === 'id-asc') return (a.id || 0) - (b.id || 0)
    if (sortBy === 'id-desc') return (b.id || 0) - (a.id || 0)
    return 0
  })

  const getInitials = (fullName) => {
    if (!fullName) return '??'
    const parts = fullName.trim().split(/\s+/)
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    return fullName.substring(0, 2).toUpperCase()
  }

  const allSelected = filteredParticipants.length > 0 && filteredParticipants.every(p => selectedParticipants.includes(p.id))
  const someSelected = filteredParticipants.some(p => selectedParticipants.includes(p.id))

  // ============ RENDER ============
  return (
    <div className="reunions-page">
      {/* CONFIRM DIALOG */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        confirmText={confirmDialog.confirmText}
        onConfirm={confirmDialog.onConfirm}
        onCancel={closeConfirm}
      />

      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      <div className="page-header">
        <div className="header-content">
          <h1>🤝 Participants</h1>
          <p className="text-muted">Gérez les participants et intervenants aux réunions</p>
        </div>
        <button className="btn-primary" onClick={openModal} disabled={loading}>
          <Plus size={18} />
          <span>Nouveau participant</span>
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Rechercher par nom, email ou téléphone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <div className="filter-select">
            <Tag size={16} />
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">Tous types</option>
              {Object.entries(TYPE_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>{config.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-select">
            <Link2 size={16} />
            <select value={linkedFilter} onChange={(e) => setLinkedFilter(e.target.value)}>
              <option value="all">Tous liens</option>
              <option value="linked">Lié à un utilisateur</option>
              <option value="unlinked">Non lié</option>
            </select>
          </div>

          <div className="filter-select">
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="name-asc">Nom A-Z</option>
              <option value="name-desc">Nom Z-A</option>
              <option value="id-asc">ID ↑</option>
              <option value="id-desc">ID ↓</option>
            </select>
          </div>

          <div className="view-toggle">
            <button className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>
              <List size={18} />
            </button>
            <button className={`view-toggle-btn ${viewMode === 'card' ? 'active' : ''}`} onClick={() => setViewMode('card')}>
              <LayoutGrid size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* BULK ACTIONS */}
      {selectedParticipants.length > 0 && (
        <div className="bulk-actions-bar">
          <div className="bulk-info">
            <Users size={16} />
            <span><strong>{selectedParticipants.length}</strong> sélectionné{selectedParticipants.length > 1 ? 's' : ''}</span>
          </div>
          <div className="bulk-buttons">
            <button className="bulk-btn delete" onClick={handleBulkDelete}>
              <Trash2 size={14} /> Supprimer
            </button>
            <button className="bulk-btn" onClick={() => setSelectedParticipants([])}>
              <X size={14} /> Annuler
            </button>
          </div>
        </div>
      )}

      <div className="results-info">
        <span>{filteredParticipants.length} participant{filteredParticipants.length !== 1 ? 's' : ''}</span>
        {loading && <Loader2 size={16} style={{ marginLeft: 8, animation: 'spin 1s linear infinite' }} />}
      </div>

      {/* LOADING STATE */}
      {loading && participants.length === 0 && (
        <div className="empty-state" style={{ padding: 60 }}>
          <Loader2 size={48} style={{ animation: 'spin 1s linear infinite' }} />
          <h3>Chargement...</h3>
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === 'list' && !loading && (
        <div className="participants-table-container">
          <table className="participants-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <button className="checkbox-btn" onClick={toggleSelectAll}>
                    {allSelected ? <CheckCircle size={18} /> : someSelected ? <CheckCircle size={18} style={{ color: '#1e5a8b' }} /> : <XCircle size={18} />}
                  </button>
                </th>
                <th>ID</th>
                <th>Nom</th>
                <th>Email</th>
                <th>Téléphone</th>
                <th>Type</th>
                <th>Utilisateur lié</th>
                <th style={{ width: 180 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredParticipants.length === 0 ? (
                <tr><td colSpan={8} className="empty-table-cell">
                  <div className="empty-state" style={{ padding: 40 }}>
                    <Users size={48} />
                    <h3>Aucun participant</h3>
                  </div>
                </td></tr>
              ) : filteredParticipants.map(p => {
                const typeConfig = getTypeConfig(p.participantType)
                const TypeIcon = typeConfig.icon
                const isSelected = selectedParticipants.includes(p.id)
                return (
                  <tr key={p.id} className={isSelected ? 'selected-row' : ''}>
                    <td>
                      <button className="checkbox-btn" onClick={() => toggleSelectParticipant(p.id)}>
                        {isSelected ? <CheckCircle size={18} /> : <XCircle size={18} />}
                      </button>
                    </td>
                    <td><span className="participant-id">#{p.id}</span></td>
                    <td>
                      <div className="participant-cell">
                        <div className="participant-avatar" style={{ backgroundColor: typeConfig.color + '20', color: typeConfig.color }}>
                          {getInitials(p.fullName)}
                        </div>
                        <div>
                          <div className="participant-name">{p.fullName}</div>
                          {p.representativeName && <div style={{ fontSize: 12, color: '#9ca3af' }}>{p.representativeName}</div>}
                        </div>
                      </div>
                    </td>
                    <td><div className="participant-email">{p.email}</div></td>
                    <td><div className="participant-phone">{p.phone || '—'}</div></td>
                    <td>
                      <span className="type-badge" style={{ backgroundColor: typeConfig.bg, color: typeConfig.color }}>
                        <TypeIcon size={12} style={{ marginRight: 4 }} />
                        {typeConfig.label}
                      </span>
                    </td>
                    <td>
                      {p.linkedUserId ? (
                        <span className="linked-user-badge">
                          <Link2 size={12} /> {p.linkedUserName || 'Utilisateur'}
                        </span>
                      ) : (
                        <span className="no-link">—</span>
                      )}
                    </td>
                    <td>
                      <div className="participant-actions">
                        <button className="participant-action-btn" onClick={() => setDetailsParticipant(p)} title="Détails"><Eye size={14} /></button>
                        <button className="participant-action-btn" onClick={() => handleEdit(p)} title="Modifier"><Edit size={14} /></button>
                        <button className="participant-action-btn delete" onClick={() => handleDelete(p.id)} title="Supprimer"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* CARD VIEW */}
      {viewMode === 'card' && !loading && (
        <div className="meetings-grid">
          {filteredParticipants.length === 0 ? (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <Users size={48} />
              <h3>Aucun participant</h3>
            </div>
          ) : filteredParticipants.map(p => {
            const typeConfig = getTypeConfig(p.participantType)
            const TypeIcon = typeConfig.icon
            const isSelected = selectedParticipants.includes(p.id)
            return (
              <div className={`participant-card ${isSelected ? 'participant-card-selected' : ''}`} key={p.id}>
                <div className="participant-card-select">
                  <button className="checkbox-btn" onClick={() => toggleSelectParticipant(p.id)}>
                    {isSelected ? <CheckCircle size={18} /> : <XCircle size={18} />}
                  </button>
                </div>
                <div className="participant-card-header">
                  <div className="participant-avatar-large" style={{ backgroundColor: typeConfig.color + '20', color: typeConfig.color }}>
                    {getInitials(p.fullName)}
                  </div>
                  <span className="type-badge" style={{ backgroundColor: typeConfig.bg, color: typeConfig.color }}>
                    <TypeIcon size={12} style={{ marginRight: 4 }} />
                    {typeConfig.label}
                  </span>
                </div>
                <h3 className="participant-card-name">{p.fullName}</h3>
                {p.representativeName && <p style={{ fontSize: 13, color: '#9ca3af', margin: '2px 0 0 0' }}>{p.representativeName}</p>}
                <p className="participant-card-email">{p.email}</p>
                <div className="participant-card-details">
                  <div className="participant-card-detail"><Phone size={14} /> {p.phone || '—'}</div>
                  {p.linkedUserId && (
                    <div className="participant-card-detail"><Link2 size={14} /> {p.linkedUserName || 'Utilisateur'}</div>
                  )}
                </div>
                <div className="meeting-actions-bar">
                  <button className="action-btn-main" style={{ color: '#2563eb', borderColor: '#2563eb40', backgroundColor: '#2563eb10' }} onClick={() => setDetailsParticipant(p)}>
                    <Eye size={14} /> Détails
                  </button>
                  <button className="action-btn-main" style={{ color: '#374151', borderColor: '#37415140', backgroundColor: '#37415110' }} onClick={() => handleEdit(p)}>
                    <Edit size={14} /> Modifier
                  </button>
                  <button className="action-btn-main" style={{ color: '#dc2626', borderColor: '#dc262640', backgroundColor: '#dc262610' }} onClick={() => handleDelete(p.id)}>
                    <Trash2 size={14} /> Suppr.
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* CREATE/EDIT MODAL */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingParticipant ? '✏️ Modifier' : '🤝 Nouveau'}</h2>
              <button className="modal-close" onClick={closeModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label><User size={14} /> Nom complet <span className="field-required">*</span></label>
                  <input type="text" name="fullName" className={`field-input ${errors.fullName ? 'field-error' : ''}`}
                    value={formData.fullName} onChange={handleInputChange} placeholder="Nom complet" />
                  {errors.fullName && <span className="field-error-msg">{errors.fullName}</span>}
                </div>
                <div className="form-group">
                  <label><User size={14} /> Nom représentant</label>
                  <input type="text" name="representativeName" className="field-input"
                    value={formData.representativeName} onChange={handleInputChange} placeholder="Nom du représentant" />
                </div>
              </div>
              <div className="form-group">
                <label><Mail size={14} /> Email <span className="field-required">*</span></label>
                <input type="email" name="email" className={`field-input ${errors.email ? 'field-error' : ''}`}
                  value={formData.email} onChange={handleInputChange} placeholder="email@example.com" />
                {errors.email && <span className="field-error-msg">{errors.email}</span>}
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label><Phone size={14} /> Téléphone</label>
                  <input type="text" name="phone" className="field-input"
                    value={formData.phone} onChange={handleInputChange} placeholder="+212 5XX-XXXXXX" />
                </div>
                <div className="form-group">
                  <label><Tag size={14} /> Type</label>
                  <div className="field-select-wrap">
                    <select name="participantType" className="field-select" value={formData.participantType} onChange={handleInputChange}>
                      {Object.entries(TYPE_CONFIG).map(([key, config]) => (
                        <option key={key} value={key}>{config.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
              </div>
              <div className="form-group">
                <label><Link2 size={14} /> Utilisateur lié (optionnel)</label>
                <div className="field-select-wrap">
                  <select name="linkedUserId" className="field-select" value={formData.linkedUserId} onChange={handleInputChange}>
                    <option value="">— Aucun —</option>
                    {linkedUsers.map((user) => (
                      <option key={user.id} value={user.id}>{user.fullName || user.name || user.username} ({user.role || 'user'})</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </div>
                <span className="field-hint">Lier ce participant à un compte utilisateur existant</span>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeModal}>Annuler</button>
                <button type="submit" className="btn-submit">
                  <Save size={18} /> {editingParticipant ? 'Enregistrer' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {detailsParticipant && (
        <div className="modal-overlay" onClick={() => setDetailsParticipant(null)}>
          <div className="modal-content modal-medium" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><User size={20} /> Détails</h2>
              <button className="modal-close" onClick={() => setDetailsParticipant(null)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <div className="details-content">
                <div className="details-header">
                  <div className="participant-avatar-large" style={{
                    backgroundColor: getTypeConfig(detailsParticipant.participantType).color + '20',
                    color: getTypeConfig(detailsParticipant.participantType).color
                  }}>
                    {getInitials(detailsParticipant.fullName)}
                  </div>
                  <div>
                    <h3>{detailsParticipant.fullName}</h3>
                    {detailsParticipant.representativeName && <p style={{ color: '#6b7280', margin: '2px 0 0 0', fontSize: 14 }}>{detailsParticipant.representativeName}</p>}
                    <p style={{ color: '#6b7280', margin: '4px 0 0 0' }}>{detailsParticipant.email}</p>
                  </div>
                  <span className="type-badge" style={{
                    backgroundColor: getTypeConfig(detailsParticipant.participantType).bg,
                    color: getTypeConfig(detailsParticipant.participantType).color
                  }}>
                    {getTypeConfig(detailsParticipant.participantType).label}
                  </span>
                </div>
                <div className="details-grid">
                  <div className="detail-block"><label>ID</label><p>#{detailsParticipant.id}</p></div>
                  <div className="detail-block"><label>Email</label><p>{detailsParticipant.email}</p></div>
                  <div className="detail-block"><label>Téléphone</label><p>{detailsParticipant.phone || '—'}</p></div>
                  <div className="detail-block"><label>Type</label><p>{getTypeConfig(detailsParticipant.participantType).label}</p></div>
                </div>
                {detailsParticipant.linkedUserId && (
                  <div className="detail-block full">
                    <label><Link2 size={14} /> Utilisateur lié</label>
                    <div className="linked-user-box">
                      <User size={16} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{detailsParticipant.linkedUserName || 'Utilisateur'}</div>
                        <div style={{ fontSize: 13, color: '#6b7280' }}>Rôle: {detailsParticipant.linkedUserRole || 'user'}</div>
                      </div>
                    </div>
                  </div>
                )}
                <div className="detail-block full" style={{ marginTop: 8 }}>
                  <label>Statut</label>
                  <span className="type-badge" style={{
                    backgroundColor: detailsParticipant.active ? '#d1fae5' : '#fee2e2',
                    color: detailsParticipant.active ? '#059669' : '#dc2626'
                  }}>
                    {detailsParticipant.active ? 'Actif' : 'Inactif'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
    </div>
  )
}