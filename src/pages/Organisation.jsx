import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import {
  Search, Plus, Filter, ChevronDown, X, Edit, Trash2, Eye,
  Save, CheckCircle, XCircle, HelpCircle, ClipboardCheck,
  LayoutGrid, List, Calendar, MapPin, Clock, Loader2,
  Building2, Monitor, Mic2, Camera, CheckSquare, Square,
  ChevronRight, ArrowLeft, Users, Shield, AlertTriangle,
  Sparkles, ArrowUpCircle, ArrowDownCircle, FileText
} from 'lucide-react'
import './Organisation.css'
import { apiGet, apiDelete, apiFetch, apiPatch } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'

// ============ ROLE CONFIGURATION ============
const ROLES = {
  SALLE: {
    key: 'SALLE',
    label: 'Responsable Salle',
    shortLabel: 'Salle',
    icon: Building2,
    color: '#7c3aed',
    bg: '#ede9fe',
    responsable: 'MAATI ALLAH ANAS',
    cellule: 'Logistique et Accueil',
    mission: 'Garantir la conformité de l\'espace, l\'accueil des participants et le bon déroulement de la réunion.'
  },
  INFORMATIQUE: {
    key: 'INFORMATIQUE',
    label: 'Responsable Informatique',
    shortLabel: 'Informatique',
    icon: Monitor,
    color: '#2563eb',
    bg: '#dbeafe',
    responsable: 'MAROUANE',
    cellule: 'Support Technique',
    mission: 'Assurer la disponibilité du matériel informatique, des réseaux et la diffusion fluide des supports visuels.'
  },
  SONORISATION: {
    key: 'SONORISATION',
    label: 'Responsable Sonorisation',
    shortLabel: 'Sonorisation',
    icon: Mic2,
    color: '#db2777',
    bg: '#fce7f3',
    responsable: 'Mr. NOURDDINE GHAZRANI',
    cellule: 'Technique Audio & Captation',
    mission: 'Garantir une couverture sonore optimale et l\'archivage audio-visuel complet de la réunion.'
  },
  PRESSE: {
    key: 'PRESSE',
    label: 'Responsable Presse',
    shortLabel: 'Presse',
    icon: Camera,
    color: '#059669',
    bg: '#d1fae5',
    responsable: 'EL ASRAR JIHANE NOUR',
    cellule: 'Médias',
    mission: 'Couvrir la réunion en photo et vidéo, produire les livrables visuels et archiver la mémoire médiatique.'
  }
}

// ============ TASK STATUS ============
const TASK_STATUS = {
  NOT_VERIFIED: { label: 'Non vérifié', color: '#d97706', bg: '#fef3c7', icon: Square },
  DONE: { label: 'Terminé', color: '#16a34a', bg: '#dcfce7', icon: CheckSquare },
  ISSUE: { label: 'Problème', color: '#dc2626', bg: '#fee2e2', icon: AlertTriangle },
}

// ============ MEETING STATUS COLORS ============
const MEETING_STATUS_CONFIG = {
  SCHEDULED: { color: '#2563eb', bg: '#dbeafe', label: 'Planifiée' },
  IN_PROGRESS: { color: '#16a34a', bg: '#dcfce7', label: 'En cours' },
  COMPLETED: { color: '#059669', bg: '#d1fae5', label: 'Terminée' },
  CANCELLED: { color: '#dc2626', bg: '#fee2e2', label: 'Annulée' },
  POSTPONED: { color: '#d97706', bg: '#fef3c7', label: 'Reportée' },
}

