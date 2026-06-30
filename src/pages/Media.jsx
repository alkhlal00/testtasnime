import React, { useState, useRef, useEffect } from 'react'
import {
  Search, Plus, X, Upload, FileText, Image, Video, FileSpreadsheet,
  Presentation, Trash2, Eye, Download, Grid3X3, List, ChevronDown,
  FolderOpen, Calendar, Users, ArrowUpDown, AlertTriangle
} from 'lucide-react'
import './Media.css'
import { apiGet, apiFetch, apiDelete } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'

// Types de médias (affichage et filtres)
const mediaTypes = [
  { key: 'compteRendu', label: 'Compte rendu', icon: FileText, color: '#2563eb', accept: '.pdf,.doc,.docx' },
  { key: 'photosVideos', label: 'Photos / Vidéos', icon: Image, color: '#16a34a', accept: 'image/*,video/*' },
  { key: 'documents', label: 'Documents', icon: FileSpreadsheet, color: '#f59e0b', accept: '.pdf,.doc,.docx,.xls,.xlsx' },
  { key: 'pv', label: 'PV', icon: Presentation, color: '#7c3aed', accept: '.pdf,.ppt,.pptx' },
  { key: 'fichePresence', label: 'Fiche de présence', icon: Users, color: '#14b8a6', accept: '.pdf,.doc,.docx,.xls,.xlsx' }
]

// ========== MAPPING DYNAMIQUE EN FONCTION DES CHAMPS API ==========
const mapCategoryToType = (item) => {
  const { category, specificType, mimeType } = item

  if (category === 'MEDIA') {
    if (specificType === 'IMAGE' || specificType === 'VIDEO') {
      return 'photosVideos'
    }
    return 'photosVideos'
  }

  if (category === 'DOCUMENT') {
    if (mimeType && mimeType.includes('pdf')) {
      return 'documents'
    }
    if (mimeType && (mimeType.includes('sheet') || mimeType.includes('excel'))) {
      return 'documents'
    }
    if (mimeType && (mimeType.includes('word') || mimeType.includes('document'))) {
      return 'documents'
    }
    return 'documents'
  }

  return 'documents'
}

