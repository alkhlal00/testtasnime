import React, { useState, useEffect, useMemo } from 'react';
import {
  X, Info, Calendar, Clock, MapPin, Users, FileText, ListOrdered,
  CheckSquare, Bookmark, UserPlus, Target, BarChart3, CheckCircle,
  XCircle, AlertTriangle, Clock3, FileCheck, MessageSquare, Image,
  Upload, File, ChevronRight, TrendingUp, PieChart, Activity,
  Briefcase, Crown, PenTool, FolderOpen, Paperclip, Video,
  Camera, FileSpreadsheet, Hash, ArrowUpRight, Layers, History,
  Lightbulb, UserCheck, UserX, Flag, Timer, Archive, Eye, Loader2, ClipboardCheck,
  Download
} from 'lucide-react';
import { useAuth, apiFetch, apiDownloadFile } from '../context/AuthContext'; // adapter le chemin si nécessaire
import { showToastMessage } from '../components/Toast';
import './MeetingDetailsModal.css';

// ============ CONFIGURATIONS ============
const STATUS_TYPES = {
  CANCELLED: { label: 'Annulée', class: 'status-cancelled', color: '#dc2626', icon: XCircle },
  COMPLETED: { label: 'Terminée', class: 'status-completed', color: '#16a34a', icon: CheckCircle },
  IN_PROGRESS: { label: 'En cours', class: 'status-in-progress', color: '#2563eb', icon: Clock3 },
  POSTPONED: { label: 'Reportée', class: 'status-postponed', color: '#f59e0b', icon: AlertTriangle },
  SCHEDULED: { label: 'Planifiée', class: 'status-scheduled', color: '#7c3aed', icon: Calendar },
  PLANNED: { label: 'Planifiée', class: 'status-scheduled', color: '#7c3aed', icon: Calendar }
};

const TASK_STATUS = {
  PENDING: { label: 'En attente', color: '#f59e0b', bg: '#fef3c7' },
  IN_PROGRESS: { label: 'En cours', color: '#2563eb', bg: '#dbeafe' },
  COMPLETED: { label: 'Terminée', color: '#16a34a', bg: '#dcfce7' },
  STOPPED: { label: 'Arrêtée', color: '#6b7280', bg: '#f3f4f6' },
  CANCELLED: { label: 'Annulée', color: '#dc2626', bg: '#fee2e2' }
};

const PRIORITY_CONFIG = {
  HIGH: { label: 'Haute', color: '#dc2626', bg: '#fee2e2' },
  MEDIUM: { label: 'Moyenne', color: '#f59e0b', bg: '#fef3c7' },
  LOW: { label: 'Basse', color: '#16a34a', bg: '#dcfce7' }
};

const MEDIA_CATEGORIES = {
  COMPTE_RENDU: { label: 'Compte rendu', icon: FileText, color: '#1e5a8b' },
  PHOTOS_VIDEOS: { label: 'Photos / Vidéos', icon: Camera, color: '#7c3aed' },
  DOCUMENTS: { label: 'Documents', icon: File, color: '#059669' },
  PV: { label: 'PV', icon: FileSpreadsheet, color: '#d97706' },
  FICHE_PRESENCE: { label: 'Fiche de présence', icon: UserCheck, color: '#dc2626' }
};

// ============ FONCTIONS UTILITAIRES ============
function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return '—';
  return `${formatDate(dateStr)} à ${timeStr}`;
}

function formatDuration(startTime, endTime) {
  if (!startTime || !endTime) return '—';
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);
  let diff = (endH * 60 + endM) - (startH * 60 + startM);
  if (diff < 0) diff += 24 * 60;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

function formatFileSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ============ SOUS-COMPOSANTS ============
function KpiCard({ icon: Icon, label, value, color, suffix = '' }) {
  return (
    <div className="kpi-card" style={{ borderLeftColor: color }}>
      <div className="kpi-icon" style={{ backgroundColor: color + '15', color }}>
        <Icon size={22} />
      </div>
      <div className="kpi-content">
        <div className="kpi-value" style={{ color }}>{value}{suffix}</div>
        <div className="kpi-label">{label}</div>
      </div>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, count, color = '#1e5a8b' }) {
  return (
    <div className="section-header" style={{ borderLeftColor: color }}>
      <div className="section-icon" style={{ backgroundColor: color + '15', color }}>
        <Icon size={18} />
      </div>
      <h3 className="section-title">{title}</h3>
      {count !== undefined && (
        <span className="section-count" style={{ backgroundColor: color + '15', color }}>
          {count}
        </span>
      )}
    </div>
  );
}

function StatusBadge({ status, config }) {
  return (
    <span className="status-badge-item" style={{ backgroundColor: config.bg, color: config.color }}>
      {config.label}
    </span>
  );
}

function EmptyState({ icon: Icon, message }) {
  return (
    <div className="empty-state-section">
      <Icon size={32} />
      <p>{message}</p>
    </div>
  );
}