// ============ DEFAULT TASKS TEMPLATE ============
const DEFAULT_TASKS = {
  SALLE: [
    { id: 's1', phase: 'AVANT', text: 'Préparer la salle : agencement, équipements de confort (clim, éclairage) et supports physiques (écrans, pc)', status: 'NOT_VERIFIED', observations: '' },
    { id: 's2', phase: 'PENDANT', text: 'Accueillir les participants, vérifier les présences et les orienter vers leurs places', status: 'NOT_VERIFIED', observations: '' },
    { id: 's3', phase: 'PENDANT', text: 'Gérer les micros et réguler les déplacements en séance', status: 'NOT_VERIFIED', observations: '' },
    { id: 's4', phase: 'APRES', text: 'Remettre la salle en ordre et transmettre les listes de présence', status: 'NOT_VERIFIED', observations: '' },
  ],
  INFORMATIQUE: [
    { id: 'i1', phase: 'AVANT', text: 'Vérifier le matériel (ordinateurs, écrans, vidéoprojecteur, tableau interactif) et la connexion Internet', status: 'NOT_VERIFIED', observations: '' },
    { id: 'i2', phase: 'AVANT', text: 'Installer les applications et charger les supports de présentation en amont', status: 'NOT_VERIFIED', observations: '' },
    { id: 'i3', phase: 'PENDANT', text: 'Assurer la diffusion des présentations et intervenir en cas de panne informatique', status: 'NOT_VERIFIED', observations: '' },
    { id: 'i4', phase: 'APRES', text: 'Éteindre et ranger le matériel informatique en sécurité', status: 'NOT_VERIFIED', observations: '' },
  ],
  SONORISATION: [
    { id: 'so1', phase: 'AVANT', text: 'Tester et régler micros, haut-parleurs et console ; préparer le matériel d\'enregistrement', status: 'NOT_VERIFIED', observations: '' },
    { id: 'so2', phase: 'PENDANT', text: 'Gérer le mixage audio et superviser l\'enregistrement continu (son et caméra de salle)', status: 'NOT_VERIFIED', observations: '' },
    { id: 'so3', phase: 'APRES', text: 'Exporter et sauvegarder les fichiers d\'enregistrement ; ranger et recharger le matériel audio', status: 'NOT_VERIFIED', observations: '' },
  ],
  PRESSE: [
    { id: 'p1', phase: 'AVANT', text: 'Préparer le matériel (batteries rechargées, stockage libéré)', status: 'NOT_VERIFIED', observations: '' },
    { id: 'p2', phase: 'PENDANT', text: 'Réaliser la couverture photo/vidéo de manière stratégique et discrète', status: 'NOT_VERIFIED', observations: '' },
    { id: 'p3', phase: 'APRES', text: 'Sélectionner, monter et archiver les fichiers médias produits', status: 'NOT_VERIFIED', observations: '' },
  ]
}

// ============ TIME & DATE HELPERS ============
const formatTime = (timeInput) => {
  if (!timeInput) return '';
  if (Array.isArray(timeInput)) {
    const [hour, minute] = timeInput;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  if (typeof timeInput === 'object' && timeInput.hour !== undefined) {
    return `${String(timeInput.hour).padStart(2, '0')}:${String(timeInput.minute).padStart(2, '0')}`;
  }
  return String(timeInput).substring(0, 5);
}

const formatDate = (dateInput) => {
  if (!dateInput) return '';
  if (Array.isArray(dateInput)) {
    const [year, month, day] = dateInput;
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  }
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) {
    return String(dateInput);
  }
};

