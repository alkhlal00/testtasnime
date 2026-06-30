import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Plus, Filter, ChevronDown, X, Edit, Trash2, Eye,
  Save, FolderOpen, LayoutGrid, List, CheckCircle,
  XCircle, ArrowRight, Building2, Calendar, Link2
} from 'lucide-react'
import './Projets.css'

// ============ SECTOR CONFIGURATION ============
const SECTOR_TYPES = {
  Agriculture: { color: '#16a34a', icon: '🌾' },
  Infrastructure: { color: '#2563eb', icon: '🏗️' },
  Education: { color: '#7c3aed', icon: '🎓' },
  Santé: { color: '#dc2626', icon: '🏥' },
  Tech: { color: '#0891b2', icon: '💻' },
  Tourisme: { color: '#f59e0b', icon: '🏖️' },
  Environnement: { color: '#059669', icon: '🌿' },
  Social: { color: '#ea580c', icon: '🤝' }
}

// ============ MOCK DATA (only id, description, name, sector) ============
const projectsMockData = [
  { id: 1, name: 'Projet agricole durable', description: 'Développement de l\'agriculture durable dans la province de Settat.', sector: 'Agriculture' },
  { id: 2, name: 'Infrastructure numérique', description: 'Déploiement de la fibre optique et solutions numériques.', sector: 'Tech' },
  { id: 3, name: 'Réhabilitation RP 3010', description: 'Réhabilitation complète de la route provinciale 3010.', sector: 'Infrastructure' },
  { id: 4, name: 'Centre de formation', description: 'Construction d\'un centre de formation professionnelle.', sector: 'Education' },
  { id: 5, name: 'Station d\'épuration', description: 'Construction d\'une station d\'épuration des eaux usées.', sector: 'Environnement' },
  { id: 6, name: 'Programme développement rural', description: 'Programme global de développement rural.', sector: 'Social' }
]

// Mock meetings linked to projects (from your Réunions page)
const linkedMeetingsMock = [
  { id: 1, title: 'Réunion de suivi des projets - Pôle Infrastructures', date: '2024-05-21', status: 'SCHEDULED', type: 'Suivi des projets', projectId: 1 },
  { id: 3, title: 'Réunion d\'information - Programme de développement', date: '2024-05-23', status: 'COMPLETED', type: 'Information', projectId: 2 },
  { id: 6, title: 'Réunion de suivi - Projet RP 3010', date: '2024-05-15', status: 'COMPLETED', type: 'Suivi des projets', projectId: 3 },
  { id: 4, title: 'Réunion de validation - Étude d\'aménagement', date: '2024-05-24', status: 'POSTPONED', type: 'Validation', projectId: 5 }
]