// ============ TRANSFORMATION DES DONNÉES API → FORMAT FRONT ============
function transformMeetingData(apiData) {
  const meeting = apiData.data || apiData;
  return {
    id: meeting.id,
    title: meeting.objective || meeting.objet || 'Sans titre',
    objective: meeting.objective || '',
    date: meeting.date,
    timeStart: meeting.startTime ? meeting.startTime.substring(0, 5) : '',
    timeEnd: meeting.endTime ? meeting.endTime.substring(0, 5) : '',
    object: meeting.objet || meeting.objective || '',
    room: meeting.room || '',
    participants: (meeting.invitedUsers?.length || 0) + (meeting.invitedParticipants?.length || 0),
    status: meeting.status || 'SCHEDULED',
    type: meeting.type || 'COORDINATION',
    organizer: meeting.creatorName || 'Admin',
    priority: meeting.priority || 'medium',
    description: meeting.description || '',
    pointParticulier: meeting.pointParticulier || '',
    projectId: meeting.projectId || meeting.project?.id || '',
    projectName: meeting.project?.name || null, // peut venir directement de l'objet projet imbriqué
    rapporteur: meeting.rapporteur?.name || meeting.rapporteur || '',
    presidente: meeting.presidente || '',
    communes: meeting.communes || [],
    ordreDuJour: (meeting.agendaItems || []).map(item => item.title),
    suiviEntities: (meeting.suiviEntities?.users || []).map(u => ({
      id: u.id, name: u.name, category: 'Utilisateur',
      type: 'internal', typeLabel: 'Interne',
      typeColor: '#1e5a8b', typeBg: '#dbeafe'
    })).concat((meeting.suiviEntities?.participants || []).map(p => ({
      id: p.id, name: p.fullName || p.name, category: p.participantType || 'Participant',
      type: 'external', typeLabel: 'Externe',
      typeColor: '#d97706', typeBg: '#fef3c7'
    }))),
    attendance: meeting.attendance ? {
      total: meeting.attendance.totalInvited || meeting.attendance.total,
      present: meeting.attendance.presentCount || meeting.attendance.present,
      absent: meeting.attendance.absentCount || meeting.attendance.absent,
      presentList: meeting.attendance.presentList || [],
      absentList: (meeting.attendance.absentList || []).map(a => ({
        ...a, motifType: a.reason ? 'avec_motif' : 'sans_motif', motif: a.reason
      }))
    } : null,
    tasks: (meeting.tasks || []).map(t => ({
      id: t.id, title: t.title, assignedTo: t.assignedTo?.name || t.assignedTo,
      dueDate: t.dueDate, priority: t.priority, status: t.status, dependency: t.dependency
    })),
    prevTasks: (meeting.previousTasks || []).map(pt => ({
      id: pt.id, sourceMeeting: pt.sourceMeetingTitle, sourceDate: pt.sourceDate,
      title: pt.title, status: pt.status, assignedTo: pt.assignedTo?.name || pt.assignedTo
    })),
    recommendations: {
      current: (meeting.recommendations?.current || []).map(r => ({
        id: r.id, content: r.content, author: r.author?.name || r.author, date: r.date
      })),
      previous: (meeting.recommendations?.previous || []).map(group => ({
        meetingTitle: group.meetingTitle, meetingDate: group.meetingDate,
        recommendations: (group.recommendations || []).map(r => ({
          id: r.id, content: r.content, author: r.author?.name || r.author, date: r.date
        }))
      }))
    },
    media: Object.fromEntries(
      Object.entries(meeting.media || {}).map(([cat, files]) => [
        cat.toUpperCase(),
        files.map(f => ({ id: f.id, name: f.name, size: f.size, date: f.uploadDate || f.date, type: f.type || 'file' }))
      ])
    ),
    plannedDurationMinutes: meeting.plannedDurationMinutes || 60,
    _raw: meeting
  };
}

// ============ LOGISTICS CONFIGURATIONS ============
const ROLES_METADATA = {
  SALLE: { label: 'Responsable Salle', shortLabel: 'Salle', color: '#7c3aed', bg: '#ede9fe' },
  INFORMATIQUE: { label: 'Responsable Informatique', shortLabel: 'Informatique', color: '#2563eb', bg: '#dbeafe' },
  SONORISATION: { label: 'Responsable Sonorisation', shortLabel: 'Sonorisation', color: '#db2777', bg: '#fce7f3' },
  PRESSE: { label: 'Responsable Presse', shortLabel: 'Presse', color: '#059669', bg: '#d1fae5' }
};

const CHECKLIST_TASK_STATUS = {
  NOT_VERIFIED: { label: 'Non vérifié', color: '#d97706', bg: '#fef3c7' },
  DONE: { label: 'Terminé', color: '#16a34a', bg: '#dcfce7' },
  ISSUE: { label: 'Problème', color: '#dc2626', bg: '#fee2e2' },
};

