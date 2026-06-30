import React, { useState, useRef, useEffect, useCallback } from 'react'
import MeetingDetailsModal from "./MeetingDetailsModal"
import { showToastMessage } from '../components/Toast.jsx'

import { useNavigate } from 'react-router-dom'
import { useAuth, apiFetch } from '../context/AuthContext.jsx'
import {
  Search, Calendar, Clock, MapPin, Users, Plus, Filter,
  ChevronDown, Search as SearchIcon,
  ListOrdered, Trash, Play, RotateCcw, CheckCircle, XCircle,
  Pause, Info, LayoutGrid, List, Loader2, AlertTriangle,
  FileText, Bookmark, UserPlus, Save, Upload, Image, X,
  CheckSquare, ChevronRight, Eye, Edit, Trash2, LogIn, Lock, ClipboardCheck, Mail
} from 'lucide-react'
import './Reunions.css'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { getAvailableActions, STATUS_TYPES, typeColors, PRESIDENT_OPTIONS, COMMUNES_LIST, ROOMS, API_MEETING_TYPES, MEETING_TYPE_LABELS, ACTION_CONFIRM_CONFIG } from '../components/DataObjects.jsx'

// ============ TIME HELPERS ============
const calculateDurationMinutes = (timeStart, timeEnd) => {
  if (!timeStart || !timeEnd) return 60;
  const [startH, startM] = timeStart.split(':').map(Number);
  const [endH, endM] = timeEnd.split(':').map(Number);
  let minutes = (endH * 60 + endM) - (startH * 60 + startM);
  if (minutes < 0) minutes += 24 * 60;
  return minutes > 0 ? minutes : 60;
};