// ============ MAIN COMPONENT ============
export default function ProjetsPage() {
  const navigate = useNavigate()

  const [projects, setProjects] = useState(projectsMockData)
  const [searchQuery, setSearchQuery] = useState('')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [sortBy, setSortBy] = useState('name-asc')
  const [viewMode, setViewMode] = useState('list')
  const [showModal, setShowModal] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [detailsProject, setDetailsProject] = useState(null)
  const [meetingsProject, setMeetingsProject] = useState(null)
  const [toast, setToast] = useState(null)
  const [errors, setErrors] = useState({})

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sector: 'Agriculture'
  })

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const resetForm = () => {
    setFormData({ name: '', description: '', sector: 'Agriculture' })
    setErrors({})
    setEditingProject(null)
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
    if (!formData.description.trim()) newErrors.description = 'Description requise'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validateForm()) {
      showToastMessage('Veuillez corriger les erreurs', 'error')
      return
    }
    const projectData = {
      ...formData,
      id: editingProject ? editingProject.id : Date.now()
    }
    if (editingProject) {
      setProjects(prev => prev.map(p => p.id === editingProject.id ? projectData : p))
      showToastMessage('✅ Projet modifié', 'success')
    } else {
      setProjects(prev => [...prev, projectData])
      showToastMessage('✅ Projet créé', 'success')
    }
    closeModal()
  }

  const handleEdit = (project) => {
    setFormData({
      name: project.name,
      description: project.description,
      sector: project.sector
    })
    setEditingProject(project)
    setShowModal(true)
  }

  const handleDelete = (id) => {
    if (window.confirm('Supprimer ce projet ?')) {
      setProjects(prev => prev.filter(p => p.id !== id))
      showToastMessage('Projet supprimé', 'info')
    }
  }

  const getProjectMeetings = (projectId) => {
    return linkedMeetingsMock.filter(m => m.projectId === projectId)
  }

  const handleViewMeetings = (project) => {
    setDetailsProject(null)
    setMeetingsProject(project)
  }

  const handleNavigateToMeeting = (meetingId) => {
    navigate(`/reunions?meeting=${meetingId}`)
  }

  const filteredProjects = projects.filter(project => {
    const matchesSearch =
      project.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.sector?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesSector = sectorFilter === 'all' || project.sector === sectorFilter
    return matchesSearch && matchesSector
  }).sort((a, b) => {
    if (sortBy === 'name-asc') return a.name.localeCompare(b.name)
    if (sortBy === 'name-desc') return b.name.localeCompare(a.name)
    return a.id - b.id
  })

  return (
    <div className="reunions-page">
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      <div className="page-header">
        <div className="header-content">
          <h1>📁 Projets</h1>
          <p className="text-muted">Gérez les projets et leurs réunions</p>
        </div>
        <button className="btn-primary" onClick={openModal}>
          <Plus size={18} />
          <span>Nouveau projet</span>
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Rechercher par nom, description ou secteur..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <div className="filter-select">
            <Building2 size={16} />
            <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
              <option value="all">Tous secteurs</option>
              {Object.keys(SECTOR_TYPES).map(s => (
                <option key={s} value={s}>{SECTOR_TYPES[s].icon} {s}</option>
              ))}
            </select>
          </div>

          <div className="filter-select">
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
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

      <div className="results-info">
        <span>{filteredProjects.length} projet{filteredProjects.length !== 1 ? 's' : ''}</span>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="projects-table-container">
          <table className="projects-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nom</th>
                <th>Description</th>
                <th>Secteur</th>
                <th>Réunions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProjects.length === 0 ? (
                <tr><td colSpan={6} className="empty-table-cell">
                  <div className="empty-state" style={{ padding: 40 }}>
                    <FolderOpen size={48} />
                    <h3>Aucun projet</h3>
                  </div>
                </td></tr>
              ) : filteredProjects.map(project => {
                const sectorConfig = SECTOR_TYPES[project.sector]
                const meetings = getProjectMeetings(project.id)
                return (
                  <tr key={project.id}>
                    <td><span className="project-id">#{project.id}</span></td>
                    <td>
                      <div className="project-cell">
                        <div className="project-icon" style={{ backgroundColor: sectorConfig?.color + '20', color: sectorConfig?.color }}>
                          {sectorConfig?.icon}
                        </div>
                        <div className="project-name">{project.name}</div>
                      </div>
                    </td>
                    <td><div className="project-desc">{project.description}</div></td>
                    <td>
                      <span className="sector-badge" style={{ backgroundColor: sectorConfig?.color + '20', color: sectorConfig?.color }}>
                        {sectorConfig?.icon} {project.sector}
                      </span>
                    </td>
                    <td>
                      <button className="meetings-count-btn" onClick={() => handleViewMeetings(project)}>
                        <Calendar size={14} /> {meetings.length}
                      </button>
                    </td>
                    <td>
                      <div className="project-actions">
                        <button className="project-action-btn" onClick={() => setDetailsProject(project)} title="Détails"><Eye size={14} /></button>
                        <button className="project-action-btn" onClick={() => handleEdit(project)} title="Modifier"><Edit size={14} /></button>
                        <button className="project-action-btn" onClick={() => handleViewMeetings(project)} title="Réunions"><Link2 size={14} /></button>
                        <button className="project-action-btn delete" onClick={() => handleDelete(project.id)} title="Supprimer"><Trash2 size={14} /></button>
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
          {filteredProjects.length === 0 ? (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <FolderOpen size={48} />
              <h3>Aucun projet</h3>
            </div>
          ) : filteredProjects.map(project => {
            const sectorConfig = SECTOR_TYPES[project.sector]
            const meetings = getProjectMeetings(project.id)
            return (
              <div className="project-card" key={project.id}>
                <div className="project-card-header">
                  <div className="project-card-icon" style={{ backgroundColor: sectorConfig?.color + '20', color: sectorConfig?.color }}>
                    <span style={{ fontSize: 28 }}>{sectorConfig?.icon}</span>
                  </div>
                  <span className="sector-badge" style={{ backgroundColor: sectorConfig?.color + '20', color: sectorConfig?.color }}>
                    {project.sector}
                  </span>
                </div>
                <h3 className="project-card-name">{project.name}</h3>
                <p className="project-card-desc">{project.description}</p>
                <div className="project-card-meta">
                  <span className="project-id">ID: #{project.id}</span>
                  <button className="meetings-count-btn" onClick={() => handleViewMeetings(project)}>
                    <Calendar size={14} /> {meetings.length} réunion{meetings.length !== 1 ? 's' : ''}
                  </button>
                </div>
                <div className="meeting-actions-bar">
                  <button className="action-btn-main" style={{ color: '#2563eb', borderColor: '#2563eb40', backgroundColor: '#2563eb10' }} onClick={() => setDetailsProject(project)}>
                    <Eye size={14} /> Détails
                  </button>
                  <button className="action-btn-main" style={{ color: '#374151', borderColor: '#37415140', backgroundColor: '#37415110' }} onClick={() => handleEdit(project)}>
                    <Edit size={14} /> Modifier
                  </button>
                  <button className="action-btn-main" style={{ color: '#7c3aed', borderColor: '#7c3aed40', backgroundColor: '#7c3aed10' }} onClick={() => handleViewMeetings(project)}>
                    <Link2 size={14} /> Réunions
                  </button>
                  <button className="action-btn-main" style={{ color: '#dc2626', borderColor: '#dc262640', backgroundColor: '#dc262610' }} onClick={() => handleDelete(project.id)}>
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
              <h2>{editingProject ? '✏️ Modifier' : '📁 Nouveau'}</h2>
              <button className="modal-close" onClick={closeModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label><FolderOpen size={14} /> Nom <span className="field-required">*</span></label>
                <input type="text" name="name" className={`field-input ${errors.name ? 'field-error' : ''}`}
                  value={formData.name} onChange={handleInputChange} placeholder="Nom du projet" />
                {errors.name && <span className="field-error-msg">{errors.name}</span>}
              </div>
              <div className="form-group">
                <label><Building2 size={14} /> Description <span className="field-required">*</span></label>
                <textarea name="description" className={`field-textarea ${errors.description ? 'field-error' : ''}`}
                  value={formData.description} onChange={handleInputChange} placeholder="Description..." rows="3" />
                {errors.description && <span className="field-error-msg">{errors.description}</span>}
              </div>
              <div className="form-group">
                <label><Building2 size={14} /> Secteur</label>
                <div className="field-select-wrap">
                  <select name="sector" className="field-select" value={formData.sector} onChange={handleInputChange}>
                    {Object.keys(SECTOR_TYPES).map(s => (
                      <option key={s} value={s}>{SECTOR_TYPES[s].icon} {s}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeModal}>Annuler</button>
                <button type="submit" className="btn-submit">
                  <Save size={18} /> {editingProject ? 'Enregistrer' : 'Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {detailsProject && (
        <div className="modal-overlay" onClick={() => setDetailsProject(null)}>
          <div className="modal-content modal-medium" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><FolderOpen size={20} /> Détails</h2>
              <button className="modal-close" onClick={() => setDetailsProject(null)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              <div className="details-content">
                <div className="details-header">
                  <h3>{detailsProject.name}</h3>
                  <span className="sector-badge" style={{ backgroundColor: SECTOR_TYPES[detailsProject.sector]?.color + '20', color: SECTOR_TYPES[detailsProject.sector]?.color }}>
                    {SECTOR_TYPES[detailsProject.sector]?.icon} {detailsProject.sector}
                  </span>
                </div>
                <div className="detail-block full">
                  <label><Building2 size={14} /> Description</label>
                  <p>{detailsProject.description}</p>
                </div>
                <div className="detail-block full">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label><Calendar size={14} /> Réunions liées ({getProjectMeetings(detailsProject.id).length})</label>
                    <button className="btn-view-meetings" onClick={() => { setDetailsProject(null); handleViewMeetings(detailsProject); }}>
                      Voir <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MEETINGS MODAL */}
      {meetingsProject && (
        <div className="modal-overlay" onClick={() => setMeetingsProject(null)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2><Calendar size={20} /> Réunions: {meetingsProject.name}</h2>
              <button className="modal-close" onClick={() => setMeetingsProject(null)}><X size={20} /></button>
            </div>
            <div className="modal-form">
              {(() => {
                const meetings = getProjectMeetings(meetingsProject.id)
                if (meetings.length === 0) return (
                  <div className="empty-state">
                    <Calendar size={48} />
                    <h3>Aucune réunion</h3>
                    <p>Aucune réunion liée à ce projet.</p>
                  </div>
                )
                return (
                  <div className="meetings-list">
                    {meetings.map(meeting => (
                      <div className="meeting-card" key={meeting.id}>
                        <div className="meeting-card-header">
                          <div className="meeting-type-badge" style={{ backgroundColor: '#1e5a8b20', color: '#1e5a8b' }}>
                            {meeting.type}
                          </div>
                          <span className="status-badge" style={{ fontSize: 12, backgroundColor: '#dbeafe', color: '#2563eb' }}>
                            {meeting.status}
                          </span>
                        </div>
                        <h3 className="meeting-title">{meeting.title}</h3>
                        <div className="meeting-details">
                          <div className="detail-item"><Calendar size={16} /> {meeting.date}</div>
                        </div>
                        <div className="meeting-actions-bar">
                          <button className="action-btn-main" style={{ color: '#1e5a8b', borderColor: '#1e5a8b40', backgroundColor: '#1e5a8b10' }}
                            onClick={() => handleNavigateToMeeting(meeting.id)}>
                            <ArrowRight size={14} /> Voir réunion
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}

      <div className="footer">© 2026 Province de Settat - Tous droits réservés.</div>
    </div>
  )
}