export default function Media() {
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [viewMode, setViewMode] = useState('list')
  const [sortBy, setSortBy] = useState('date-desc')
  const [mediaList, setMediaList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [toast, setToast] = useState(null)

  // Real data from APIs
  const [projectsList, setProjectsList] = useState([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [meetingsList, setMeetingsList] = useState([])
  const [meetingsLoading, setMeetingsLoading] = useState(false)

  // ConfirmDialog state
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    itemToDelete: null
  })

  const [selectedProject, setSelectedProject] = useState('')
  const [selectedMeeting, setSelectedMeeting] = useState('')
  const [uploads, setUploads] = useState({
    compteRendu: [],
    photosVideos: [],
    documents: [],
    pv: [],
    fichePresence: []
  })

  const fileInputRefs = {
    compteRendu: useRef(null),
    photosVideos: useRef(null),
    documents: useRef(null),
    pv: useRef(null),
    fichePresence: useRef(null)
  }

  const generateUUID = () => `file-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

  // ========== RÉCUPÉRATION DES FICHIERS ==========
  const fetchFiles = async (page = 0, size = 15) => {
    setLoading(true)
    setError(null)
    try {
      const response = await apiGet(`/api/meetings/files/all?page=${page}&size=${size}`)
      const data = await response.json()

      const items = data.content.map(item => ({
        id: item.id,
        meetingId: item.meetingId,
        name: item.originalFilename,
        type: mapCategoryToType(item),
        size: formatFileSize(item.fileSizeBytes),
        date: item.uploadedAt ? item.uploadedAt.split('T')[0] : '',
        project: item.meetingObjet || 'Projet',
        meeting: item.meetingObjet || 'Réunion',
        uploadedBy: item.uploaderName || 'Inconnu',
        raw: item,
        _key: generateUUID()
      }))
      setMediaList(items)
    } catch (err) {
      setError(err.message)
      setMediaList([])
    } finally {
      setLoading(false)
    }
  }

  // ========== RÉCUPÉRATION DES PROJETS (API RÉELLE) ==========
  const fetchProjects = async () => {
    setProjectsLoading(true)
    try {
      const response = await apiGet('/api/projects')
      const data = await response.json()
      const projects = Array.isArray(data) ? data : (data.content || [])
      setProjectsList(projects)
    } catch (err) {
      showToastMessage('Erreur lors du chargement des projets', 'error')
      console.error(err)
      setProjectsList([])
    } finally {
      setProjectsLoading(false)
    }
  }

  // ========== RÉCUPÉRATION DES RÉUNIONS (API RÉELLE) ==========
  const fetchMeetings = async () => {
    setMeetingsLoading(true)
    try {
      const response = await apiGet('/api/meetings')
      const data = await response.json()
      const meetings = Array.isArray(data) ? data : (data.content || [])
      setMeetingsList(meetings)
    } catch (err) {
      showToastMessage('Erreur lors du chargement des réunions', 'error')
      console.error(err)
      setMeetingsList([])
    } finally {
      setMeetingsLoading(false)
    }
  }

  useEffect(() => {
    fetchFiles()
    fetchProjects()
    fetchMeetings()
  }, [])

  // ========== FONCTIONS UTILITAIRES ==========
  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const getTypeConfig = (typeKey) => mediaTypes.find(t => t.key === typeKey) || mediaTypes[2]

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  // ========== HELPER: CONSTRUIRE L'URL SELON LE TYPE ==========
  const getEndpointPrefix = (type) => {
    return type === 'photosVideos' ? 'media' : 'documents'
  }

  // ========== ACTIONS : VOIR ET TÉLÉCHARGER ==========
  const handleView = async (meetingId, documentId, type) => {
    if (!meetingId || !documentId) {
      showToastMessage('Informations du fichier incomplètes', 'error')
      return
    }
    try {
      const prefix = getEndpointPrefix(type)
      const response = await apiFetch(`/api/meetings/${meetingId}/${prefix}/${documentId}/preview`)
      if (!response.ok) throw new Error('Erreur lors du chargement du fichier')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')
    } catch (error) {
      showToastMessage(`Impossible d'afficher le fichier : ${error.message}`, 'error')
    }
  }

  const handleDownload = async (meetingId, documentId, type, filename) => {
    if (!meetingId || !documentId) {
      showToastMessage('Informations du fichier incomplètes', 'error')
      return
    }
    try {
      const prefix = getEndpointPrefix(type)
      const response = await apiFetch(`/api/meetings/${meetingId}/${prefix}/${documentId}/download`)
      if (!response.ok) throw new Error('Erreur lors du téléchargement')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      showToastMessage(`Impossible de télécharger le fichier : ${error.message}`, 'error')
    }
  }

  // ========== SUPPRESSION AVEC API ET CONFIRM DIALOG ==========
  const openDeleteConfirm = (media) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Supprimer le fichier',
      message: `Êtes-vous sûr de vouloir supprimer "${media.name}" ? Cette action est irréversible.`,
      onConfirm: () => performDelete(media),
      itemToDelete: media
    })
  }

  const performDelete = async (media) => {
    const { id, meetingId, type, name } = media

    if (!meetingId || !id) {
      showToastMessage('Informations du fichier incomplètes', 'error')
      setConfirmDialog(prev => ({ ...prev, isOpen: false }))
      return
    }

    try {
      const prefix = getEndpointPrefix(type)
      await apiDelete(`/api/meetings/${meetingId}/${prefix}/${id}`)

      setMediaList(prev => prev.filter(m => m.id !== id))
      showToastMessage(`Fichier "${name}" supprimé`, 'info')
    } catch (error) {
      showToastMessage(`Impossible de supprimer le fichier : ${error.message}`, 'error')
    } finally {
      setConfirmDialog(prev => ({ ...prev, isOpen: false, itemToDelete: null }))
    }
  }

  const closeConfirmDialog = () => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false, itemToDelete: null }))
  }

  // ========== GESTION DE L'UPLOAD ==========
  const handleFileSelect = (type, e) => {
    const files = Array.from(e.target.files)
    setUploads(prev => ({
      ...prev,
      [type]: [...prev[type], ...files]
    }))
  }

  const removeFile = (type, fileName) => {
    setUploads(prev => ({
      ...prev,
      [type]: prev[type].filter(f => f.name !== fileName)
    }))
  }

  const handleUpload = () => {
    // Meeting is required, project is optional
    if (!selectedMeeting) {
      showToastMessage('Veuillez sélectionner une réunion', 'error')
      return
    }

    const meeting = meetingsList.find(m => m.id === Number(selectedMeeting))
    if (!meeting) {
      showToastMessage('Réunion invalide', 'error')
      return
    }

    let totalAdded = 0

    Object.entries(uploads).forEach(([type, files]) => {
      files.forEach(file => {
        const newMedia = {
          id: Date.now() + Math.random(),
          meetingId: meeting.id,
          name: file.name,
          type: type,
          size: formatFileSize(file.size),
          date: new Date().toISOString().split('T')[0],
          project: selectedProject || 'Sans projet',
          meeting: meeting.objet || meeting.title || 'Réunion',
          uploadedBy: 'Ahmed Benali',
          _key: generateUUID()
        }
        setMediaList(prev => [newMedia, ...prev])
        totalAdded++
      })
    })

    if (totalAdded > 0) {
      showToastMessage(`✅ ${totalAdded} fichier(s) ajouté(s)`, 'success')
      setShowModal(false)
      setSelectedProject('')
      setSelectedMeeting('')
      setUploads({
        compteRendu: [],
        photosVideos: [],
        documents: [],
        pv: [],
        fichePresence: []
      })
    } else {
      showToastMessage('Veuillez sélectionner au moins un fichier', 'error')
    }
  }

  // ========== FILTRAGE ET TRI ==========
  let filteredMedia = mediaList.filter(media => {
    const matchesSearch = media.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      media.project.toLowerCase().includes(searchQuery.toLowerCase()) ||
      media.meeting.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = typeFilter === 'all' || media.type === typeFilter
    return matchesSearch && matchesType
  })

  filteredMedia.sort((a, b) => {
    switch (sortBy) {
      case 'name-asc':
        return a.name.localeCompare(b.name)
      case 'name-desc':
        return b.name.localeCompare(a.name)
      case 'date-asc':
        return new Date(a.date) - new Date(b.date)
      case 'date-desc':
        return new Date(b.date) - new Date(a.date)
      default:
        return 0
    }
  })

  // ========== RENDU ==========
  return (
    <div className="media-page">
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      {/* ConfirmDialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={closeConfirmDialog}
        onConfirm={() => confirmDialog.onConfirm && confirmDialog.onConfirm()}
        title={confirmDialog.title}
        message={confirmDialog.message}
        icon={AlertTriangle}
        confirmColor="#dc2626"
      />

      <div className="page-header">
        <div className="header-content">
          <h1>📁 Documentation</h1>
          <p className="text-muted">Gérez les fichiers multimédias des réunions et projets</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={18} />
          <span>Ajouter des fichiers</span>
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Rechercher par nom, projet ou réunion..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <div className="filter-select">
            <FolderOpen size={16} />
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">Tous les types</option>
              {mediaTypes.map(t => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
          </div>

          <div className="filter-select">
            <ArrowUpDown size={16} />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="date-desc">Date ↓</option>
              <option value="date-asc">Date ↑</option>
              <option value="name-asc">Nom A-Z</option>
              <option value="name-desc">Nom Z-A</option>
            </select>
          </div>

          <div className="view-toggle">
            <button
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="Vue liste"
            >
              <List size={18} />
            </button>
            <button
              className={`view-btn ${viewMode === 'card' ? 'active' : ''}`}
              onClick={() => setViewMode('card')}
              title="Vue carte"
            >
              <Grid3X3 size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="results-info">
        {loading ? (
          <span>Chargement...</span>
        ) : error ? (
          <span className="text-error">Erreur : {error}</span>
        ) : (
          <span>{filteredMedia.length} fichier{filteredMedia.length !== 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Vue liste */}
      {viewMode === 'list' && (
        <div className="media-list">
          {loading ? (
            <div className="empty-state">Chargement des fichiers...</div>
          ) : error ? (
            <div className="empty-state text-error">Impossible de charger les fichiers : {error}</div>
          ) : filteredMedia.length === 0 ? (
            <div className="empty-state">
              <FolderOpen size={48} />
              <h3>Aucun fichier trouvé</h3>
              <p>Ajoutez des fichiers ou modifiez vos critères de recherche.</p>
            </div>
          ) : (
            filteredMedia.map(media => {
              const typeConfig = getTypeConfig(media.type)
              const TypeIcon = typeConfig.icon
              const { id, meetingId, type, name } = media

              return (
                <div className="media-card" key={media._key}>
                  <div className="media-icon" style={{ backgroundColor: typeConfig.color + '15', color: typeConfig.color }}>
                    <TypeIcon size={24} />
                  </div>

                  <div className="media-info">
                    <h4 className="media-name">{media.name}</h4>
                    <div className="media-meta">
                      <span className="media-type-badge" style={{ backgroundColor: typeConfig.color + '20', color: typeConfig.color }}>
                        {typeConfig.label}
                      </span>
                      <span><FolderOpen size={12} /> {media.project}</span>
                      <span><Calendar size={12} /> {formatDate(media.date)}</span>
                      <span><Users size={12} /> {media.uploadedBy}</span>
                      <span className="media-size">{media.size}</span>
                    </div>
                  </div>

                  <div className="media-actions">
                    <button className="action-btn" title="Voir" onClick={() => handleView(meetingId, id, type)}>
                      <Eye size={16} />
                    </button>
                    <button className="action-btn" title="Télécharger" onClick={() => handleDownload(meetingId, id, type, name)}>
                      <Download size={16} />
                    </button>
                    <button className="action-btn delete" title="Supprimer" onClick={() => openDeleteConfirm(media)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Vue cartes */}
      {viewMode === 'card' && (
        <div className="media-grid">
          {loading ? (
            <div className="empty-state full-width">Chargement...</div>
          ) : error ? (
            <div className="empty-state full-width text-error">Erreur : {error}</div>
          ) : filteredMedia.length === 0 ? (
            <div className="empty-state full-width">
              <FolderOpen size={48} />
              <h3>Aucun fichier trouvé</h3>
              <p>Ajoutez des fichiers ou modifiez vos critères de recherche.</p>
            </div>
          ) : (
            filteredMedia.map(media => {
              const typeConfig = getTypeConfig(media.type)
              const TypeIcon = typeConfig.icon
              const { id, meetingId, type, name } = media

              return (
                <div className="media-card-grid" key={media._key}>
                  <div className="media-card-header" style={{ backgroundColor: typeConfig.color + '10' }}>
                    <div className="media-card-icon" style={{ color: typeConfig.color }}>
                      <TypeIcon size={32} />
                    </div>
                    <span className="media-card-type" style={{ backgroundColor: typeConfig.color + '20', color: typeConfig.color }}>
                      {typeConfig.label}
                    </span>
                  </div>

                  <div className="media-card-body">
                    <h4 className="media-card-name" title={media.name}>{media.name}</h4>
                    <div className="media-card-meta">
                      <span><FolderOpen size={12} /> {media.project}</span>
                      <span><Calendar size={12} /> {formatDate(media.date)}</span>
                      <span><Users size={12} /> {media.uploadedBy}</span>
                    </div>
                    <span className="media-card-size">{media.size}</span>
                  </div>

                  <div className="media-card-actions">
                    <button className="action-btn" title="Voir" onClick={() => handleView(meetingId, id, type)}>
                      <Eye size={16} />
                    </button>
                    <button className="action-btn" title="Télécharger" onClick={() => handleDownload(meetingId, id, type, name)}>
                      <Download size={16} />
                    </button>
                    <button className="action-btn delete" title="Supprimer" onClick={() => openDeleteConfirm(media)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Modal d'upload */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📤 Ajouter des fichiers</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-form">
              <fieldset className="form-section">
                <legend className="form-section-title">
                  <FolderOpen size={16} />
                  Contexte
                </legend>

                <div className="form-row">
                  {/* Projet — optionnel */}
                  <div className="form-group">
                    <label>
                      <FolderOpen size={14} />
                      Projet <span className="field-optional">(optionnel)</span>
                    </label>
                    <div className="field-select-wrap">
                      <select
                        className="field-select"
                        value={selectedProject}
                        onChange={(e) => setSelectedProject(e.target.value)}
                        disabled={projectsLoading}
                      >
                        <option value="">
                          {projectsLoading ? "Chargement..." : "-- Choisir un projet --"}
                        </option>
                        {projectsList.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name || p.titre || p.objet || `Projet #${p.id}`}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={14} />
                    </div>
                  </div>

                  {/* Réunion — obligatoire */}
                  <div className="form-group">
                    <label>
                      <Calendar size={14} />
                      Réunion <span className="field-required">*</span>
                    </label>
                    <div className="field-select-wrap">
                      <select
                        className="field-select"
                        value={selectedMeeting}
                        onChange={(e) => setSelectedMeeting(e.target.value)}
                        disabled={meetingsLoading}
                      >
                        <option value="">
                          {meetingsLoading ? "Chargement..." : "-- Choisir une réunion --"}
                        </option>
                        {meetingsList.map(m => (
                          <option key={m.data.id} value={m.data.id}>
                            {m.data.objet || m.data.title || `Réunion #${m.data.id}`}
                            {m.data.dateReunion ? ` (${m.data.dateReunion})` : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={14} />
                    </div>
                  </div>
                </div>
              </fieldset>

              <fieldset className="form-section">
                <legend className="form-section-title">
                  <Upload size={16} />
                  Fichiers à uploader
                </legend>

                <div className="upload-grid">
                  {mediaTypes.map(typeConfig => {
                    const TypeIcon = typeConfig.icon
                    const files = uploads[typeConfig.key]

                    return (
                      <div key={typeConfig.key} className="upload-section">
                        <div className="upload-header" style={{ borderColor: typeConfig.color }}>
                          <TypeIcon size={18} style={{ color: typeConfig.color }} />
                          <h4>{typeConfig.label}</h4>
                          <span className="upload-count">{files.length}</span>
                        </div>

                        <div
                          className="upload-dropzone"
                          onClick={() => fileInputRefs[typeConfig.key].current?.click()}
                        >
                          <input
                            type="file"
                            ref={fileInputRefs[typeConfig.key]}
                            multiple
                            accept={typeConfig.accept}
                            onChange={(e) => handleFileSelect(typeConfig.key, e)}
                            style={{ display: 'none' }}
                          />
                          <Upload size={20} style={{ color: typeConfig.color }} />
                          <p>Cliquez pour sélectionner</p>
                          <span className="upload-hint">{typeConfig.accept.replace(/,/g, ', ')}</span>
                        </div>

                        {files.length > 0 && (
                          <div className="upload-file-list">
                            {files.map((file, i) => (
                              <div key={i} className="upload-file-item">
                                <FileText size={14} style={{ color: typeConfig.color }} />
                                <span className="upload-file-name">{file.name}</span>
                                <span className="upload-file-size">{formatFileSize(file.size)}</span>
                                <button
                                  className="upload-file-remove"
                                  onClick={() => removeFile(typeConfig.key, file.name)}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </fieldset>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Annuler
                </button>
                <button type="button" className="btn-submit" onClick={handleUpload}>
                  <Upload size={18} />
                  <span>Uploader les fichiers</span>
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