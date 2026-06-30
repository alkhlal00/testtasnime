import React, { useState, useEffect } from 'react'
import {
  Search, Plus, Filter, ChevronDown, X, Edit, Trash2, Eye,
  Save, Mail, Shield, CheckCircle, XCircle, KeyRound,
  LayoutGrid, List, User, Lock, AlertTriangle, Users, Loader2
} from 'lucide-react'
import './User.css'
import { apiGet, apiDelete, apiFetch, apiPatch } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'

// ============ ROLE CONFIGURATION ============
const ROLE_TYPES = {
  ADMIN: { label: 'Administrateur', color: '#7c3aed', bg: '#ede9fe' },
  PHOTOGRAPHER: { label: 'Photographe / Presse', color: '#2563eb', bg: '#dbeafe' },
  USER: { label: 'Chef de Division', color: '#059669', bg: '#d1fae5' },
  SECRETARY: { label: 'Secrétaire Général', color: '#d97706', bg: '#fef3c7' },
  RAPPORTEUR: { label: 'Rapporteur', color: '#db2777', bg: '#fce7f3' },
  DAI: { label: 'DAI', color: '#6b7280', bg: '#f3f4f6' },
  LOGISTICS: { label: 'Logistique', color: '#6b7280', bg: '#f3f4f6' },
  SALLE: { label: 'Responsable Salle', color: '#7c3aed', bg: '#ede9fe' },
  INFORMATIC: { label: 'Responsable Informatique', color: '#2563eb', bg: '#dbeafe' },
  SOUNDING: { label: 'Responsable Sonorisation', color: '#db2777', bg: '#fce7f3' },
}