// ============ COMPOSANT PRINCIPAL ============
function MeetingDetailsModal({ meeting: meetingProp, meetingId: meetingIdProp, onClose }) {
  const { isAuthenticated, user } = useAuth();
  const [meeting, setMeeting] = useState(meetingProp || null);
  const [loading, setLoading] = useState(!meetingProp);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  // État spécifique pour le nom du projet (si chargé séparément)
  const [projectName, setProjectName] = useState(meetingProp?.projectName || meetingProp?.project?.name || null);
  const [loadingProject, setLoadingProject] = useState(false);

  // État spécifique pour la checklist
  const [checklist, setChecklist] = useState(null);
  const [loadingChecklist, setLoadingChecklist] = useState(false);
  const [activeLogisticsRole, setActiveLogisticsRole] = useState(null);

  const effectiveMeetingId = meetingProp?.id || meetingIdProp;

  // Fonction pour charger le projet si nécessaire
  const fetchProjectName = async (projectId) => {
    if (!projectId || projectName) return;
    setLoadingProject(true);
    try {
      const projectData = await apiFetch(`/api/projects/${projectId}`);
      if (projectData && projectData.name) {
        setProjectName(projectData.name);
      } else {
        setProjectName(null);
      }
    } catch (err) {
      console.error('[MeetingDetailsModal] Impossible de charger le projet:', err);
      setProjectName(null);
    } finally {
      setLoadingProject(false);
    }
  };

  const fetchChecklist = async (mId) => {
    if (!mId) return;
    setLoadingChecklist(true);
    try {
      const response = await apiFetch(`/api/meetings/${mId}/checklist`);
      setChecklist(response || {});
      const keys = Object.keys(response || {});
      if (keys.length > 0) {
        setActiveLogisticsRole(keys[0].toUpperCase());
      }
    } catch (err) {
      console.error('[MeetingDetailsModal] Impossible de charger la checklist:', err);
      setChecklist({});
    } finally {
      setLoadingChecklist(false);
    }
  };

  const handleDownloadFiche = async () => {
    if (!meeting?.id) return;
    try {
      await apiDownloadFile(
        `/api/meetings/${meeting.id}/fiche-synthetique`,
        `Fiche_Synthetique_Reunion_${meeting.id}.docx`
      );
      showToastMessage('Fiche synthétique téléchargée avec succès', 'success');
    } catch (error) {
      console.error('Download failed:', error);
      showToastMessage(
        `Impossible de télécharger la fiche : ${error.message}`,
        'error'
      );
    }
  };

  useEffect(() => {
    // Si on a reçu un objet meeting complet, on l'utilise directement
    if (meetingProp) {
      setMeeting(meetingProp);
      setLoading(false);
      // Si le nom du projet est déjà présent, on l'utilise, sinon on tente de le charger
      if (meetingProp.projectName || meetingProp.project?.name) {
        setProjectName(meetingProp.projectName || meetingProp.project.name);
      } else if (meetingProp.projectId) {
        fetchProjectName(meetingProp.projectId);
      }
      fetchChecklist(meetingProp.id);
      return;
    }

    // Sinon, on charge depuis l'API
    if (!effectiveMeetingId || !isAuthenticated) {
      if (!effectiveMeetingId) setError("Aucun identifiant de réunion fourni.");
      else if (!isAuthenticated) setError("Authentification requise. Veuillez vous connecter.");
      setLoading(false);
      return;
    }

    const fetchMeeting = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiFetch(`/api/meetings/${effectiveMeetingId}`);
        if (!data) throw new Error("La réponse de l'API est vide.");
        const transformed = transformMeetingData(data);
        setMeeting(transformed);
        fetchChecklist(effectiveMeetingId);

        // Si le projet n'est pas inclus mais qu'on a un projectId, on va le chercher
        if (transformed.projectId && !transformed.projectName) {
          await fetchProjectName(transformed.projectId);
        } else if (transformed.projectName) {
          setProjectName(transformed.projectName);
        }
      } catch (err) {
        console.error('[MeetingDetailsModal] Erreur API:', err);
        let message = err.message;
        if (err.status === 401) message = "Session expirée. Veuillez vous reconnecter.";
        else if (err.message === 'AUTH_ERROR_401') message = "Non authentifié.";
        else if (err.name === 'TypeError') message = "Impossible de joindre le serveur.";
        setError(message || "Erreur lors du chargement.");
      } finally {
        setLoading(false);
      }
    };

    fetchMeeting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMeetingId, isAuthenticated, meetingProp]);

  // États de chargement / erreur
  if (loading) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content modal-report" onClick={(e) => e.stopPropagation()}>
          <div className="report-header">
            <div className="report-header-content">
              <div className="report-header-top">
                <button className="report-close-btn" onClick={onClose}><X size={20} /></button>
              </div>
              <div className="loading-spinner-container">
                <div className="loading-spinner" />
                <p>Chargement des détails...</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content modal-report" onClick={(e) => e.stopPropagation()}>
          <div className="report-header">
            <div className="report-header-content">
              <div className="report-header-top">
                <button className="report-close-btn" onClick={onClose}><X size={20} /></button>
              </div>
              <div className="error-container">
                <AlertTriangle size={48} />
                <h2>Erreur</h2>
                <p>{error || "Impossible d'afficher la réunion."}</p>
                <button className="btn-primary" onClick={onClose}>Fermer</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isCompleted = meeting.status === 'COMPLETED';
  const StatusIcon = STATUS_TYPES[meeting.status]?.icon || Info;
  const statusConfig = STATUS_TYPES[meeting.status];

  // Statistiques
  const stats = useMemo(() => {
    if (!isCompleted) return null;
    const tasks = meeting.tasks || [];
    const taskCounts = {
      total: tasks.length,
      completed: tasks.filter(t => t.status === 'COMPLETED').length,
      pending: tasks.filter(t => t.status === 'PENDING').length,
      stopped: tasks.filter(t => t.status === 'STOPPED').length,
      cancelled: tasks.filter(t => t.status === 'CANCELLED').length,
      inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
    };
    const totalMedia = Object.values(meeting.media || {}).reduce((acc, arr) => acc + arr.length, 0);
    const totalRecs = (meeting.recommendations?.current?.length || 0) +
      (meeting.recommendations?.previous?.reduce((acc, g) => acc + (g.recommendations?.length || 0), 0) || 0);
    return {
      ...taskCounts,
      attendanceRate: meeting.attendance ? Math.round((meeting.attendance.present / meeting.attendance.total) * 100) : 0,
      totalMedia,
      totalRecs,
      duration: formatDuration(meeting.timeStart, meeting.timeEnd),
    };
  }, [isCompleted, meeting]);

  const tabs = [
    { id: 'overview', label: 'Vue d\'ensemble', icon: Eye },
    { id: 'organisation', label: 'Organisation', icon: ClipboardCheck },
    ...(isCompleted ? [
      { id: 'attendance', label: 'Présences', icon: UserCheck },
      { id: 'tasks', label: 'Recommandations', icon: CheckSquare },
      { id: 'recommendations', label: 'Le Deroule de la Reunion', icon: Lightbulb },
      { id: 'media', label: 'Documents', icon: Paperclip }
    ] : [])
  ];

  // Affichage du projet (avec indicateur de chargement si nécessaire)
  const displayProjectName = loadingProject ? 'Chargement...' : (projectName || (meeting.projectId ? `Projet #${meeting.projectId}` : '—'));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-report" onClick={(e) => e.stopPropagation()}>
        {/* HEADER */}
        <div className="report-header">
          <div className="report-header-content">
            <div className="report-header-top">
              <div className="report-badge-group">
                <span className={`report-status-badge ${statusConfig?.class}`} style={{ backgroundColor: statusConfig?.color + '20', color: statusConfig?.color }}>
                  <StatusIcon size={16} />
                  {statusConfig?.label}
                </span>
                {meeting.priority && (
                  <span className="report-priority-badge" style={{
                    backgroundColor: meeting.priority === 'high' ? '#fee2e2' : meeting.priority === 'medium' ? '#fef3c7' : '#dcfce7',
                    color: meeting.priority === 'high' ? '#dc2626' : meeting.priority === 'medium' ? '#d97706' : '#16a34a'
                  }}>
                    <Flag size={12} />
                    {meeting.priority === 'high' ? 'Haute priorité' : meeting.priority === 'medium' ? 'Priorité moyenne' : 'Basse priorité'}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  className="fiche-download-btn"
                  onClick={handleDownloadFiche}
                  title="Télécharger la Fiche Synthétique"
                >
                  <Download size={16} />
                  <span>Fiche Synthétique</span>
                </button>
                <button className="report-close-btn" onClick={onClose}><X size={20} /></button>
              </div>
            </div>
            <h1 className="report-title">{meeting.title}</h1>
            <p className="report-subtitle">{meeting.objective || meeting.object}</p>
            <div className="report-meta-bar">
              <span className="report-meta-item"><Calendar size={14} />{formatDate(meeting.date)}</span>
              <span className="report-meta-separator">|</span>
              <span className="report-meta-item"><Clock size={14} />{meeting.timeStart}{meeting.timeEnd ? ` - ${meeting.timeEnd}` : ''}</span>
              <span className="report-meta-separator">|</span>
              <span className="report-meta-item"><MapPin size={14} />{meeting.room}</span>
              <span className="report-meta-separator">|</span>
              <span className="report-meta-item"><Users size={14} />{meeting.participants} participants</span>
            </div>
          </div>
        </div>

        {/* TABS */}
        <div className="report-tabs">
          {tabs.map(tab => (
            <button key={tab.id} className={`report-tab ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* CONTENU */}
        <div className="report-body">
          {/* ONGLET VUE D'ENSEMBLE */}
          {activeTab === 'overview' && (
            <div className="report-tab-content">
              <div className="summary-cards-grid">
                {/* <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#1e5a8b15', color: '#1e5a8b' }}><Target size={20} /></div><div className="summary-card-content"><label>Objectif</label><p>{meeting.objective || '—'}</p></div></div> */}
                <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#7c3aed15', color: '#7c3aed' }}><UserPlus size={20} /></div><div className="summary-card-content"><label>Organisateur</label><p>{meeting.organizer || '—'}</p></div></div>
                <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#05966915', color: '#059669' }}><PenTool size={20} /></div><div className="summary-card-content"><label>Rapporteur</label><p>{meeting.rapporteur || '—'}</p></div></div>
                <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#d9770615', color: '#d97706' }}><Crown size={20} /></div><div className="summary-card-content"><label>Président(e)</label><p>{meeting.presidente || '—'}</p></div></div>
                {/* <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#2563eb15', color: '#2563eb' }}><Briefcase size={20} /></div><div className="summary-card-content"><label>Projet</label><p>{displayProjectName}</p></div></div>
                <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#dc262615', color: '#dc2626' }}><Hash size={20} /></div><div className="summary-card-content"><label>ID Projet</label><p>{meeting.projectId || '—'}</p></div></div> */}
                {isCompleted && (
                  <>
                    <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#16a34a15', color: '#16a34a' }}><Clock size={20} /></div><div className="summary-card-content"><label>Début réel</label><p>{formatDateTime(meeting.date, meeting.timeStart)}</p></div></div>
                    <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#dc262615', color: '#dc2626' }}><Clock size={20} /></div><div className="summary-card-content"><label>Fin réelle</label><p>{formatDateTime(meeting.date, meeting.timeEnd)}</p></div></div>
                    <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#7c3aed15', color: '#7c3aed' }}><Timer size={20} /></div><div className="summary-card-content"><label>Durée prévue</label><p>{formatDuration(meeting.timeStart, meeting.timeEnd)}</p></div></div>
                    <div className="summary-card"><div className="summary-card-icon" style={{ backgroundColor: '#05966915', color: '#059669' }}><Activity size={20} /></div><div className="summary-card-content"><label>Durée réelle</label><p>{formatDuration(meeting.timeStart, meeting.timeEnd)}</p></div></div>
                  </>
                )}
              </div>

              {meeting.description && (
                <div className="report-section">
                  <SectionHeader icon={FileText} title="Description" color="#1e5a8b" />
                  <div className="report-description-box"><p>{meeting.description}</p></div>
                </div>
              )}

              {meeting.ordreDuJour?.length > 0 && (
                <div className="report-section">
                  <SectionHeader icon={ListOrdered} title="Ordre du jour" count={meeting.ordreDuJour.length} color="#7c3aed" />
                  <div className="ordre-jour-list">
                    {meeting.ordreDuJour.map((item, i) => (
                      <div key={i} className="ordre-jour-item"><span className="ordre-jour-number">{i + 1}</span><span className="ordre-jour-text">{item}</span></div>
                    ))}
                  </div>
                </div>
              )}

              {meeting.suiviEntities?.length > 0 && (
                <div className="report-section">
                  <SectionHeader icon={CheckSquare} title="Entités chargées du suivi" count={meeting.suiviEntities.length} color="#059669" />
                  <div className="suivi-entities-grid">
                    {meeting.suiviEntities.map((entity, i) => (
                      <div key={i} className="suivi-entity-card" style={{ borderLeftColor: entity.typeColor }}>
                        <div className="suivi-entity-type" style={{ backgroundColor: entity.typeBg, color: entity.typeColor }}>{entity.typeLabel}</div>
                        <div className="suivi-entity-name">{entity.name}</div>
                        <div className="suivi-entity-category">{entity.category}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {meeting.pointParticulier && (
                <div className="report-section">
                  <SectionHeader icon={AlertTriangle} title="Point particulier" color="#f59e0b" />
                  <div className="point-particulier-box"><AlertTriangle size={18} /><p>{meeting.pointParticulier}</p></div>
                </div>
              )}

              {/* {isCompleted && stats && (
                <div className="report-section">
                  <SectionHeader icon={BarChart3} title="Tableau de bord" color="#1e5a8b" />
                  <div className="kpi-grid">
                    <KpiCard icon={Timer} label="Durée" value={stats.duration} color="#7c3aed" />
                    <KpiCard icon={UserCheck} label="Présence" value={stats.attendanceRate} color="#16a34a" suffix="%" />
                    <KpiCard icon={CheckSquare} label="Actions totales" value={stats.total} color="#2563eb" />
                    <KpiCard icon={CheckCircle} label="Actions terminées" value={stats.completed} color="#059669" />
                    <KpiCard icon={Lightbulb} label="Recommandations" value={stats.totalRecs} color="#f59e0b" />
                    <KpiCard icon={Paperclip} label="Documents" value={stats.totalMedia} color="#dc2626" />
                  </div>
                </div>
              )} */}
            </div>
          )}

          {/* ONGLET ORGANISATION - REDESIGNED */}
          {activeTab === 'organisation' && (
            <div className="report-tab-content">
              {loadingChecklist ? (
                <div className="org-loading">
                  <div className="org-loading-spinner" />
                </div>
              ) : !checklist || Object.keys(checklist).length === 0 ? (
                <div className="organisation-container">
                  <h3 className="org-section-title">
                    <ClipboardCheck size={22} />
                    Organisation & Logistique
                  </h3>
                  <div className="org-empty-state">
                    <ClipboardCheck size={56} />
                    <p>Aucune checklist n'a été configurée pour cette réunion.</p>
                    {['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role) && (
                      <button 
                        className="org-empty-state-btn"
                        onClick={() => {
                          onClose();
                          window.location.href = `/organisation?meetingId=${effectiveMeetingId}`;
                        }}
                      >
                        <ArrowUpRight size={16} />
                        Créer une checklist
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="organisation-container">
                  <div className="organisation-header">
                    <h3 className="org-section-title">
                      <ClipboardCheck size={22} />
                      Organisation & Logistique
                    </h3>
                    {['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role) && (
                      <button 
                        className="org-empty-state-btn"
                        onClick={() => {
                          onClose();
                          window.location.href = `/organisation?meetingId=${effectiveMeetingId}`;
                        }}
                      >
                        <ArrowUpRight size={14} />
                        Gérer l'organisation
                      </button>
                    )}
                  </div>

                  {/* Global Progress Section */}
                  {(() => {
                    let total = 0, done = 0, issue = 0;
                    Object.keys(checklist).forEach(role => {
                      const roleTasks = checklist[role] || [];
                      total += roleTasks.length;
                      done += roleTasks.filter(t => t.status === 'DONE').length;
                      issue += roleTasks.filter(t => t.status === 'ISSUE').length;
                    });
                    const progress = total > 0 ? Math.round((done / total) * 100) : 0;
                    const pending = total - done - issue;
                    
                    return (
                      <div className="org-progress-container">
                        <div className="org-progress-header">
                          <div className="org-progress-info">
                            <div className="org-progress-title">Progression globale des tâches logistiques</div>
                            <div className="org-progress-subtitle">{done} / {total} tâches terminées</div>
                          </div>
                          <div className="org-progress-percentage">{progress}%</div>
                        </div>
                        <div className="org-progress-bar-container">
                          <div className="org-progress-bar-fill" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="org-progress-stats">
                          <div className="org-progress-stat done">
                            <span className="org-progress-stat-dot" style={{ backgroundColor: '#16a34a' }}></span>
                            {done} terminées
                          </div>
                          <div className="org-progress-stat issue">
                            <span className="org-progress-stat-dot" style={{ backgroundColor: '#dc2626' }}></span>
                            {issue} problèmes
                          </div>
                          <div className="org-progress-stat pending">
                            <span className="org-progress-stat-dot" style={{ backgroundColor: '#f59e0b' }}></span>
                            {pending} en attente
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Role Selector Tabs */}
                  <div className="org-roles-selector">
                    {Object.keys(checklist).map(roleKey => {
                      const roleMeta = ROLES_METADATA[roleKey] || { label: roleKey, shortLabel: roleKey, color: '#3b82f6', bg: '#eff6ff' };
                      const roleTasks = checklist[roleKey] || [];
                      const doneTasks = roleTasks.filter(t => t.status === 'DONE').length;
                      const isActive = (activeLogisticsRole || Object.keys(checklist)[0]) === roleKey;
                      
                      return (
                        <button
                          key={roleKey}
                          onClick={() => setActiveLogisticsRole(roleKey)}
                          className={`org-role-tab ${isActive ? 'active' : ''}`}
                          style={isActive ? { backgroundColor: roleMeta.bg, borderColor: roleMeta.color, color: roleMeta.color } : {}}
                        >
                          <span>{roleMeta.shortLabel}</span>
                          <span className="org-role-tab-count">{doneTasks}/{roleTasks.length}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Role Tasks Section */}
                  {(() => {
                    const selectedRoleKey = activeLogisticsRole || Object.keys(checklist)[0];
                    if (!selectedRoleKey) return null;
                    
                    const roleMeta = ROLES_METADATA[selectedRoleKey] || { label: selectedRoleKey, shortLabel: selectedRoleKey, color: '#3b82f6', bg: '#eff6ff' };
                    const roleTasks = checklist[selectedRoleKey] || [];
                    const doneCount = roleTasks.filter(t => t.status === 'DONE').length;
                    
                    return (
                      <div className="org-role-section">
                        <div className="org-role-header">
                          <div 
                            className="org-role-icon"
                            style={{ backgroundColor: roleMeta.color }}
                          >
                            {roleMeta.shortLabel.substring(0, 2).toUpperCase()}
                          </div>
                          <div className="org-role-info">
                            <h4>{roleMeta.label}</h4>
                            <p>{doneCount} / {roleTasks.length} tâches complétées</p>
                          </div>
                        </div>

                        {roleTasks.length === 0 ? (
                          <div style={{ 
                            textAlign: 'center', 
                            padding: '24px',
                            color: '#64748b',
                            fontSize: '13px',
                            background: '#f8fafc',
                            borderRadius: '8px'
                          }}>
                            Aucune tâche configurée pour ce rôle
                          </div>
                        ) : (
                          <div className="org-tasks-grid">
                            {roleTasks.map(task => {
                              const statusCfg = CHECKLIST_TASK_STATUS[task.status] || CHECKLIST_TASK_STATUS.NOT_VERIFIED;
                              const statusClass = task.status === 'DONE' ? 'done' : task.status === 'ISSUE' ? 'issue' : 'pending';
                              
                              return (
                                <div key={task.id} className={`org-task-card ${statusClass}`}>
                                  <div className="org-task-header">
                                    <div className="org-task-title">{task.text}</div>
                                    <span className={`org-task-status-badge ${statusClass}`}>
                                      {statusCfg.label}
                                    </span>
                                  </div>
                                  
                                  <div className="org-task-footer">
                                    <span className={`org-task-phase ${task.phase === 'AVANT' ? 'avant' : task.phase === 'PENDANT' ? 'pendant' : 'apres'}`}>
                                      {task.phase === 'AVANT' ? 'Avant' : task.phase === 'PENDANT' ? 'Pendant' : 'Après'}
                                    </span>
                                    {task.assignee && (
                                      <span className="org-task-meta">
                                        <Users size={10} />
                                        {task.assignee}
                                      </span>
                                    )}
                                  </div>

                                  {task.observations && (
                                    <div className="org-task-observations">
                                      📝 {task.observations}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* ONGLET PRÉSENCES */}
          {activeTab === 'attendance' && isCompleted && meeting.attendance && (
            <div className="report-tab-content">
              <div className="report-section">
                <SectionHeader icon={UserCheck} title="Rapport de présence" color="#16a34a" />
                <div className="attendance-stats-row">
                  <div className="attendance-stat-card total"><Users size={20} /><div className="attendance-stat-value">{meeting.attendance.total}</div><div className="attendance-stat-label">Total participants</div></div>
                  <div className="attendance-stat-card present"><UserCheck size={20} /><div className="attendance-stat-value">{meeting.attendance.present}</div><div className="attendance-stat-label">Présents</div></div>
                  <div className="attendance-stat-card absent"><UserX size={20} /><div className="attendance-stat-value">{meeting.attendance.absent}</div><div className="attendance-stat-label">Absents</div></div>
                  <div className="attendance-stat-card rate"><TrendingUp size={20} /><div className="attendance-stat-value">{Math.round((meeting.attendance.present / meeting.attendance.total) * 100)}%</div><div className="attendance-stat-label">Taux de présence</div></div>
                </div>
                <div className="attendance-subsection">
                  <h4 className="attendance-subtitle"><UserCheck size={16} /> Participants présents ({meeting.attendance.present})</h4>
                  <div className="attendance-list present-list">
                    {meeting.attendance.presentList.map(p => (
                      <div key={p.id} className="attendance-item present">
                        <div className="attendance-avatar">{p.name.split(' ').map(n => n[0]).join('').toUpperCase()}</div>
                        <div className="attendance-info"><div className="attendance-name">{p.name}</div><div className="attendance-role">{p.role}</div></div>
                        <span className="attendance-type-badge" style={{ backgroundColor: p.type === 'internal' ? '#dbeafe' : '#fef3c7', color: p.type === 'internal' ? '#1e5a8b' : '#d97706' }}>{p.type === 'internal' ? 'Interne' : 'Externe'}</span>
                        <span className="attendance-status-indicator present"><CheckCircle size={14} /> Présent</span>
                      </div>
                    ))}
                  </div>
                </div>
                {meeting.attendance.absentList.length > 0 && (
                  <div className="attendance-subsection">
                    <h4 className="attendance-subtitle"><UserX size={16} /> Participants absents ({meeting.attendance.absent})</h4>
                    <div className="attendance-list absent-list">
                      {meeting.attendance.absentList.map(p => (
                        <div key={p.id} className="attendance-item absent">
                          <div className="attendance-avatar absent-avatar">{p.name.split(' ').map(n => n[0]).join('').toUpperCase()}</div>
                          <div className="attendance-info"><div className="attendance-name">{p.name}</div><div className="attendance-role">{p.role}</div></div>
                          <span className="attendance-type-badge" style={{ backgroundColor: p.type === 'internal' ? '#dbeafe' : '#fef3c7', color: p.type === 'internal' ? '#1e5a8b' : '#d97706' }}>{p.type === 'internal' ? 'Interne' : 'Externe'}</span>
                          <div className="absent-motif"><span className={`motif-badge ${p.motifType}`}>{p.motifType === 'avec_motif' ? 'Avec motif' : 'Sans motif'}</span>{p.motif && <span className="motif-text">{p.motif}</span>}</div>
                          <span className="attendance-status-indicator absent"><XCircle size={14} /> Absent</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ONGLET ACTIONS */}
          {activeTab === 'tasks' && isCompleted && (meeting.tasks?.length > 0 || meeting.prevTasks?.length > 0) && (
            <div className="report-tab-content">
              <div className="report-section">
                <SectionHeader icon={CheckSquare} title="Actions de la réunion" count={meeting.tasks?.length || 0} color="#2563eb" />
                <div className="task-counters-row">
                  <div className="task-counter total"><div className="task-counter-value">{meeting.tasks?.length || 0}</div><div className="task-counter-label">Total</div></div>
                  <div className="task-counter completed"><div className="task-counter-value">{meeting.tasks?.filter(t => t.status === 'COMPLETED').length || 0}</div><div className="task-counter-label">Terminées</div></div>
                  <div className="task-counter pending"><div className="task-counter-value">{meeting.tasks?.filter(t => t.status === 'PENDING').length || 0}</div><div className="task-counter-label">En attente</div></div>
                  <div className="task-counter in-progress"><div className="task-counter-value">{meeting.tasks?.filter(t => t.status === 'IN_PROGRESS').length || 0}</div><div className="task-counter-label">En cours</div></div>
                  <div className="task-counter stopped"><div className="task-counter-value">{meeting.tasks?.filter(t => t.status === 'STOPPED').length || 0}</div><div className="task-counter-label">Arrêtées</div></div>
                  <div className="task-counter cancelled"><div className="task-counter-value">{meeting.tasks?.filter(t => t.status === 'CANCELLED').length || 0}</div><div className="task-counter-label">Annulées</div></div>
                </div>
                <div className="tasks-list">
                  {meeting.tasks?.map(task => {
                    const statusCfg = TASK_STATUS[task.status] || TASK_STATUS.PENDING;
                    const priorityCfg = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.MEDIUM;
                    return (
                      <div key={task.id} className="task-card">
                        <div className="task-card-header"><div className="task-card-title-row"><h4 className="task-card-title">{task.title}</h4><div className="task-card-badges"><StatusBadge status={task.status} config={statusCfg} /><span className="priority-badge-item" style={{ backgroundColor: priorityCfg.bg, color: priorityCfg.color }}><Flag size={10} />{priorityCfg.label}</span></div></div></div>
                        <div className="task-card-body"><div className="task-card-info"><span className="task-info-item"><UserPlus size={14} /><strong>Assigné à:</strong> {task.assignedTo}</span><span className="task-info-item"><Calendar size={14} /><strong>Échéance:</strong> {formatDate(task.dueDate)}</span>{task.dependency && <span className="task-info-item dependency"><Layers size={14} /><strong>Dépendance:</strong> {task.dependency}</span>}</div></div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {meeting.prevTasks?.length > 0 && (
                <div className="report-section">
                  <SectionHeader icon={History} title="Actions des réunions précédentes" count={meeting.prevTasks.length} color="#7c3aed" />
                  <div className="prev-tasks-list">
                    {meeting.prevTasks.map(task => {
                      const statusCfg = TASK_STATUS[task.status] || TASK_STATUS.PENDING;
                      return (
                        <div key={task.id} className="prev-task-card">
                          <div className="prev-task-source"><Archive size={14} /><span>{task.sourceMeeting}</span><span className="prev-task-date">({formatDate(task.sourceDate)})</span></div>
                          <div className="prev-task-content"><h4 className="prev-task-title">{task.title}</h4><div className="prev-task-meta"><span className="task-info-item"><UserPlus size={14} /><strong>Assigné à:</strong> {task.assignedTo}</span><StatusBadge status={task.status} config={statusCfg} /></div></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ONGLET RECOMMANDATIONS */}
          {activeTab === 'recommendations' && isCompleted && meeting.recommendations && (
            <div className="report-tab-content">
              <div className="report-section">
                <SectionHeader icon={Lightbulb} title="Recommandations actuelles" count={meeting.recommendations.current?.length || 0} color="#f59e0b" />
                {meeting.recommendations.current?.length > 0 ? (
                  <div className="recommendations-timeline">
                    {meeting.recommendations.current.map(rec => (
                      <div key={rec.id} className="timeline-item"><div className="timeline-marker" style={{ backgroundColor: '#f59e0b' }}><Lightbulb size={14} /></div><div className="timeline-card"><p className="timeline-content">{rec.content}</p><div className="timeline-footer"><span className="timeline-author"><PenTool size={12} />{rec.author}</span><span className="timeline-date"><Calendar size={12} />{formatDate(rec.date)}</span></div></div></div>
                    ))}
                  </div>
                ) : <EmptyState icon={Lightbulb} message="Aucune recommandation pour cette réunion" />}
              </div>
              {meeting.recommendations.previous?.length > 0 && (
                <div className="report-section">
                  <SectionHeader icon={History} title="Recommandations des réunions précédentes" color="#7c3aed" />
                  <div className="prev-recommendations-list">
                    {meeting.recommendations.previous.map((group, idx) => (
                      <div key={idx} className="prev-rec-group">
                        <div className="prev-rec-group-header"><History size={16} /><div><h4 className="prev-rec-meeting-title">{group.meetingTitle}</h4><span className="prev-rec-meeting-date">{formatDate(group.meetingDate)}</span></div></div>
                        <div className="prev-rec-items">
                          {group.recommendations.map(rec => (
                            <div key={rec.id} className="prev-rec-item"><div className="prev-rec-marker" /><div className="prev-rec-card"><p className="prev-rec-content">{rec.content}</p><div className="prev-rec-footer"><span className="prev-rec-author"><PenTool size={12} />{rec.author}</span><span className="prev-rec-date"><Calendar size={12} />{formatDate(rec.date)}</span></div></div></div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ONGLET MÉDIAS */}
          {activeTab === 'media' && isCompleted && meeting.media && (
            <div className="report-tab-content">
              <div className="report-section">
                <SectionHeader icon={Paperclip} title="Médias & Documents" color="#dc2626" />
                {Object.entries(meeting.media).map(([category, files]) => {
                  const catConfig = MEDIA_CATEGORIES[category];
                  if (!catConfig || files.length === 0) return null;
                  const CatIcon = catConfig.icon;
                  return (
                    <div key={category} className="media-category">
                      <div className="media-category-header"><div className="media-category-icon" style={{ backgroundColor: catConfig.color + '15', color: catConfig.color }}><CatIcon size={18} /></div><div className="media-category-info"><h4 className="media-category-title">{catConfig.label}</h4><span className="media-category-count">{files.length} fichier{files.length > 1 ? 's' : ''}</span></div></div>
                      <div className="media-files-grid">
                        {files.map(file => (
                          <div key={file.id} className="media-file-card">
                            <div className="media-file-icon">{file.type === 'image' ? <Image size={24} /> : file.type === 'video' ? <Video size={24} /> : file.type === 'pdf' ? <FileText size={24} /> : <File size={24} />}</div>
                            <div className="media-file-info"><div className="media-file-name" title={file.name}>{file.name}</div><div className="media-file-meta"><span>{formatFileSize(file.size)}</span><span className="media-file-date">{formatDate(file.date)}</span></div></div>
                            <button className="media-file-action"><ArrowUpRight size={16} /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {Object.values(meeting.media).every(arr => arr.length === 0) && <EmptyState icon={Paperclip} message="Aucun document n'a été uploadé pour cette réunion" />}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MeetingDetailsModal;