// ============ DATA MAPPING HELPERS ============
const formatTimeFromAPI = (timeInput) => {
  if (!timeInput) return "";
  if (Array.isArray(timeInput)) {
    const [hour, minute] = timeInput;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  if (typeof timeInput === 'object' && timeInput.hour !== undefined) {
    return `${String(timeInput.hour).padStart(2, '0')}:${String(timeInput.minute).padStart(2, '0')}`;
  }
  return String(timeInput).substring(0, 5);
}

const mapApiMeetingToFrontend = (apiWrapper) => {
  const apiMeeting = apiWrapper.data || apiWrapper;
  return {
    id: apiMeeting.id,
    title: apiMeeting.objet || 'Sans titre',
    date: apiMeeting.date,
    timeStart: formatTimeFromAPI(apiMeeting.startTime),
    timeEnd: formatTimeFromAPI(apiMeeting.endTime),
    object: apiMeeting.objet || '',
    room: apiMeeting.room || '',
    participants: (apiMeeting.invitedUsers?.length || 0) + (apiMeeting.invitedParticipants?.length || 0),
    status: apiMeeting.status || 'SCHEDULED',
    type: apiMeeting.type || 'COORDINATION',
    typeLabel: MEETING_TYPE_LABELS[apiMeeting.type] || apiMeeting.type,
    organizer: apiMeeting.creatorName || 'Admin',
    creatorId: apiMeeting.creatorId,
    // priority: 'medium',
    pointParticulier: apiMeeting.pointParticulier || '',
    projectId: apiMeeting.projectId || '',
    rapporteur: apiMeeting.rapporteur || '',
    presidente: apiMeeting.presidente || '',
    communes: apiMeeting.communes || [],
    prevMeetings: apiMeeting.previousMeetingIds || [],
    documents: apiMeeting.documents || [],
    media: apiMeeting.media || [],
    ordreDuJour: apiMeeting.agendaItems?.map(a => a.title) || [],
    agendaItems: apiMeeting.agendaItems || [],
    suiviEntities: apiMeeting.suiviEntities || { users: [], participants: [] },
    invitedUsers: apiMeeting.invitedUsers || [],
    invitedParticipants: apiMeeting.invitedParticipants || [],
    plannedDurationMinutes: apiMeeting.plannedDurationMinutes || 60,
    _raw: apiMeeting
  };
};

const mapFrontendToApiPayload = (formData) => {
  const formatTimeStr = (timeStr) => {
    if (!timeStr) return null;
    return timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  }

  const payload = {
    type: formData.meetingType,
    pointParticulier: formData.pointParticulier || undefined,
    date: formData.date ? formData.date : null,
    startTime: formatTimeStr(formData.timeStart),
    endTime: formatTimeStr(formData.timeEnd),
    plannedDurationMinutes: formData.plannedDurationMinutes ? parseInt(formData.plannedDurationMinutes, 10) : null,
    room: formData.room?.trim() ? formData.room : null,
    objet: formData.objet || undefined,
    projectId: formData.projectId ? parseInt(formData.projectId, 10) : undefined,
    rapporteurUserId: formData.rapporteur ? parseInt(formData.rapporteur, 10) : undefined,
    presidente: formData.presidente || undefined,
    communes: (formData.communes || []).map(c => String(c.name || c)).filter(Boolean),
    invitedUserIds: (formData.invitedUsers || []).map(u => parseInt(u.id || u, 10)).filter(id => !isNaN(id)),
    invitedParticipantIds: (formData.invitedParticipants || []).map(p => parseInt(p.id || p, 10)).filter(id => !isNaN(id)),
    suiviUserIds: (formData.suiviUsers || []).map(u => parseInt(u.id || u, 10)).filter(id => !isNaN(id)),
    suiviParticipantIds: (formData.suiviParticipants || []).map(p => parseInt(p.id || p, 10)).filter(id => !isNaN(id)),
    previousMeetingIds: (formData.prevMeetings || []).map(m => parseInt(m.id || m, 10)).filter(id => !isNaN(id)),
    agendaItems: (formData.ordreDuJour || []).map((title, idx) => ({ title: String(title), orderIndex: idx }))
  }

  Object.keys(payload).forEach(key => {
    if (payload[key] === undefined) delete payload[key]
  })

  return payload
}

// ============ MULTISELECT COMPONENT ============
function MultiSelect({
  label, options, selected, onChange, getLabel, getId, placeholder, icon: Icon,
  searchPlaceholder = "Rechercher...", emptyMessage = "Aucun résultat", groupBy = null, disabled = false
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef(null)

  const filtered = options.filter(opt => getLabel(opt).toLowerCase().includes(search.toLowerCase()))
  const isSelected = (item) => selected.some(s => getId(s) === getId(item))

  const toggleItem = (item) => {
    if (isSelected(item)) onChange(selected.filter(s => getId(s) !== getId(item)))
    else onChange([...selected, item])
  }

  const removeItem = (id) => onChange(selected.filter(s => getId(s) !== id))

  useEffect(() => {
    const handleClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const groupedOptions = groupBy
    ? filtered.reduce((acc, opt) => {
      const group = groupBy(opt)
      if (!acc[group]) acc[group] = []
      acc[group].push(opt)
      return acc
    }, {})
    : { '': filtered }

  return (
    <div className="form-group form-full" ref={containerRef}>
      <label>{Icon && <Icon size={14} />}{label}</label>
      <div className={`multiselect-container ${disabled ? 'disabled' : ''}`}>
        <div className={`multiselect-trigger ${isOpen ? 'open' : ''}`} onClick={() => !disabled && setIsOpen(!isOpen)}>
          {selected.length > 0 ? (
            <div className="multiselect-chips">
              {selected.map(item => (
                <span key={getId(item)} className="participant-chip">
                  {getLabel(item)}
                  <button type="button" className="participant-chip-x" onClick={(e) => { e.stopPropagation(); removeItem(getId(item)) }}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          ) : <span className="multiselect-placeholder">{placeholder}</span>}
          <ChevronDown size={16} className={`multiselect-arrow ${isOpen ? 'open' : ''}`} />
        </div>
        {isOpen && (
          <div className="multiselect-dropdown">
            <div className="multiselect-search">
              <SearchIcon size={14} />
              <input type="text" placeholder={searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
            </div>
            <div className="multiselect-list">
              {filtered.length === 0 ? <div className="multiselect-empty">{emptyMessage}</div> : (
                Object.entries(groupedOptions).map(([group, groupOptions]) => (
                  <div key={group || 'all'}>
                    {group && <div className="multiselect-group-header">{group}</div>}
                    {groupOptions.map(item => (
                      <label key={getId(item)} className={`multiselect-option ${isSelected(item) ? 'selected' : ''}`}>
                        <input type="checkbox" checked={isSelected(item)} onChange={() => toggleItem(item)} />
                        <span className="multiselect-option-label">{getLabel(item)}</span>
                      </label>
                    ))}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ============ ORDRE DU JOUR COMPONENT ============
function OrdreDuJour({ items, onChange }) {
  const [newItem, setNewItem] = useState('')

  const addItem = () => { if (newItem.trim()) { onChange([...items, newItem.trim()]); setNewItem('') } }
  const removeItem = (index) => onChange(items.filter((_, i) => i !== index))
  const moveItem = (index, direction) => {
    const newItems = [...items]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex >= 0 && targetIndex < newItems.length) {
      [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]]
      onChange(newItems)
    }
  }
  const handleKeyDown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addItem() } }

  return (
    <div className="form-group form-full">
      <label><ListOrdered size={14} /> Ordre du jour</label>
      <div className="ordre-du-jour-container">
        <div className="ordre-du-jour-input-row">
          <input type="text" className="field-input" value={newItem} onChange={(e) => setNewItem(e.target.value)} onKeyDown={handleKeyDown} placeholder="Ajouter un point à l'ordre du jour..." />
          <button type="button" className="btn-add-item" onClick={addItem}><Plus size={16} /> Ajouter</button>
        </div>
        {items.length > 0 && (
          <div className="ordre-du-jour-list">
            {items.map((item, index) => (
              <div key={index} className="ordre-du-jour-item">
                <span className="ordre-du-jour-number">{index + 1}.</span>
                <span className="ordre-du-jour-text">{item}</span>
                <div className="ordre-du-jour-actions">
                  <button type="button" className="ordre-action-btn" onClick={() => moveItem(index, 'up')} disabled={index === 0} title="Monter"><ChevronDown size={14} style={{ transform: 'rotate(180deg)' }} /></button>
                  <button type="button" className="ordre-action-btn" onClick={() => moveItem(index, 'down')} disabled={index === items.length - 1} title="Descendre"><ChevronDown size={14} /></button>
                  <button type="button" className="ordre-action-btn delete" onClick={() => removeItem(index)} title="Supprimer"><Trash size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        {items.length === 0 && <div className="ordre-du-jour-empty">Aucun point dans l'ordre du jour. Ajoutez-en un ci-dessus.</div>}
      </div>
    </div>
  )
}

// ============ FILE UPLOAD COMPONENT ============
function FileUpload({ label, accept, files, onChange, icon: Icon, type = 'document', meetingId, uploadEndpoint }) {
  const fileInputRef = useRef(null)
  const [uploading, setUploading] = useState(false)

  const handleFiles = async (e) => {
    const newFiles = Array.from(e.target.files)
    if (!newFiles.length) return
    if (meetingId && uploadEndpoint) {
      setUploading(true)
      try {
        for (const file of newFiles) {
          const formData = new FormData()
          formData.append('file', file)
          await apiFetch(uploadEndpoint(meetingId), { method: 'POST', body: formData })
        }
        showToastMessage('✅ Fichiers uploadés avec succès', 'success')
      } catch (err) {
        showToastMessage(err.message, 'error')
      } finally { setUploading(false) }
    } else { onChange([...files, ...newFiles]) }
  }

  const removeFile = (fileOrId) => onChange(files.filter(f => (f.id || f.name) !== fileOrId))

  return (
    <div className="form-group form-full">
      <label>{Icon && <Icon size={14} />}{label}{uploading && <Loader2 size={14} className="spin" style={{ marginLeft: 8 }} />}</label>
      <div className={`dropzone-area ${uploading ? 'uploading' : ''}`} onClick={() => !uploading && fileInputRef.current?.click()}>
        <input type="file" ref={fileInputRef} multiple accept={accept} onChange={handleFiles} style={{ display: 'none' }} disabled={uploading} />
        <Upload size={24} />
        <p>{uploading ? 'Upload en cours...' : `Cliquez ou glissez des fichiers ${type === 'document' ? '(PDF, DOC)' : '(JPG, PNG)'}`}</p>
      </div>
      {files.length > 0 && (
        <div className="file-list">
          {files.map((file, i) => (
            <div key={file.id || `${file.name}-${i}`} className="file-item">
              {type === 'image' ? <Image size={14} /> : <FileText size={14} />}
              <span>{file.originalFilename || file.name}</span>
              <button type="button" className="file-remove" onClick={() => removeFile(file.id || file.name)}><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ============ REPLAN MODAL ============
function ReplanModal({ meeting, onClose, onReplan }) {
  const [newDate, setNewDate] = useState(meeting?.date || '')
  const [newTimeStart, setNewTimeStart] = useState(meeting?.timeStart || '')
  const [newTimeEnd, setNewTimeEnd] = useState(meeting?.timeEnd || '')
  const [newRoom, setNewRoom] = useState(meeting?.room || '')
  const [loading, setLoading] = useState(false)

  const handleReplan = async () => {
    if (!newDate || !newTimeStart || !newTimeEnd) { alert('Veuillez remplir tous les champs'); return }
    setLoading(true)
    try {
      const formatTimeStr = (timeStr) => timeStr.length === 5 ? `${timeStr}:00` : timeStr;
      await onReplan({
        date: newDate,
        startTime: formatTimeStr(newTimeStart),
        endTime: formatTimeStr(newTimeEnd),
        room: newRoom,
        status: 'PLANNED'
      })
      onClose()
    } catch (error) { alert(error.message) } finally { setLoading(false) }
  }

  if (!meeting) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2><RotateCcw size={20} /> Replanifier la réunion</h2>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="modal-form">
          <p className="replan-info">Réunion: <strong>{meeting.title}</strong></p>
          <div className="form-group">
            <label><Calendar size={14} /> Nouvelle date</label>
            <input type="date" className="field-input" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label><Clock size={14} /> Heure de début prévue</label>
              <input type="time" className="field-input" value={newTimeStart} onChange={(e) => setNewTimeStart(e.target.value)} />
            </div>
            <div className="form-group">
              <label><Clock size={14} /> Heure prevu fin</label>
              <input type="time" className="field-input" value={newTimeEnd} onChange={(e) => setNewTimeEnd(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label><MapPin size={14} /> Salle</label>
            <div className="field-select-wrap">
              <select className="field-select" value={newRoom} onChange={(e) => setNewRoom(e.target.value)}>
                <option value="">-- Choisir une salle --</option>
                {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>Annuler</button>
            <button type="button" className="btn-submit" onClick={handleReplan} disabled={loading}>
              {loading ? <Loader2 size={18} className="spin" /> : <RotateCcw size={18} />} Replanifier
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============ SKELETON LOADER ============
function MeetingCardSkeleton() {
  return (
    <div className="meeting-card skeleton">
      <div className="skeleton-header" />
      <div className="skeleton-title" />
      <div className="skeleton-text" />
      <div className="skeleton-details" />
    </div>
  )
}

// ============ MAIN COMPONENT ============
export default function Reunions() {
  const navigate = useNavigate()
  const { isAuthenticated, logout, user } = useAuth()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('date-desc')
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [editingMeeting, setEditingMeeting] = useState(null)
  const [toast, setToast] = useState(null)
  const [detailsMeeting, setDetailsMeeting] = useState(null)
  const [replanMeeting, setReplanMeeting] = useState(null)
  const [viewMode, setViewMode] = useState('list')
  const [authError, setAuthError] = useState(false)

  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    actionType: null,
    meeting: null
  });

  const [projects, setProjects] = useState([])
  const [allMeetings, setAllMeetings] = useState([])
  const [users, setUsers] = useState([])
  const [rapporteurUsers, setRapporteurUsers] = useState([])
  const [participants, setParticipants] = useState([])
  const [autoritesLocales, setAutoritesLocales] = useState([])
  const [participantsByType, setParticipantsByType] = useState({})
  const [selectedParticipantType, setSelectedParticipantType] = useState('ALL')

  const [formData, setFormData] = useState({
    meetingType: '', pointParticulier: '',
    date: '', timeStart: '', timeEnd: '', room: '', objet: '', projectId: '',
    invitedUsers: [], invitedParticipants: [], communes: [], prevMeetings: [],
    rapporteur: '', presidente: '', documents: [], media: [], ordreDuJour: [],
    suiviUsers: [], suiviParticipants: [], plannedDurationMinutes: 60
  })

  const getInvitedEmails = () => {
    const emails = [];
    (formData.invitedUsers || []).forEach(item => {
      if (!item) return;
      if (typeof item === 'object') {
        if (item.email) {
          emails.push(item.email);
        } else if (item.id) {
          const found = users.find(u => u.id === item.id);
          if (found && found.email) emails.push(found.email);
        }
      } else {
        const found = users.find(u => u.id === parseInt(item, 10));
        if (found && found.email) emails.push(found.email);
      }
    });
    (formData.invitedParticipants || []).forEach(item => {
      if (!item) return;
      if (typeof item === 'object') {
        if (item.email) {
          emails.push(item.email);
        } else if (item.id) {
          const found = participants.find(p => p.id === item.id);
          if (found && found.email) emails.push(found.email);
        }
      } else {
        const found = participants.find(p => p.id === parseInt(item, 10));
        if (found && found.email) emails.push(found.email);
      }
    });
    return [...new Set(emails.filter(Boolean))];
  };

  const mailtoEmails = getInvitedEmails();

  const generateMailtoLink = () => {
    if (mailtoEmails.length === 0) return '';
    const to = mailtoEmails.join(',');
    const subject = `Invitation à la réunion : ${formData.objet || 'Sans objet'}`;
    let body = `Bonjour,\n\n`;
    body += `Vous êtes cordialement invité(e) à la réunion suivante :\n\n`;
    body += `• Objet : ${formData.objet || '—'}\n`;
    body += `• Date : ${formData.date ? formData.date.split('-').reverse().join('/') : '—'}\n`;
    body += `• Heure : ${formData.timeStart || '—'} ${formData.timeEnd ? 'à ' + formData.timeEnd : ''}\n`;
    body += `• Lieu : ${formData.room || '—'}\n`;
    if (formData.presidente) {
      body += `• Présidée par : ${formData.presidente}\n`;
    }
    
    if (formData.ordreDuJour && formData.ordreDuJour.length > 0) {
      body += `\nOrdre du jour :\n`;
      formData.ordreDuJour.forEach((item, index) => {
        body += `${index + 1}. ${item}\n`;
      });
    }
    
    body += `\nCordialement,\nProvince de Settat`;
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const [roomConflicts, setRoomConflicts] = useState([])
  const [errors, setErrors] = useState({})
  const [submitLoading, setSubmitLoading] = useState(false)
  const [checkingConflicts, setCheckingConflicts] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData()
    } else {
      setLoading(false)
      setAuthError(true)
    }
  }, [isAuthenticated])

  const loadInitialData = async () => {
    try {
      await Promise.all([loadMeetings(), loadReferenceData()])
    } catch (err) {
      console.error('Initial load failed:', err)
    }
  }

  const loadMeetings = async () => {
    setLoading(true); setError(null)
    try {
      const data = await apiFetch('/api/meetings')
      const meetingsArray = Array.isArray(data) ? data : (data?.content || [])
      const mapped = meetingsArray.map(mapApiMeetingToFrontend)
      setMeetings(mapped); setAllMeetings(mapped)
    } catch (err) {
      console.error('loadMeetings error:', err.message)
      if (err.message === 'AUTH_ERROR_401') {
        setAuthError(true)
        logout()
        setError(null)
      } else if (err.message.includes('500') || err.status === 500) {
        setError('Erreur serveur (500). Le service backend est temporairement indisponible. Vérifiez que le serveur Spring Boot est démarré et accessible.')
        showToastMessage('Erreur serveur 500 - Contactez l\'administrateur', 'error')
      } else {
        setError(err.message)
        showToastMessage(err.message, 'error')
      }
    }
    finally { setLoading(false) }
  }

  const loadReferenceData = async () => {
    try {
      const [projectsRes, usersRes, participantsRes, autoritesRes] = await Promise.allSettled([
        apiFetch('/api/projects'), apiFetch('/api/users'), apiFetch('/api/participants'), apiFetch('/api/participants/autorite-locale')
      ])
      if (projectsRes.status === 'fulfilled') setProjects(Array.isArray(projectsRes.value) ? projectsRes.value : [])
      if (usersRes.status === 'fulfilled') {
        const fetchedUsers = Array.isArray(usersRes.value) ? usersRes.value : []
        setUsers(fetchedUsers)
        const rapporteurs = fetchedUsers.filter(u => u.role === 'RAPPORTEUR' || u.userType === 'RAPPORTEUR')
        setRapporteurUsers(rapporteurs)
      }
      if (participantsRes.status === 'fulfilled') {
        const parts = participantsRes.value || {}
        setParticipants(Object.values(parts).flat())
        setParticipantsByType(parts)
      }
      if (autoritesRes.status === 'fulfilled') setAutoritesLocales(Array.isArray(autoritesRes.value) ? autoritesRes.value : [])
    } catch (err) { console.error('Reference data load failed:', err) }
  }

  // ============ ROOM CONFLICT CHECKING ============
  const checkRoomConflicts = useCallback(async () => {
    const { room, date, timeStart, timeEnd } = formData
    if (!room || !date || !timeStart || !timeEnd) { setRoomConflicts([]); return }
    setCheckingConflicts(true)
    try {
      const excludeId = editingMeeting?.id || ''
      const conflicts = await apiFetch(`/api/meetings/room-conflicts?room=${encodeURIComponent(room)}&date=${date}&startTime=${date}T${timeStart}:00&endTime=${date}T${timeEnd}:00&excludeMeetingId=${excludeId}`)
      setRoomConflicts(Array.isArray(conflicts) ? conflicts : [])
    } catch (err) { console.error('Room conflict check failed:', err); setRoomConflicts([]) }
    finally { setCheckingConflicts(false) }
  }, [formData.room, formData.date, formData.timeStart, formData.timeEnd, editingMeeting])

  useEffect(() => { const timer = setTimeout(() => checkRoomConflicts(), 500); return () => clearTimeout(timer) }, [checkRoomConflicts])

  // ============ FORM HANDLERS ============
  const resetForm = () => {
    setFormData({
      meetingType: '', pointParticulier: '',
      date: '', timeStart: '', timeEnd: '', room: '', objet: '', projectId: '',
      invitedUsers: [], invitedParticipants: [], communes: [], prevMeetings: [],
      rapporteur: '', presidente: '', documents: [], media: [], ordreDuJour: [],
      suiviUsers: [], suiviParticipants: [], plannedDurationMinutes: 60
    })
    setRoomConflicts([]); setErrors({}); setEditingMeeting(null)
  }

  const openModal = () => { resetForm(); setShowModal(true) }
  const closeModal = () => { setShowModal(false); resetForm() }

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData(prev => {
      const updated = { ...prev, [name]: value };

      // Auto-calculate duration when time changes
      if ((name === 'timeStart' || name === 'timeEnd') && updated.timeStart && updated.timeEnd) {
        updated.plannedDurationMinutes = calculateDurationMinutes(updated.timeStart, updated.timeEnd);
      }

      return updated;
    });

    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  }

  const validateForm = () => {
    const newErrors = {}
    const today = new Date().toISOString().slice(0, 10)
    if (!formData.objet.trim()) newErrors.objet = 'Objet requis'
    if (!formData.meetingType) newErrors.meetingType = 'Type de réunion requis'
    if (formData.date && formData.date < today && !editingMeeting) {
      newErrors.date = "La date doit être >= aujourd'hui"
    }
    if (roomConflicts.length > 0) newErrors.room = 'La salle est déjà occupée sur ce créneau'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) { showToastMessage('Veuillez corriger les erreurs du formulaire', 'error'); return }
    setSubmitLoading(true)
    try {
      const payload = mapFrontendToApiPayload(formData)
      if (editingMeeting) {
        await apiFetch(`/api/meetings/${editingMeeting.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        if (formData.invitedUsers.length > 0 || formData.invitedParticipants.length > 0) {
          await syncInvites(editingMeeting.id, formData.invitedUsers, formData.invitedParticipants)
        }
        showToastMessage('✅ Réunion modifiée avec succès', 'success')
      } else {
        const created = await apiFetch('/api/meetings', { method: 'POST', body: JSON.stringify(payload) })
        if (created?.id && (formData.invitedUsers.length > 0 || formData.invitedParticipants.length > 0)) {
          await syncInvites(created.id, formData.invitedUsers, formData.invitedParticipants)
        }
        showToastMessage('✅ Réunion créée avec succès', 'success')
      }
      await loadMeetings(); closeModal()
    } catch (err) { showToastMessage(err.message, 'error') }
    finally { setSubmitLoading(false) }
  }

  const syncInvites = async (meetingId, invitedUsers, invitedParticipants) => {
    if (invitedUsers.length > 0) {
      await apiFetch(`/api/meetings/${meetingId}/invites/users`, {
        method: 'POST', body: JSON.stringify({ userIds: invitedUsers.map(u => u.id || u) })
      })
    }
    if (invitedParticipants.length > 0) {
      await apiFetch(`/api/meetings/${meetingId}/invites/participants`, {
        method: 'POST', body: JSON.stringify({ participantIds: invitedParticipants.map(p => p.id || p) })
      })
    }
  }

  const handleEdit = (meeting) => {
    let rapporteurId = ''
    if (meeting.rapporteur) {
      const found = rapporteurUsers.find(u => u.id === meeting.rapporteur || u.name === meeting.rapporteur)
      rapporteurId = found ? found.id : ''
    }

    setFormData({
      meetingType: meeting.type || '',
      pointParticulier: meeting.pointParticulier || '',
      date: meeting.date,
      timeStart: meeting.timeStart,
      timeEnd: meeting.timeEnd || '',
      room: meeting.room,
      objet: meeting.object || '',
      projectId: meeting.projectId || '',
      invitedUsers: meeting.invitedUsers || [],
      invitedParticipants: meeting.invitedParticipants || [],
      communes: (meeting.communes || []).map(c => typeof c === 'string' ? { name: c } : c),
      prevMeetings: allMeetings.filter(m => (meeting.prevMeetings || []).includes(m.id)),
      rapporteur: rapporteurId,
      presidente: meeting.presidente || '',
      documents: meeting.documents || [],
      media: meeting.media || [],
      ordreDuJour: meeting.ordreDuJour || [],
      suiviUsers: meeting.suiviEntities?.users || [],
      suiviParticipants: meeting.suiviEntities?.participants || [],
      plannedDurationMinutes: meeting.plannedDurationMinutes || 60
    })
    setEditingMeeting(meeting); setShowModal(true)
  }

  const handleChangeStatus = async (id, newStatus, extraData = {}) => {
    try {
      await apiFetch(`/api/meetings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, ...extraData })
      });
      setMeetings(prev => prev.map(m => m.id === id ? { ...m, status: newStatus } : m));
      showToastMessage(`Statut changé en: ${STATUS_TYPES[newStatus]?.label || newStatus}`, 'success');
    } catch (err) {
      showToastMessage(err.message, 'error');
    }
  };

  const handleStartMeeting = async (meeting) => {
    try {
      await handleChangeStatus(meeting.id, 'IN_PROGRESS');
      navigate(`/reunions/live/${meeting.id}`);
    } catch (err) {
      showToastMessage(err.message, 'error');
    }
  };

  const handleReplan = async (id, replanData) => {
    try {
      await apiFetch(`/api/meetings/${id}`, { method: 'PUT', body: JSON.stringify(replanData) });
      await loadMeetings();
      showToastMessage('📅 Réunion replanifiée', 'success');
    }
    catch (err) {
      showToastMessage(err.message, 'error');
      throw err;
    }
  }

  const confirmAction = async () => {
    const { actionType, meeting } = confirmDialog;
    if (!meeting || !actionType) return;

    try {
      switch (actionType) {
        case 'start':
          await handleChangeStatus(meeting.id, 'IN_PROGRESS');
          navigate(`/reunions/live/${meeting.id}`);
          break;
        case 'complete':
          await handleChangeStatus(meeting.id, 'COMPLETED');
          break;
        case 'postpone':
          await handleChangeStatus(meeting.id, 'POSTPONED');
          break;
        case 'cancel':
          await handleChangeStatus(meeting.id, 'CANCELLED');
          break;
        case 'delete':
          await apiFetch(`/api/meetings/${meeting.id}`, { method: 'DELETE' });
          setMeetings(prev => prev.filter(m => m.id !== meeting.id));
          showToastMessage('Réunion supprimée', 'info');
          break;
        case 'replan':
          setReplanMeeting(meeting);
          break;
        default:
          break;
      }
    } catch (err) {
      showToastMessage(err.message, 'error');
    } finally {
      setConfirmDialog({ isOpen: false, actionType: null, meeting: null });
    }
  };

  const closeConfirmDialog = () => {
    setConfirmDialog({ isOpen: false, actionType: null, meeting: null });
  };

  const handleAction = (meeting, actionType) => {
    switch (actionType) {
      case 'details':
        setDetailsMeeting(meeting);
        return;
      case 'edit':
        handleEdit(meeting);
        return;
      default:
        break;
    }

    const config = ACTION_CONFIRM_CONFIG[actionType];
    if (config) {
      setConfirmDialog({
        isOpen: true,
        actionType: actionType,
        meeting: meeting
      });
    }
  };

  const filteredMeetings = meetings.filter(meeting => {
    const matchesSearch =
      meeting.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      meeting.object?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      meeting.room?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      meeting.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      meeting.organizer?.toLowerCase().includes(searchQuery.toLowerCase())

    // Hide CANCELLED meetings from the 'all' view, but show them if explicitly selected
    const matchesStatus = statusFilter === 'all'
      ? meeting.status !== 'CANCELLED'
      : meeting.status === statusFilter

    return matchesSearch && matchesStatus
  }).sort((a, b) => {
    if (sortBy === 'date-desc') return new Date(b.date) - new Date(a.date)
    if (sortBy === 'date-asc') return new Date(a.date) - new Date(a.date)
    if (sortBy === 'title') return a.title?.localeCompare(b.title)
    return 0
  })

  const formatDate = (dateInput) => {
    if (!dateInput) return "Date non définie";
    if (Array.isArray(dateInput)) {
      const [year, month, day] = dateInput;
      return `${String(day).padStart(2, '0')} ${new Date(year, month - 1, day).toLocaleString('fr-FR', { month: 'long' })} ${year}`;
    }
    return new Date(dateInput).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const getPriorityColor = (priority) => { switch (priority) { case 'high': return '#dc2626'; case 'medium': return '#f59e0b'; case 'low': return '#16a34a'; default: return '#6b7280' } }
  const getPriorityLabel = (priority) => { switch (priority) { case 'high': return 'Haute'; case 'medium': return 'Moyenne'; case 'low': return 'Basse'; default: return 'Moyenne' } }

  const serviceInterne = participantsByType['SERVICE_INTERNE'] || []
  const serviceExterne = participantsByType['SERVICE_EXTERNE'] || []
  const communesParts = participantsByType['COMMUNE'] || []
  const caidats = participantsByType['CAIDAT'] || []
  const annexes = participantsByType['ANNEX'] || []
  const pachaliks = participantsByType['PACHALIK'] || []

  const allParticipantsForSuivi = [
    ...users.map(u => ({ ...u, category: 'Utilisateurs', _type: 'user' })),
    ...serviceInterne.map(p => ({ ...p, category: 'Services internes', _type: 'participant' })),
    ...serviceExterne.map(p => ({ ...p, category: 'Services externes', _type: 'participant' })),
    ...communesParts.map(p => ({ ...p, category: 'Communes', _type: 'participant' })),
    ...caidats.map(p => ({ ...p, category: 'Caidats', _type: 'participant' })),
    ...annexes.map(p => ({ ...p, category: 'Annexes', _type: 'participant' })),
    ...pachaliks.map(p => ({ ...p, category: 'Pachaliks', _type: 'participant' })),
    ...autoritesLocales.map(p => ({ ...p, category: 'Autorités locales', _type: 'participant' }))
  ]

  return (
    <div className="reunions-page">
      {toast && <div className={`toast-notification toast-${toast.type}`}>{toast.message}</div>}

      <div className="page-header">
        <div className="header-content">
          <h1>📋 Réunions</h1>
          <p className="text-muted">Gérez et consultez toutes les réunions de la province</p>
        </div>
        <button className="btn-primary" onClick={openModal}><Plus size={18} /><span>Nouvelle réunion</span></button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="text" placeholder="Rechercher par titre, objet, salle, type ou organisateur..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        <div className="filter-group">
          <div className="filter-select">
            <Filter size={16} />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">Tous les statuts</option>
              {Object.entries(STATUS_TYPES).map(([key, config]) => <option key={key} value={key}>{config.label}</option>)}
            </select>
          </div>
          <div className="filter-select">
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="date-desc">Date ↓</option>
              <option value="date-asc">Date ↑</option>
              <option value="title">Titre A-Z</option>
            </select>
          </div>
          <div className="view-toggle">
            <button className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')} title="Vue liste"><List size={18} /></button>
            <button className={`view-toggle-btn ${viewMode === 'card' ? 'active' : ''}`} onClick={() => setViewMode('card')} title="Vue cartes"><LayoutGrid size={18} /></button>
          </div>
        </div>
      </div>

      <div className="results-info">
        <span>{filteredMeetings.length} réunion{filteredMeetings.length !== 1 ? 's' : ''} trouvée{filteredMeetings.length !== 1 ? 's' : ''}</span>
        {loading && <span className="loading-indicator"><Loader2 size={14} className="spin" /> Chargement...</span>}
      </div>

      {error && !loading && (
        <div className="error-banner">
          <AlertTriangle size={20} />
          <div>
            <p>{error}</p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button onClick={loadMeetings} className="btn-retry"><RotateCcw size={14} /> Réessayer</button>
              <button onClick={() => navigate('/login')} className="btn-retry" style={{ borderColor: '#1e5a8b', color: '#1e5a8b' }}><LogIn size={14} /> Se connecter</button>
            </div>
          </div>
        </div>
      )}

      {authError && !isAuthenticated && (
        <div className="auth-required-banner">
          <Lock size={48} color="#9ca3af" />
          <h3>Session expirée</h3>
          <p>Votre session a expiré. Veuillez vous reconnecter pour accéder aux réunions.</p>
          <button className="btn-primary" onClick={() => navigate('/login')}>
            <LogIn size={18} />
            Se connecter
          </button>
        </div>
      )}

      <div className={`meetings-container ${viewMode === 'card' ? 'meetings-grid' : 'meetings-list'}`}>
        {loading ? (<><MeetingCardSkeleton /><MeetingCardSkeleton /><MeetingCardSkeleton /></>) :
          filteredMeetings.length === 0 ? (
            <div className="empty-state"><Calendar size={48} /><h3>Aucune réunion trouvée</h3><p>Modifiez vos critères de recherche ou créez une nouvelle réunion.</p></div>
          ) : (
            filteredMeetings.map(meeting => {
              const StatusIcon = STATUS_TYPES[meeting.status]?.icon || Calendar
              const availableActions = getAvailableActions(meeting.status)
              const typeColor = typeColors[meeting.type] || '#6b7280'

              const isAdminTriad = ['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role);
              const isCreator = meeting.creatorId === user?.id;
              const isRapporteur = user?.role === 'RAPPORTEUR';
              const isLogistics = user?.role === 'LOGISTICS';

              return (
                <div className={`meeting-card ${viewMode === 'card' ? 'meeting-card-compact' : ''}`} key={meeting.id}>
                  <div className="meeting-card-header">
                    <div className="meeting-type-badge" style={{ backgroundColor: typeColor + '20', color: typeColor }}>{meeting.typeLabel || meeting.type}</div>
                    {!meeting.date && (
                      <div className="meeting-badges">
                        <span className="status-badge" style={{ backgroundColor: '#fef3c7', color: '#f59e0b', border: '1px solid #f59e0b40' }}>
                          <AlertTriangle size={12} style={{ marginRight: 4 }} /> À programmer
                        </span>
                      </div>
                    )}
                    {(isAdminTriad || isCreator) && meeting.roomStatus && meeting.roomStatus !== 'UNCHECKED' && (
                      <div className="meeting-badges" style={{ marginLeft: !meeting.date ? '0.5rem' : '0' }}>
                        <span className="status-badge" style={{ 
                          backgroundColor: meeting.roomStatus === 'READY' ? '#dcfce7' : '#fee2e2', 
                          color: meeting.roomStatus === 'READY' ? '#16a34a' : '#dc2626', 
                          border: `1px solid ${meeting.roomStatus === 'READY' ? '#16a34a40' : '#dc262640'}` 
                        }}>
                          {meeting.roomStatus === 'READY' ? <CheckCircle size={12} style={{ marginRight: 4 }} /> : <AlertTriangle size={12} style={{ marginRight: 4 }} />}
                          {meeting.roomStatus === 'READY' ? 'Salle Prête' : 'Problème de salle'}
                        </span>
                      </div>
                    )}
                  </div>
                  <h3 className="meeting-title">
                    {!meeting.date && <AlertTriangle size={16} color="#f59e0b" style={{ marginRight: 6, display: 'inline-block', verticalAlign: 'text-bottom' }} />}
                    {meeting.object || 'Sans titre'}
                  </h3>
                  <p className="meeting-object">{meeting.pointParticulier || ''}</p>
                  {meeting.ordreDuJour && meeting.ordreDuJour.length > 0 && (
                    <div className="ordre-du-jour-preview"><ListOrdered size={14} /><span>{meeting.ordreDuJour.length} point{meeting.ordreDuJour.length > 1 ? 's' : ''} à l'ordre du jour</span></div>
                  )}
                  <div className="meeting-details">
                    <div className="detail-item"><Calendar size={16} /><span>{meeting.date ? formatDate(meeting.date) : 'Date à définir'}</span></div>
                    <div className="detail-item"><Clock size={16} /><span>{meeting.timeStart ? `${meeting.timeStart}${meeting.timeEnd ? ` - ${meeting.timeEnd}` : ''}` : 'Heure à définir'}</span></div>
                    <div className="detail-item"><MapPin size={16} /><span>{meeting.room || 'Lieu à définir'}</span></div>
                    <div className="detail-item"><Users size={16} /><span>{meeting.participants} participants</span></div>
                    {meeting.organizer && <div className="detail-item"><UserPlus size={16} /><span>{meeting.organizer}</span></div>}
                  </div>
                  <div className="meeting-actions-bar">
                    {['IN_PROGRESS', 'SCHEDULED', 'PLANNED', 'COMPLETED'].includes(meeting.status) && (isAdminTriad || isCreator || isRapporteur) && meeting.date && meeting.timeStart && (
                      <button
                        className={`action-btn-main ${meeting.status === 'COMPLETED' ? '' : 'live-pulse-btn'}`}
                        style={{ color: meeting.status === 'COMPLETED' ? '#10b981' : '#ef4444', borderColor: meeting.status === 'COMPLETED' ? '#10b98140' : '#ef444440', backgroundColor: meeting.status === 'COMPLETED' ? '#10b98110' : '#ef444410' }}
                        onClick={() => navigate(`/reunions/live/${meeting.id}`)}
                        title={meeting.status === 'COMPLETED' ? "Réunion terminée" : "Accéder au tableau de bord"}
                      >
                        {meeting.status === 'COMPLETED' ? <CheckCircle size={14} /> : <Play size={14} fill="currentColor" />}
                        <span>{meeting.status === 'COMPLETED' ? "Réunion terminée" : "Rejoindre le direct"}</span>
                      </button>
                    )}
                    {['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role) && (
                      <button
                        className="action-btn-main"
                        style={{ color: '#7c3aed', borderColor: '#7c3aed40', backgroundColor: '#7c3aed10' }}
                        onClick={() => navigate(`/organisation?meetingId=${meeting.id}`)}
                        title="Organisation"
                      >
                        <ClipboardCheck size={14} />
                        <span>Organisation</span>
                      </button>
                    )}
                    {availableActions.filter(action => {
                      if (action.action === 'start' && (!meeting.date || !meeting.timeStart)) {
                        return false;
                      }
                      if (user?.role === 'PHOTOGRAPHER') {
                        return action.action === 'details';
                      }
                      if (action.action === 'delete') {
                        return isAdminTriad || isCreator;
                      }
                      if (action.action === 'edit' || action.action === 'start') {
                        return isAdminTriad || isCreator || isRapporteur;
                      }
                      return action.action === 'details';
                    }).map((action, idx) => (
                      <button key={idx} className="action-btn-main" style={{ color: action.color, borderColor: action.color + '40', backgroundColor: action.color + '10' }} onClick={() => handleAction(meeting, action.action)} title={action.label}>
                        <action.icon size={14} /><span>{action.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })
          )}
      </div>

      {/* CREATE/EDIT MODAL */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingMeeting ? '✏️ Modifier la réunion' : '📋 Créer une réunion'}</h2>
              <button className="modal-close" onClick={closeModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              {/* ============ 1. INFORMATIONS DE BASE (Objet + Type) ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><Bookmark size={16} /> Informations de base</legend>
                <div className="form-group form-full">
                  <label htmlFor="objet"><FileText size={14} /> Objet (intitulé) <span className="field-required">*</span></label>
                  <input
                    type="text"
                    id="objet"
                    name="objet"
                    className={`field-input ${errors.objet ? 'field-error' : ''}`}
                    value={formData.objet}
                    onChange={handleInputChange}
                    placeholder="Objet de la réunion"
                  />
                  {errors.objet && <span className="field-error-msg">{errors.objet}</span>}
                </div>
                <div className="form-group">
                  <label htmlFor="meetingType"><Bookmark size={14} /> Type <span className="field-required">*</span></label>
                  <div className="field-select-wrap">
                    <select id="meetingType" name="meetingType" className={`field-select ${errors.meetingType ? 'field-error' : ''}`} value={formData.meetingType} onChange={handleInputChange}>
                      <option value="">-- Choisir un type --</option>
                      {API_MEETING_TYPES.map(t => <option key={t} value={t}>{MEETING_TYPE_LABELS[t] || t}</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                  {errors.meetingType && <span className="field-error-msg">{errors.meetingType}</span>}
                </div>
              </fieldset>

              {/* ============ 2. DATE & HORAIRE ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><Calendar size={16} /> Date & horaire</legend>
                <div className="form-group">
                  <label htmlFor="date"><Calendar size={14} /> Date</label>
                  <input type="date" id="date" name="date" className={`field-input ${errors.date ? 'field-error' : ''}`} value={formData.date} onChange={handleInputChange} />
                  {errors.date && <span className="field-error-msg">{errors.date}</span>}
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="timeStart"><Clock size={14} /> Heure de début prévue</label>
                    <input type="time" id="timeStart" name="timeStart" className={`field-input ${errors.timeStart ? 'field-error' : ''}`} value={formData.timeStart} onChange={handleInputChange} />
                    {errors.timeStart && <span className="field-error-msg">{errors.timeStart}</span>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="timeEnd"><Clock size={14} /> Heure de fin prévue</label>
                    <input type="time" id="timeEnd" name="timeEnd" className={`field-input ${errors.timeEnd ? 'field-error' : ''}`} value={formData.timeEnd} onChange={handleInputChange} />
                    {errors.timeEnd && <span className="field-error-msg">{errors.timeEnd}</span>}
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="plannedDurationMinutes"><Clock size={14} /> Durée planifiée (min) <span className="field-auto">(auto)</span></label>
                  <input
                    type="number"
                    id="plannedDurationMinutes"
                    name="plannedDurationMinutes"
                    className="field-input field-auto-calculated"
                    value={formData.plannedDurationMinutes}
                    onChange={handleInputChange}
                  />
                  <span className="field-hint">Mise à jour automatique selon début/fin. Modifiable manuellement.</span>
                </div>
              </fieldset>

              {/* ============ 3. SALLE & CONTEXTE ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><MapPin size={16} /> Salle & contexte</legend>
                <div className="form-group">
                  <label htmlFor="room"><MapPin size={14} /> Salle</label>
                  <div className="field-select-wrap">
                    <select id="room" name="room" className={`field-select ${errors.room ? 'field-error' : ''}`} value={formData.room} onChange={handleInputChange}>
                      <option value="">-- Choisir une salle --</option>
                      {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                  {errors.room && <span className="field-error-msg">{errors.room}</span>}
                  {checkingConflicts && <span className="field-hint"><Loader2 size={12} className="spin" /> Vérification des conflits...</span>}
                </div>
                {roomConflicts.length > 0 && (
                  <div className="availability-conflict-banner">
                    <AlertTriangle size={16} />
                    <div>⚠️ Conflit détecté: {roomConflicts.map(c => c.objective || `Réunion #${c.id}`).join(', ')}</div>
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="projectId"><Bookmark size={14} /> Projet associé</label>
                  <div className="field-select-wrap">
                    <select id="projectId" name="projectId" className="field-select" value={formData.projectId} onChange={handleInputChange}>
                      <option value="">— Aucun projet —</option>
                      {projects.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sector})</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
                <MultiSelect
                  label="Réunions précédentes (dépendances)"
                  options={allMeetings.filter(m => m.id !== editingMeeting?.id)}
                  selected={formData.prevMeetings}
                  onChange={(selected) => setFormData(prev => ({ ...prev, prevMeetings: selected }))}
                  getLabel={(m) => `${m.objective || m.title} (${m.date})`}
                  getId={(m) => m.id}
                  placeholder="📅 Réunions antérieures"
                  icon={Calendar}
                  searchPlaceholder="Filtrer réunions..."
                />
                <MultiSelect
                  label="Communes concernées"
                  options={COMMUNES_LIST.map(c => ({ name: c }))}
                  selected={formData.communes}
                  onChange={(selected) => setFormData(prev => ({ ...prev, communes: selected }))}
                  getLabel={(c) => c.name || c}
                  getId={(c) => c.name || c}
                  placeholder="🏘️ Sélectionner communes"
                  icon={MapPin}
                  searchPlaceholder="Rechercher une commune..."
                />
              </fieldset>

              {/* ============ 4. PRÉSIDENCE ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><Users size={16} /> Présidence</legend>
                <div className="form-group form-full">
                  <label htmlFor="presidente"><Users size={14} /> Président(e)</label>
                  <div className="field-select-wrap">
                    <select id="presidente" name="presidente" className="field-select" value={formData.presidente} onChange={handleInputChange}>
                      {PRESIDENT_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
              </fieldset>

              {/* ============ 5. ENTITÉS CHARGÉES DU SUIVI ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><CheckSquare size={16} /> Entités chargées du suivi</legend>
                <MultiSelect
                  label="Entités chargées du suivi"
                  options={allParticipantsForSuivi}
                  selected={[...formData.suiviUsers, ...formData.suiviParticipants]}
                  onChange={(selected) => {
                    const suiviUsers = selected.filter(s => s._type === 'user')
                    const suiviParticipants = selected.filter(s => s._type === 'participant')
                    setFormData(prev => ({ ...prev, suiviUsers, suiviParticipants }))
                  }}
                  getLabel={(e) => e.name || e.fullName || `Entité #${e.id}`}
                  getId={(e) => e.id}
                  placeholder="🔍 Sélectionner les entités de suivi..."
                  icon={CheckSquare}
                  searchPlaceholder="Rechercher une entité..."
                  groupBy={(e) => e.category || 'Autre'}
                />
                <div className="form-group form-full">
                  <label htmlFor="rapporteur"><FileText size={14} /> Rapporteur</label>
                  <div className="field-select-wrap">
                    <select id="rapporteur" name="rapporteur" className="field-select" value={formData.rapporteur} onChange={handleInputChange}>
                      <option value="">-- Sélectionner un rapporteur --</option>
                      {rapporteurUsers.map(user => (
                        <option key={user.id} value={user.id}>{user.name} ({user.email})</option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                  {rapporteurUsers.length === 0 && (
                    <span className="field-hint">Aucun utilisateur de type RAPPORTEUR trouvé.</span>
                  )}
                </div>
              </fieldset>

              {/* ============ 6. PARTICIPANTS & INVITÉS ============ */}
              <fieldset className="form-section">
                {/* <legend className="form-section-title"><Users size={16} /> Participants & invités</legend>
                <MultiSelect
                  label="Utilisateurs invités"
                  options={users}
                  selected={formData.invitedUsers}
                  onChange={(selected) => setFormData(prev => ({ ...prev, invitedUsers: selected }))}
                  getLabel={(u) => u.name || u.email || `User #${u.id}`}
                  getId={(u) => u.id}
                  placeholder="👤 Sélectionner utilisateurs"
                  icon={UserPlus}
                /> */}

                <div className="participant-filter-section" style={{ marginTop: '1rem', marginBottom: '1.5rem' }}>
                  <label className="form-label" style={{ marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600', color: '#1e293b' }}>
                    <Filter size={16} style={{ color: '#6366f1' }} /> Filtrer par catégorie
                  </label>
                  <div className="filter-buttons-container">
                    {['ALL', 'ANNEX', 'CAIDAT', 'COMMUNE', 'PACHALIK', 'SERVICE_EXTERNE', 'SERVICE_INTERNE'].map(type => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setSelectedParticipantType(type)}
                        className={`btn-filter ${selectedParticipantType === type ? 'active' : ''}`}
                      >
                        {type === 'ALL' ? 'Tous' : type.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <MultiSelect
                  label="Participants invités"
                  options={selectedParticipantType === 'ALL'
                    ? participants
                    : participants.filter(p => p.participantType === selectedParticipantType || p.category === selectedParticipantType)}
                  selected={formData.invitedParticipants}
                  onChange={(selected) => setFormData(prev => ({ ...prev, invitedParticipants: selected }))}
                  getLabel={(p) => p.fullName || p.name || `Participant #${p.id}`}
                  getId={(p) => p.id}
                  placeholder={`🏛️ Sélectionner participants (${selectedParticipantType === 'ALL' ? 'Tous' : selectedParticipantType.replace('_', ' ')})`}
                  icon={Bookmark}
                  groupBy={(p) => p.participantType || p.category || 'Autre'}
                />
              </fieldset>

              {/* ============ 7. ORDRE DU JOUR ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><ListOrdered size={16} /> Ordre du jour</legend>
                <OrdreDuJour items={formData.ordreDuJour} onChange={(items) => setFormData(prev => ({ ...prev, ordreDuJour: items }))} />
              </fieldset>

              {/* ============ 8. POINT PARTICULIER ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><AlertTriangle size={16} /> Point particulier</legend>
                <div className="form-group form-full">
                  <label htmlFor="pointParticulier"><AlertTriangle size={14} /> Point particulier</label>
                  <textarea id="pointParticulier" name="pointParticulier" className="field-textarea" value={formData.pointParticulier} onChange={handleInputChange} placeholder="Point de vigilance" rows="3" />
                  <span className="field-hint">{formData.pointParticulier.length}/1000 caractères</span>
                </div>
              </fieldset>

              {/* ============ 9. DOCUMENTS ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><FileText size={16} /> Documents</legend>
                <FileUpload
                  label="Documents joints"
                  accept=".pdf,.doc,.docx"
                  files={formData.documents}
                  onChange={(files) => setFormData(prev => ({ ...prev, documents: files }))}
                  icon={Upload}
                  type="document"
                  meetingId={editingMeeting?.id}
                  uploadEndpoint={(id) => `/api/meetings/${id}/documents/upload?documentType=OTHER`}
                />
              </fieldset>

              {/* ============ 10. PHOTOS & MÉDIAS ============ */}
              <fieldset className="form-section">
                <legend className="form-section-title"><Image size={16} /> Photos & Médias</legend>
                <FileUpload
                  label="Photos"
                  accept="image/*"
                  files={formData.media}
                  onChange={(files) => setFormData(prev => ({ ...prev, media: files }))}
                  icon={Image}
                  type="image"
                  meetingId={editingMeeting?.id}
                  uploadEndpoint={(id) => `/api/meetings/${id}/media/upload`}
                />
              </fieldset>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeModal} disabled={submitLoading}>Annuler</button>
                <a
                  href={mailtoEmails.length > 0 ? generateMailtoLink() : undefined}
                  className={`btn-secondary btn-mailto ${mailtoEmails.length === 0 ? 'disabled' : ''}`}
                  title={mailtoEmails.length === 0 ? "Sélectionnez des participants pour pouvoir les notifier" : "Notifier les participants par email"}
                  style={{ textDecoration: 'none' }}
                >
                  <Mail size={16} />
                  <span>Notifier par email ({mailtoEmails.length})</span>
                </a>
                <button type="submit" className="btn-submit" disabled={submitLoading}>
                  {submitLoading ? <Loader2 size={18} className="spin" /> : <Save size={18} />}
                  <span>{editingMeeting ? 'Enregistrer les modifications' : 'Créer la réunion'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {detailsMeeting && <MeetingDetailsModal meeting={detailsMeeting} onClose={() => setDetailsMeeting(null)} />}

      {/* REPLAN MODAL */}
      {replanMeeting && <ReplanModal meeting={replanMeeting} onClose={() => setReplanMeeting(null)} onReplan={(data) => handleReplan(replanMeeting.id, data)} />}

      {/* CONFIRM ACTION DIALOG */}
      {confirmDialog.isOpen && confirmDialog.actionType && (
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          onClose={closeConfirmDialog}
          onConfirm={confirmAction}
          title={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.title}
          message={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.message(confirmDialog.meeting)}
          confirmLabel={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.confirmLabel}
          cancelLabel={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.cancelLabel}
          confirmColor={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.confirmColor}
          icon={ACTION_CONFIRM_CONFIG[confirmDialog.actionType]?.icon}
        />
      )}

      <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
    </div>
  )
}