// ============ MAIN COMPONENT ============
export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [activeFilter, setActiveFilter] = useState('all')
  const [sortBy, setSortBy] = useState('id-asc')
  const [viewMode, setViewMode] = useState('list')
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [detailsUser, setDetailsUser] = useState(null)
  const [passwordUser, setPasswordUser] = useState(null)
  const [bulkPasswordModal, setBulkPasswordModal] = useState(false)
  const [selectedUsers, setSelectedUsers] = useState([])
  const [toast, setToast] = useState(null)
  const [errors, setErrors] = useState({})

  // ConfirmDialog state for delete
  const [deleteDialog, setDeleteDialog] = useState({
    isOpen: false,
    user: null
  })

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'USER',
    active: 1,
    password: ''
  })

  const [passwordForm, setPasswordForm] = useState({
    useDefault: true,
    customPassword: ''
  })

  // ============ LOAD USERS ON MOUNT ============
  useEffect(() => {
    loadUsers()
  }, [])

  const loadUsers = async () => {
    setLoading(true)
    try {
      const response = await apiGet('/api/users')
      const data = await response.json()
      const usersList = Array.isArray(data) ? data : (data?.content || data?.data || data?.users || [])
      setUsers(usersList)
    } catch (error) {
      showToastMessage(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const resetForm = () => {
    setFormData({ name: '', email: '', role: 'DAI', active: 1, password: '' })
    setErrors({})
    setEditingUser(null)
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
    if (!formData.name.trim()) newErrors.name = 'Nom requis'
    if (!formData.email.trim()) {
      newErrors.email = 'Email requis'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Email invalide'
    }
    if (!editingUser && !formData.password.trim()) {
      newErrors.password = 'Mot de passe requis'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  // ============ CREATE/UPDATE USER ============
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) {
      showToastMessage('Veuillez corriger les erreurs', 'error')
      return
    }

    const userData = {
      name: formData.name,
      email: formData.email,
      role: formData.role,
      active: parseInt(formData.active),
      ...(formData.password ? { password: formData.password } : {})
    }

    try {
      if (editingUser) {
        const response = await apiFetch(`/api/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify(userData)
        })
        showToastMessage('✅ Utilisateur modifié', 'success')
      } else {
        const response = await apiFetch('/api/users', {
          method: 'POST',
          body: JSON.stringify(userData)
        })
        showToastMessage('✅ Utilisateur créé', 'success')
      }
      closeModal()
      await loadUsers()
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  // ============ EDIT USER ============
  const handleEdit = (user) => {
    setFormData({
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      password: ''
    })
    setEditingUser(user)
    setShowModal(true)
  }

  // ============ DELETE USER (PERMANENT) ============
  const openDeleteDialog = (user) => {
    setDeleteDialog({
      isOpen: true,
      user: user
    })
  }

  const closeDeleteDialog = () => {
    setDeleteDialog({ isOpen: false, user: null })
  }

  const performDelete = async () => {
    const user = deleteDialog.user
    if (!user) return

    try {
      // DELETE /api/users/{id}?mode=delete  → permanent deletion
      await apiDelete(`/api/users/${user.id}?mode=hard`)

      setUsers(prev => prev.filter(u => u.id !== user.id))
      setSelectedUsers(prev => prev.filter(uid => uid !== user.id))
      showToastMessage('Utilisateur supprimé définitivement', 'info')
    } catch (error) {
      showToastMessage(error.message, 'error')
    } finally {
      closeDeleteDialog()
    }
  }

  // ============ TOGGLE ACTIVE STATUS ============
  const handleToggleActive = async (user) => {
    try {
      const updatedUser = { ...user, active: user.active ? 0 : 1 }
      if (user.active) {
        const response = await apiDelete(`/api/users/${user.id}?mode=deactivate`)
      } else {

        const response = await apiPatch(`/api/users/${user.id}/reactivate`)
      }
      setUsers(prev => prev.map(u => u.id === user.id ? updatedUser : u))
      showToastMessage('✅ Statut mis à jour', 'success')
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  // ============ RESET PASSWORD ============
  const handleResetPassword = async (userId, newPassword) => {
    try {
      const user = users.find(u => u.id === userId)
      if (!user) return

      const response = await apiFetch(`/api/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify({ ...user, password: newPassword })
      })

      showToastMessage('🔑 Mot de passe réinitialisé', 'success')
      setPasswordUser(null)
      setPasswordForm({ useDefault: true, customPassword: '' })
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  // ============ BULK RESET PASSWORD ============
  const handleBulkResetPassword = async () => {
    const newPassword = passwordForm.useDefault ? '12345678' : passwordForm.customPassword
    if (!passwordForm.useDefault && !passwordForm.customPassword) {
      showToastMessage('Veuillez entrer un mot de passe', 'error')
      return
    }

    try {
      await Promise.all(selectedUsers.map(async (id) => {
        const user = users.find(u => u.id === id)
        if (user) {
          await apiFetch(`/api/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ ...user, password: newPassword })
          })
        }
      }))

      showToastMessage(`🔑 Mots de passe réinitialisés (${selectedUsers.length})`, 'success')
      setSelectedUsers([])
      setBulkPasswordModal(false)
      setPasswordForm({ useDefault: true, customPassword: '' })
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  // ============ BULK DELETE (PERMANENT) ============
  const handleBulkDelete = async () => {
    if (!window.confirm(`Supprimer définitivement ${selectedUsers.length} utilisateurs ?`)) return

    try {
      await Promise.all(selectedUsers.map(id =>
        apiDelete(`/api/users/${id}?mode=delete`)
      ))

      setUsers(prev => prev.filter(u => !selectedUsers.includes(u.id)))
      showToastMessage(`${selectedUsers.length} utilisateurs supprimés`, 'info')
      setSelectedUsers([])
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  const toggleSelectUser = (id) => {
    setSelectedUsers(prev =>
      prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    const allIds = filteredUsers.map(u => u.id)
    const allSelected = allIds.every(id => selectedUsers.includes(id))
    if (allSelected) {
      setSelectedUsers(prev => prev.filter(id => !allIds.includes(id)))
    } else {
      setSelectedUsers(prev => [...new Set([...prev, ...allIds])])
    }
  }

  const filteredUsers = users.filter(user => {
    const matchesSearch =
      user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesRole = roleFilter === 'all' || user.role === roleFilter
    const matchesActive = activeFilter === 'all' ||
      (activeFilter === 'active' && user.active === 1) ||
      (activeFilter === 'inactive' && user.active === 0)
    return matchesSearch && matchesRole && matchesActive
  }).sort((a, b) => {
    if (sortBy === 'id-asc') return a.id - b.id
    if (sortBy === 'id-desc') return b.id - a.id
    if (sortBy === 'name-asc') return a.name?.localeCompare(b.name)
    if (sortBy === 'name-desc') return b.name?.localeCompare(a.name)
    return 0
  })

  const getInitials = (name) => {
    if (!name) return '?'
    const parts = name.split(' ')
    return parts.map(p => p[0]).join('').toUpperCase().slice(0, 2)
  }

  const allSelected = filteredUsers.length > 0 && filteredUsers.every(u => selectedUsers.includes(u.id))
  const someSelected = filteredUsers.some(u => selectedUsers.includes(u.id))

  // ============ LOADING STATE ============
  if (loading) {
    return (
      <div className="reunions-page">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '16px', color: '#1e5a8b' }}>
          <Loader2 size={40} style={{ animation: 'spin 1s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p>Chargement des utilisateurs...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="reunions-page">
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      {/* Delete ConfirmDialog — permanent deletion */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={closeDeleteDialog}
        onConfirm={performDelete}
        title="Supprimer définitivement"
        message={
          deleteDialog.user
            ? `Êtes-vous sûr de vouloir supprimer définitivement "${deleteDialog.user.name}" ? Cette action est irréversible.`
            : ''
        }
        icon={AlertTriangle}
        confirmLabel="Supprimer"
        confirmColor="#dc2626"
      />

      <div className="page-header">
        <div className="header-content">
          <h1>👥 Utilisateurs</h1>
          <p className="text-muted">Gérez les utilisateurs et leurs permissions</p>
        </div>
        <button className="btn-primary" onClick={openModal}>
          <Plus size={18} />
          <span>Nouvel utilisateur</span>
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Rechercher par nom ou email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <div className="filter-select">
            <Shield size={16} />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">Tous rôles</option>
              {Object.entries(ROLE_TYPES).map(([key, config]) => (
                <option key={key} value={key}>{config.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-select">
            <CheckCircle size={16} />
            <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}>
              <option value="all">Tous statuts</option>
              <option value="active">Actif</option>
              <option value="inactive">Inactif</option>
            </select>
          </div>

          <div className="filter-select">
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="id-asc">ID ↑</option>
              <option value="id-desc">ID ↓</option>
              <option value="name-asc">Nom A-Z</option>
              <option value="name-desc">Nom Z-A</option>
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
      {selectedUsers.length > 0 && (
        <div className="bulk-actions-bar">
          <div className="bulk-info">
            <Users size={16} />
            <span><strong>{selectedUsers.length}</strong> sélectionné{selectedUsers.length > 1 ? 's' : ''}</span>
          </div>
          <div className="bulk-buttons">
            <button className="bulk-btn" onClick={() => setBulkPasswordModal(true)}>
              <KeyRound size={14} /> Réinit. MDP
            </button>
            <button className="bulk-btn delete" onClick={handleBulkDelete}>
              <Trash2 size={14} /> Supprimer
            </button>
            <button className="bulk-btn" onClick={() => setSelectedUsers([])}>
              <X size={14} /> Annuler
            </button>
          </div>
        </div>
      )}

      <div className="results-info">
        <span>{filteredUsers.length} utilisateur{filteredUsers.length !== 1 ? 's' : ''}</span>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="users-table-container">
          <table className="users-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <button className="checkbox-btn" onClick={toggleSelectAll}>
                    {allSelected ? <CheckCircle size={18} /> : someSelected ? <CheckCircle size={18} style={{ color: '#1e5a8b' }} /> : <XCircle size={18} />}
                  </button>
                </th>
                <th>ID</th>
                <th>Utilisateur</th>
                <th>Email</th>
                <th>Rôle</th>
                <th>Statut</th>
                <th style={{ width: 180 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr><td colSpan={7} className="empty-table-cell">
                  <div className="empty-state" style={{ padding: 40 }}>
                    <Users size={48} />
                    <h3>Aucun utilisateur</h3>
                  </div>
                </td></tr>
              ) : filteredUsers.map(user => {
                const roleConfig = ROLE_TYPES[user.role]
                const isSelected = selectedUsers.includes(user.id)
                return (
                  <tr key={user.id} className={isSelected ? 'selected-row' : ''}>
                    <td>
                      <button className="checkbox-btn" onClick={() => toggleSelectUser(user.id)}>
                        {isSelected ? <CheckCircle size={18} /> : <XCircle size={18} />}
                      </button>
                    </td>
                    <td><span className="user-id">#{user.id}</span></td>
                    <td>
                      <div className="user-cell">
                        <div className="user-avatar">{getInitials(user.name)}</div>
                        <div className="user-name">{user.name}</div>
                      </div>
                    </td>
                    <td><div className="user-email">{user.email}</div></td>
                    <td>
                      <span className="role-badge" style={{ backgroundColor: roleConfig?.bg, color: roleConfig?.color }}>
                        {roleConfig?.label}
                      </span>
                    </td>
                    <td>
                      <button
                        className={`active-toggle ${user.active ? 'active' : 'inactive'}`}
                        onClick={() => handleToggleActive(user)}
                        title={user.active ? 'Désactiver' : 'Activer'}
                      >
                        {user.active ? <CheckCircle size={14} /> : <XCircle size={14} />}
                        {user.active ? 'Actif' : 'Inactif'}
                      </button>
                    </td>
                    <td>
                      <div className="user-actions">
                        <button className="user-action-btn" onClick={() => setDetailsUser(user)} title="Détails"><Eye size={18} /></button>
                        <button className="user-action-btn" onClick={() => handleEdit(user)} title="Modifier"><Edit size={18} /></button>
                        <button className="user-action-btn" onClick={() => setPasswordUser(user)} title="MDP"><KeyRound size={18} /></button>
                        {/* <button className="user-action-btn delete" onClick={() => openDeleteDialog(user)} title="Supprimer définitivement"><Trash2 size={14} /></button> */}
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
      {viewMode === 'card' && (
        <div className="meetings-grid">
          {filteredUsers.length === 0 ? (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <Users size={48} />
              <h3>Aucun utilisateur</h3>
            </div>
          ) : filteredUsers.map(user => {
            const roleConfig = ROLE_TYPES[user.role]
            const isSelected = selectedUsers.includes(user.id)
            return (
              <div className={`user-card ${isSelected ? 'user-card-selected' : ''}`} key={user.id}>
                <div className="user-card-select">
                  <button className="checkbox-btn" onClick={() => toggleSelectUser(user.id)}>
                    {isSelected ? <CheckCircle size={18} /> : <XCircle size={18} />}
                  </button>
                </div>
                <div className="user-card-header">
                  <div className="user-avatar-large">{getInitials(user.name)}</div>
                  <span className="role-badge" style={{ backgroundColor: roleConfig?.bg, color: roleConfig?.color }}>
                    {roleConfig?.label}
                  </span>
                </div>
                <h3 className="user-card-name">{user.name}</h3>
                <p className="user-card-email">{user.email}</p>
                <div className="user-card-meta">
                  <span className="user-id">ID: #{user.id}</span>
                  <button
                    className={`active-toggle ${user.active ? 'active' : 'inactive'}`}
                    onClick={() => handleToggleActive(user)}
                  >
                    {user.active ? <CheckCircle size={14} /> : <XCircle size={14} />}
                    {user.active ? 'Actif' : 'Inactif'}
                  </button>
                </div>
                <div className="meeting-actions-bar">
                  <button className="action-btn-main" style={{ color: '#2563eb', borderColor: '#2563eb40', backgroundColor: '#2563eb10' }} onClick={() => setDetailsUser(user)}>
                    <Eye size={14} /> Détails
                  </button>
                  <button className="action-btn-main" style={{ color: '#374151', borderColor: '#37415140', backgroundColor: '#37415110' }} onClick={() => handleEdit(user)}>
                    <Edit size={14} /> Modifier
                  </button>
                  <button className="action-btn-main" style={{ color: '#f59e0b', borderColor: '#f59e0b40', backgroundColor: '#f59e0b10' }} onClick={() => setPasswordUser(user)}>
                    <KeyRound size={14} /> MDP
                  </button>
                  <button className="action-btn-main" style={{ color: '#dc2626', borderColor: '#dc262640', backgroundColor: '#dc262610' }} onClick={() => openDeleteDialog(user)}>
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
              <h2>{editingUser ? '✏️ Modifier' : '👤 Nouveau'}</h2>
              <button className="modal-close" onClick={closeModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label><User size={14} /> Nom <span className="field-required">*</span></label>
                <input type="text" name="name" className={`field-input ${errors.name ? 'field-error' : ''}`}
                  value={formData.name} onChange={handleInputChange} placeholder="Nom complet" />
                {errors.name && <span className="field-error-msg">{errors.name}</span>}
              </div>
              <div className="form-group">
                <label><Mail size={14} /> Email <span className="field-required">*</span></label>
                <input type="email" name="email" className={`field-input ${errors.email ? 'field-error' : ''}`}
                  value={formData.email} onChange={handleInputChange} placeholder="email@province.gov.ma" />
                {errors.email && <span className="field-error-msg">{errors.email}</span>}
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label><Shield size={14} /> Rôle</label>
                  <div className="field-select-wrap">
                    <select name="role" className="field-select" value={formData.role} onChange={handleInputChange}>
                      {Object.entries(ROLE_TYPES).map(([key, config]) => (
                        <option key={key} value={key}>{config.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
                <div className="form-group">
                  <label><CheckCircle size={14} /> Statut</label>
                  <div className="field-select-wrap">
                    <select name="active" className="field-select" value={formData.active} onChange={handleInputChange}>
                      <option value={1}>Actif</option>
                      <option value={0}>Inactif</option>
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
              </div>
              {!editingUser && (
                <div className="form-group">
                  <label><Lock size={14} /> Mot de passe <span className="field-required">*</span></label>
                  <input type="text" name="password" className={`field-input ${errors.password ? 'field-error' : ''}`}
                    value={formData.password} onChange={handleInputChange} placeholder="12345678" />
                  <span className="field-hint">Par défaut: 12345678</span>
                  {errors.password && <span className="field-error-msg">{errors.password}</span>}
                </div>
              )}
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeModal}>Annuler</button>
                <button type="submit" className="btn-submit">
                  <Save size={18} /> {editingUser ? 'Enregistrer' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {detailsUser && (
        <div className="modal-overlay" onClick={() => setDetailsUser(null)}>
          <div className="modal-content modal-medium" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><User size={20} /> Détails</h2>
              <button className="modal-close" onClick={() => setDetailsUser(null)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <div className="details-content">
                <div className="details-header">
                  <div className="user-avatar-large">{getInitials(detailsUser.name)}</div>
                  <div>
                    <h3>{detailsUser.name}</h3>
                    <p style={{ color: '#6b7280', margin: '4px 0 0 0' }}>{detailsUser.email}</p>
                  </div>
                  <span className="role-badge" style={{ backgroundColor: ROLE_TYPES[detailsUser.role]?.bg, color: ROLE_TYPES[detailsUser.role]?.color }}>
                    {ROLE_TYPES[detailsUser.role]?.label}
                  </span>
                </div>
                <div className="details-grid">
                  <div className="detail-block"><label>ID</label><p>#{detailsUser.id}</p></div>
                  <div className="detail-block"><label>Email</label><p>{detailsUser.email}</p></div>
                  <div className="detail-block"><label>Rôle</label><p>{ROLE_TYPES[detailsUser.role]?.label}</p></div>
                  <div className="detail-block"><label>Statut</label><p>{detailsUser.active ? 'Actif' : 'Inactif'}</p></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PASSWORD RESET MODAL */}
      {passwordUser && (
        <div className="modal-overlay" onClick={() => setPasswordUser(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><KeyRound size={20} /> Réinit. MDP</h2>
              <button className="modal-close" onClick={() => setPasswordUser(null)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <p className="replan-info"><strong>{passwordUser.name}</strong> ({passwordUser.email})</p>
              <div className="password-options">
                <label className="password-option">
                  <input type="radio" checked={passwordForm.useDefault} onChange={() => setPasswordForm({ ...passwordForm, useDefault: true })} />
                  <span>Défaut: <strong>12345678</strong></span>
                </label>
                <label className="password-option">
                  <input type="radio" checked={!passwordForm.useDefault} onChange={() => setPasswordForm({ ...passwordForm, useDefault: false })} />
                  <span>Personnalisé</span>
                </label>
              </div>
              {!passwordForm.useDefault && (
                <div className="form-group">
                  <label><Lock size={14} /> Nouveau MDP</label>
                  <input type="text" className="field-input" value={passwordForm.customPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, customPassword: e.target.value })} placeholder="Mot de passe" />
                </div>
              )}
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setPasswordUser(null)}>Annuler</button>
                <button type="button" className="btn-submit" onClick={() => handleResetPassword(passwordUser.id, passwordForm.useDefault ? '12345678' : passwordForm.customPassword)}>
                  <KeyRound size={18} /> Réinitialiser
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BULK PASSWORD MODAL */}
      {bulkPasswordModal && (
        <div className="modal-overlay" onClick={() => setBulkPasswordModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><KeyRound size={20} /> Réinit. groupée</h2>
              <button className="modal-close" onClick={() => setBulkPasswordModal(false)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <div className="availability-conflict-banner" style={{ background: '#dbeafe', borderLeftColor: '#2563eb', color: '#1e40af' }}>
                <Users size={16} />
                <div><strong>{selectedUsers.length} utilisateurs</strong> sélectionnés</div>
              </div>
              <div className="password-options">
                <label className="password-option">
                  <input type="radio" checked={passwordForm.useDefault} onChange={() => setPasswordForm({ ...passwordForm, useDefault: true })} />
                  <span>Défaut: <strong>12345678</strong></span>
                </label>
                <label className="password-option">
                  <input type="radio" checked={!passwordForm.useDefault} onChange={() => setPasswordForm({ ...passwordForm, useDefault: false })} />
                  <span>Personnalisé</span>
                </label>
              </div>
              {!passwordForm.useDefault && (
                <div className="form-group">
                  <label><Lock size={14} /> Nouveau MDP</label>
                  <input type="text" className="field-input" value={passwordForm.customPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, customPassword: e.target.value })} placeholder="Mot de passe" />
                </div>
              )}
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setBulkPasswordModal(false)}>Annuler</button>
                <button type="button" className="btn-submit" onClick={handleBulkResetPassword}>
                  <KeyRound size={18} /> Réinitialiser {selectedUsers.length}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
    </div>
  )
}