// ============ MAIN COMPONENT ============
export default function OrganisationPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const meetingId = searchParams.get('meetingId')

  const [loading, setLoading] = useState(true)

  // Selected meeting
  const [selectedMeeting, setSelectedMeeting] = useState(null)

  // Tasks state: { [roleKey]: [ { id, phase, text, status, observations } ] }
  const [tasks, setTasks] = useState({})
  const [tasksLoading, setTasksLoading] = useState(false)

  // Active role tab
  const [activeRole, setActiveRole] = useState('SALLE')

  // Observations modal
  const [obsModal, setObsModal] = useState({ isOpen: false, roleKey: null, taskId: null, text: '' })
  const [obsText, setObsText] = useState('')

  // Toast
  const [toast, setToast] = useState(null)

  // ============ LOAD MEETINGS ============
  useEffect(() => {
    if (meetingId) {
      loadMeetingAndTasks(meetingId)
    } else {
      setLoading(false)
    }
  }, [meetingId])

  const loadMeetingAndTasks = async (mId) => {
    setLoading(true)
    try {
      const response = await apiGet(`/api/meetings/${mId}`)
      const rawData = await response.json()
      const meetingData = rawData.data || rawData
      setSelectedMeeting(meetingData)
      setActiveRole('SALLE')
      await loadTasks(mId)
    } catch (error) {
      showToastMessage('Erreur lors du chargement de la réunion: ' + error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const loadTasks = async (meetingId) => {
    setTasksLoading(true)
    try {
      const response = await apiGet(`/api/meetings/${meetingId}/checklist`)
      const rawData = await response.json()
      const data = (rawData && rawData.data && !Array.isArray(rawData.data)) ? rawData.data : rawData
      const defaultTasks = getDefaultTasks()

      if (data && Object.keys(data).length > 0) {
        const normalized = { ...defaultTasks }
        Object.keys(data).forEach(key => {
          const role = key.toUpperCase()
          if (Array.isArray(data[key]) && data[key].length > 0) {
            normalized[role] = data[key].map(t => ({
              ...t,
              observations: t.observations || ''
            }))
          }
        })
        setTasks(normalized)
      } else {
        setTasks(defaultTasks)
      }
    } catch (error) {
      setTasks(getDefaultTasks())
      showToastMessage('Checklist initialisée avec les tâches par défaut', 'info')
    } finally {
      setTasksLoading(false)
    }
  }

  const getDefaultTasks = () => {
    const initial = {}
    Object.keys(DEFAULT_TASKS).forEach(role => {
      initial[role] = DEFAULT_TASKS[role].map(t => ({ ...t }))
    })
    return initial
  }

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleBackToMeetings = () => {
    navigate('/reunions')
  }

  // ============ TASK OPERATIONS ============
  const handleTaskStatusChange = async (roleKey, taskId, newStatus) => {
    setTasks(prev => ({
      ...prev,
      [roleKey]: prev[roleKey].map(t =>
        t.id === taskId ? { ...t, status: newStatus } : t
      )
    }))

    try {
      await apiPatch(`/api/meetings/${selectedMeeting.id}/checklist/${roleKey}/${taskId}`, {
        status: newStatus
      })
    } catch (error) {
      // Silent fail - state already updated optimistically
    }
  }

  const handleSaveAll = async () => {
    try {
      await apiFetch(`/api/meetings/${selectedMeeting.id}/checklist`, {
        method: 'PUT',
        body: JSON.stringify(tasks)
      })
      showToastMessage('✅ Checklist enregistrée', 'success')
    } catch (error) {
      showToastMessage(error.message, 'error')
    }
  }

  const handleInitializeDefault = async () => {
    const defaultTasks = getDefaultTasks()
    setTasks(defaultTasks)
    setActiveRole('SALLE')
    try {
      await apiFetch(`/api/meetings/${selectedMeeting.id}/checklist`, {
        method: 'PUT',
        body: JSON.stringify(defaultTasks)
      })
      showToastMessage('✅ Checklist initialisée et enregistrée', 'success')
    } catch (error) {
      showToastMessage('Erreur lors de la sauvegarde: ' + error.message, 'error')
    }
  }

  // ============ OBSERVATIONS ============
  const openObsModal = (roleKey, task) => {
    setObsModal({ isOpen: true, roleKey, taskId: task.id, text: task.text })
    setObsText(task.observations || '')
  }

  const closeObsModal = () => {
    setObsModal({ isOpen: false, roleKey: null, taskId: null, text: '' })
    setObsText('')
  }

  const saveObservations = async () => {
    if (!obsModal.roleKey || !obsModal.taskId) return

    const updatedTasks = {
      ...tasks,
      [obsModal.roleKey]: tasks[obsModal.roleKey].map(t =>
        t.id === obsModal.taskId ? { ...t, observations: obsText } : t
      )
    }
    setTasks(updatedTasks)

    try {
      await apiPatch(`/api/meetings/${selectedMeeting.id}/checklist/${obsModal.roleKey}/${obsModal.taskId}`, {
        observations: obsText
      })
    } catch (error) {
      // Silent
    }

    closeObsModal()
    showToastMessage('📝 Observation enregistrée', 'success')
  }

  // ============ STATS ============
  const getRoleStats = (roleKey) => {
    const roleTasks = tasks[roleKey] || []
    const total = roleTasks.length
    const done = roleTasks.filter(t => t.status === 'DONE').length
    const issue = roleTasks.filter(t => t.status === 'ISSUE').length
    const notVerified = roleTasks.filter(t => t.status === 'NOT_VERIFIED').length
    const progress = total > 0 ? Math.round((done / total) * 100) : 0
    return { total, done, issue, notVerified, progress }
  }

  const getGlobalStats = () => {
    let total = 0, done = 0, issue = 0
    Object.keys(tasks).forEach(role => {
      const s = getRoleStats(role)
      total += s.total
      done += s.done
      issue += s.issue
    })
    const progress = total > 0 ? Math.round((done / total) * 100) : 0
    return { total, done, issue, progress }
  }

  const getPhaseLabel = (phase) => {
    if (phase === 'AVANT') return { label: 'Avant la réunion', icon: ArrowUpCircle, color: '#2563eb' }
    if (phase === 'PENDANT') return { label: 'Pendant la réunion', icon: Sparkles, color: '#d97706' }
    return { label: 'Après la réunion', icon: ArrowDownCircle, color: '#059669' }
  }

  const getMeetingStatusConfig = (status) => {
    return MEETING_STATUS_CONFIG[status] || { color: '#6b7280', bg: '#f3f4f6', label: status }
  }

  // ============ MEETINGS VIEW OR EMPTY STATE ============
  if (loading) {
    return (
      <div className="reunions-page">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '16px', color: '#1e5a8b' }}>
          <Loader2 size={40} style={{ animation: 'spin 1s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p>Chargement des détails de l'organisation...</p>
        </div>
      </div>
    )
  }

  if (!meetingId || !selectedMeeting) {
    return (
      <div className="reunions-page">
        {toast && (
          <div className={`toast-notification toast-${toast.type}`}>
            {toast.message}
          </div>
        )}

        <div className="page-header">
          <div className="header-content">
            <h1>📋 Organisation</h1>
            <p className="text-muted">Gérer les checklists opérationnelles des réunions</p>
          </div>
        </div>

        <div className="empty-state" style={{ padding: '60px 20px', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', textAlign: 'center', marginTop: '20px' }}>
          <ClipboardCheck size={64} style={{ color: '#3b82f6', marginBottom: '20px' }} />
          <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#1e293b', marginBottom: '10px' }}>Aucune réunion sélectionnée</h3>
          <p style={{ color: '#64748b', marginBottom: '24px', maxWidth: '400px', marginLeft: 'auto', marginRight: 'auto' }}>
            Pour gérer l'organisation et la checklist d'une réunion, veuillez d'abord la sélectionner depuis la liste des réunions.
          </p>
          <button className="btn-primary" onClick={() => navigate('/reunions')} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: '0 auto' }}>
            <ArrowLeft size={18} />
            <span>Consulter les réunions</span>
          </button>
        </div>

        <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
      </div>
    )
  }

  // ============ CHECKLIST VIEW ============
  const globalStats = getGlobalStats()
  const roleKeys = Object.keys(tasks)
  const currentRole = ROLES[activeRole] || {
    key: activeRole,
    label: `Responsable ${activeRole}`,
    shortLabel: activeRole,
    icon: Building2,
    color: '#7c3aed',
    bg: '#ede9fe',
    responsable: 'Non spécifié',
    cellule: 'Opérations',
    mission: 'Assurer le bon déroulement opérationnel pour ce rôle.'
  }
  const RoleIcon = currentRole.icon || Building2
  const roleStats = getRoleStats(activeRole)

  return (
    <div className="reunions-page">
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      {/* Observations Modal */}
      {obsModal.isOpen && (
        <div className="modal-overlay" onClick={closeObsModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📝 Observation</h2>
              <button className="modal-close" onClick={closeObsModal}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <p className="replan-info"><strong>{obsModal.text}</strong></p>
              <div className="form-group">
                <label><Edit size={14} /> Observations</label>
                <textarea
                  className="field-textarea"
                  value={obsText}
                  onChange={(e) => setObsText(e.target.value)}
                  placeholder="Saisissez vos observations..."
                  rows={4}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeObsModal}>Annuler</button>
                <button type="button" className="btn-submit" onClick={saveObservations}>
                  <Save size={18} /> Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="page-header">
        <div className="header-content">
          <button className="btn-back" onClick={handleBackToMeetings}>
            <ArrowLeft size={18} />
            <span>Retour aux réunions</span>
          </button>
          <h1 style={{ marginTop: 8 }}>📋 {selectedMeeting.objet || `Réunion #${selectedMeeting.id}`}</h1>
          <p className="text-muted">
            <Calendar size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            {formatDate(selectedMeeting.date) || '—'} · {selectedMeeting.room || '—'} · {formatTime(selectedMeeting.startTime) || '—'} - {formatTime(selectedMeeting.endTime) || '—'}
          </p>
        </div>
        <button className="btn-primary" onClick={handleSaveAll}>
          <Save size={18} />
          <span>Enregistrer tout</span>
        </button>
      </div>

      {roleKeys.length === 0 ? (
        <div className="empty-state" style={{ padding: '60px 20px', background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', textAlign: 'center', marginTop: '20px' }}>
          <ClipboardCheck size={64} style={{ color: '#3b82f6', marginBottom: '20px' }} />
          <h3 style={{ fontSize: '20px', fontWeight: '600', color: '#1e293b', marginBottom: '10px' }}>Aucune checklist configurée</h3>
          <p style={{ color: '#64748b', marginBottom: '24px', maxWidth: '400px', marginLeft: 'auto', marginRight: 'auto' }}>
            Il n'y a actuellement aucune checklist opérationnelle enregistrée sur le serveur pour cette réunion.
          </p>
          <button className="btn-primary" onClick={handleInitializeDefault} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', margin: '0 auto' }}>
            <Plus size={18} />
            <span>Initialiser avec les tâches par défaut</span>
          </button>
        </div>
      ) : (
        <>
          {/* Global Progress */}
          <div className="global-progress-card">
            <div className="global-progress-header">
              <div>
                <h3>Progression globale</h3>
                <p className="text-muted">{globalStats.done} / {globalStats.total} tâches terminées</p>
              </div>
              <span className="global-progress-percent">{globalStats.progress}%</span>
            </div>
            <div className="global-progress-bar">
              <div className="global-progress-fill" style={{ width: `${globalStats.progress}%` }} />
            </div>
            <div className="global-progress-legend">
              <span><CheckCircle size={14} style={{ color: '#16a34a' }} /> {globalStats.done} terminé</span>
              <span><AlertTriangle size={14} style={{ color: '#dc2626' }} /> {globalStats.issue} problème</span>
              <span><HelpCircle size={14} style={{ color: '#d97706' }} /> {globalStats.total - globalStats.done - globalStats.issue} en attente</span>
            </div>
          </div>

          {/* Role Tabs */}
          <div className="role-tabs">
            {roleKeys.map(roleKey => {
              const role = ROLES[roleKey] || {
                key: roleKey,
                label: `Responsable ${roleKey}`,
                shortLabel: roleKey,
                icon: Building2,
                color: '#3b82f6',
                bg: '#eff6ff',
                responsable: 'Non spécifié',
                cellule: 'Opérations',
                mission: 'Assurer le bon déroulement opérationnel pour ce rôle.'
              }
              const stats = getRoleStats(roleKey)
              const isActive = activeRole === roleKey
              const TabIcon = role.icon || Building2
              return (
                <button
                  key={roleKey}
                  className={`role-tab ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveRole(roleKey)}
                >
                  <TabIcon size={18} />
                  <div className="role-tab-info">
                    <span className="role-tab-label">{role.shortLabel}</span>
                    <span className="role-tab-progress">{stats.done}/{stats.total}</span>
                  </div>
                  <div className="role-tab-bar">
                    <div className="role-tab-fill" style={{ width: `${stats.progress}%`, background: role.color }} />
                  </div>
                </button>
              )
            })}
          </div>

          {/* Role Detail Card */}
          <div className="role-detail-card">
            <div className="role-detail-header">
              <div className="role-detail-icon" style={{ background: currentRole.bg, color: currentRole.color }}>
                <RoleIcon size={28} />
              </div>
              <div className="role-detail-info">
                <h3>{currentRole.label}</h3>
                <p><Users size={14} /> <strong>{currentRole.responsable}</strong> · <Shield size={14} /> {currentRole.cellule}</p>
                <p className="role-mission">{currentRole.mission}</p>
              </div>
              <div className="role-detail-stats">
                <div className="role-stat-badge" style={{ background: '#dcfce7', color: '#16a34a' }}>
                  <CheckCircle size={14} /> {roleStats.done}
                </div>
                <div className="role-stat-badge" style={{ background: '#fee2e2', color: '#dc2626' }}>
                  <AlertTriangle size={14} /> {roleStats.issue}
                </div>
                <div className="role-stat-badge" style={{ background: '#fef3c7', color: '#d97706' }}>
                  <HelpCircle size={14} /> {roleStats.notVerified}
                </div>
              </div>
            </div>

            {/* Tasks by Phase */}
            {tasksLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40, color: '#1e5a8b' }}>
                <Loader2 size={32} style={{ animation: 'spin 1s linear infinite' }} />
              </div>
            ) : (
              <div className="tasks-container">
                {['AVANT', 'PENDANT', 'APRES'].map(phase => {
                  const phaseTasks = (tasks[activeRole] || []).filter(t => t.phase === phase)
                  if (phaseTasks.length === 0) return null
                  const phaseInfo = getPhaseLabel(phase)
                  const PhaseIcon = phaseInfo.icon

                  return (
                    <div key={phase} className="phase-section">
                      <div className="phase-header">
                        <PhaseIcon size={18} style={{ color: phaseInfo.color }} />
                        <h4 style={{ color: phaseInfo.color }}>{phaseInfo.label}</h4>
                        <span className="phase-count">
                          {phaseTasks.filter(t => t.status === 'DONE').length}/{phaseTasks.length}
                        </span>
                      </div>
                      <div className="tasks-list">
                        {phaseTasks.map(task => {
                          const statusConfig = TASK_STATUS[task.status]
                          const StatusIcon = statusConfig.icon
                          const hasObs = task.observations && task.observations.trim().length > 0

                          return (
                            <div key={task.id} className={`task-item ${task.status.toLowerCase()}`}>
                              <div className="task-main">
                                <button
                                  className="task-status-btn"
                                  onClick={() => {
                                    const cycle = { NOT_VERIFIED: 'DONE', DONE: 'ISSUE', ISSUE: 'NOT_VERIFIED' }
                                    handleTaskStatusChange(activeRole, task.id, cycle[task.status])
                                  }}
                                  title={`${statusConfig.label} — Cliquez pour changer`}
                                  style={{ color: statusConfig.color, background: statusConfig.bg }}
                                >
                                  <StatusIcon size={20} />
                                </button>
                                <span className="task-text">{task.text}</span>
                              </div>
                              <div className="task-actions">
                                {hasObs && (
                                  <span className="task-obs-indicator" title={task.observations}>
                                    📝
                                  </span>
                                )}
                                <button
                                  className="task-obs-btn"
                                  onClick={() => openObsModal(activeRole, task)}
                                  title={hasObs ? 'Modifier l\'observation' : 'Ajouter une observation'}
                                >
                                  <Edit size={14} />
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Observations Section */}
            <div className="observations-section">
              <h4><Edit size={16} /> Observations</h4>
              <div className="observations-list">
                {(tasks[activeRole] || [])
                  .filter(t => t.observations && t.observations.trim())
                  .map(task => (
                    <div key={task.id} className="observation-item">
                      <span className="observation-phase">{getPhaseLabel(task.phase).label}</span>
                      <p className="observation-task">{task.text}</p>
                      <p className="observation-text">{task.observations}</p>
                    </div>
                  ))}
                {(tasks[activeRole] || []).filter(t => t.observations && t.observations.trim()).length === 0 && (
                  <p className="observation-empty">Aucune observation pour ce rôle</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
    </div>
  )
}