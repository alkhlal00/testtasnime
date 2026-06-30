// LiveMeetingDashboard.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth, apiFetch } from '../context/AuthContext.jsx';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleStop,
  Clock3,
  ListTodo,
  MapPin,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
  ArrowLeft,
  Timer,
  Bookmark,
  BarChart3,
  Link2,
  Unlink,
  AlertCircle,
  Ban,
  Loader,
  Upload,
  FileText,
  Image,
  Video,
  FileSpreadsheet,
  Presentation,
  Check,
  XCircle,
  Edit3,
  Save,
  FileCheck,
  Camera,
  ClipboardList,
  MessageSquare
} from 'lucide-react';
import './LiveMeetingDashboard.css';
import {
  MEETING_TYPE_LABELS
} from '../components/DataObjects.jsx';
import LiveTimer from '../components/LiveTimer.jsx';
import SatisfactionSurveyModal from '../components/SatisfactionSurveyModal.jsx';
// ============ HELPERS (reprise depuis Reunions) ============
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
};

const mapApiMeetingToFrontend = (apiWrapper) => {
  const apiMeeting = apiWrapper.data || apiWrapper;
  return {
    id: apiMeeting.id,
    title: apiMeeting.objective || apiMeeting.objet || 'Sans titre',
    objective: apiMeeting.objective || '',
    date: apiMeeting.date,
    timeStart: formatTimeFromAPI(apiMeeting.startTime),
    timeEnd: formatTimeFromAPI(apiMeeting.endTime),
    object: apiMeeting.objet || apiMeeting.objective || '',
    room: apiMeeting.room || '',
    participants: (apiMeeting.invitedUsers?.length || 0) + (apiMeeting.invitedParticipants?.length || 0),
    status: apiMeeting.status || 'SCHEDULED',
    type: apiMeeting.type || 'COORDINATION',
    typeLabel: MEETING_TYPE_LABELS[apiMeeting.type] || apiMeeting.type,
    organizer: apiMeeting.creatorName || 'Admin',
    creatorId: apiMeeting.creatorId,
    priority: 'medium',
    description: apiMeeting.description || '',
    pointParticulier: apiMeeting.pointParticulier || '',
    projectId: apiMeeting.projectId || '',
    rapporteur: apiMeeting.rapporteur || '',
    presidente: apiMeeting.presidente || '',
    presidents: apiMeeting.presidents || [],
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
    // champs additionnels pour le live
    tasks: apiMeeting.tasks || [],        // tableau d'objets tâche
    recommendations: apiMeeting.recommendations || [], // tableau d'objets recommandation
    finalDurationMinutes: apiMeeting.finalDurationMinutes,
    elapsedSeconds: apiMeeting.elapsedSeconds || 0,
    isPaused: apiMeeting.isPaused || false,
    extraTimeAllowedSeconds: apiMeeting.extraTimeAllowedSeconds || 0,
    _raw: apiMeeting
  };
};

const mapFrontendToApiPayload = (meeting) => {
  const payload = {
    objective: meeting.objective,
    type: meeting.type,
    description: meeting.description || undefined,
    pointParticulier: meeting.pointParticulier || undefined,
    date: meeting.date,
    startTime: meeting.timeStart ? `${meeting.timeStart}:00` : undefined,
    endTime: meeting.timeEnd ? `${meeting.timeEnd}:00` : undefined,
    plannedDurationMinutes: meeting.plannedDurationMinutes,
    room: meeting.room || undefined,
    objet: meeting.object || undefined,
    projectId: meeting.projectId ? parseInt(meeting.projectId, 10) : undefined,
    rapporteurUserId: meeting.rapporteurUserId || (meeting.rapporteur ? parseInt(meeting.rapporteur, 10) : undefined),
    presidente: meeting.presidente || undefined,
    presidents: meeting.presidents || [],
    communes: meeting.communes || [],
    invitedUserIds: (meeting.invitedUsers || []).map(u => u.id),
    invitedParticipantIds: (meeting.invitedParticipants || []).map(p => p.id),
    suiviUserIds: (meeting.suiviEntities?.users || []).map(u => u.id),
    suiviParticipantIds: (meeting.suiviEntities?.participants || []).map(p => p.id),
    previousMeetingIds: (meeting.prevMeetings || []).map(id => id),
    agendaItems: (meeting.ordreDuJour || []).map((title, idx) => ({ title, orderIndex: idx })),
    // champs live
    tasks: meeting.tasks || [],
    recommendations: meeting.recommendations || [],
    finalDurationMinutes: meeting.finalDurationMinutes,
    elapsedSeconds: meeting.elapsedSeconds || 0,
    isPaused: meeting.isPaused || false,
    extraTimeAllowedSeconds: meeting.extraTimeAllowedSeconds || 0,
    status: meeting.status
  };
  Object.keys(payload).forEach(key => {
    if (payload[key] === undefined) delete payload[key];
  });
  return payload;
};

// ============ TASK STATUS CONFIG ============
const TASK_STATUS_CONFIG = {
  PENDING: { label: 'En attente', color: '#6b7280', bg: '#f3f4f6', icon: Clock3 },
  STOPPED: { label: 'Arrêtée', color: '#f59e0b', bg: '#fef3c7', icon: AlertCircle },
  CANCELED: { label: 'Annulée', color: '#dc2626', bg: '#fee2e2', icon: Ban },
  COMPLETED: { label: 'Terminée', color: '#16a34a', bg: '#dcfce7', icon: CheckCircle2 }
};

// ============ MEDIA TYPES ============
const MEDIA_TYPES = [
  { key: 'compteRendu', label: 'Compte rendu', icon: FileText, color: '#2563eb', accept: '.pdf,.doc,.docx' },
  { key: 'photosVideos', label: 'Photos / Vidéos', icon: Camera, color: '#16a34a', accept: 'image/*,video/*' },
  { key: 'documents', label: 'Documents', icon: FileSpreadsheet, color: '#f59e0b', accept: '.pdf,.doc,.docx,.xls,.xlsx' },
  { key: 'pv', label: 'PV', icon: FileCheck, color: '#7c3aed', accept: '.pdf,.doc,.docx' },
  { key: 'fichePresence', label: 'Fiche de présence', icon: ClipboardList, color: '#14b8a6', accept: '.pdf,.doc,.docx,.xls,.xlsx' }
];

// ============ COMPOSANT PRINCIPAL ============
export default function LiveMeetingDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, logout, user } = useAuth();

  // États principaux
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showSatisfactionModal, setShowSatisfactionModal] = useState(false);

  const isAdminTriad = ['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role);
  const isCreator = meeting?.creatorId === user?.id;
  const isRapporteur = user?.role === 'RAPPORTEUR';
  const hasControl = isAdminTriad || isCreator || isRapporteur;

  // Participants
  const [participants, setParticipants] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [allParticipants, setAllParticipants] = useState([]);

  // Tâches
  const [tasks, setTasks] = useState([]);
  const [prevMeetingTasks, setPrevMeetingTasks] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignedTo, setNewTaskAssignedTo] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('MEDIUM');
  const [newTaskDependsOn, setNewTaskDependsOn] = useState('');
  const [linkingTask, setLinkingTask] = useState(null);
  const [viewMode, setViewMode] = useState('list');

  // Présence
  const [presenceList, setPresenceList] = useState([]);
  const [selectedPresence, setSelectedPresence] = useState([]);

  // Médias
  const [mediaUploads, setMediaUploads] = useState({
    compteRendu: [],
    photosVideos: [],
    documents: [],
    pv: [],
    fichePresence: []
  });
  const fileInputRefs = {
    compteRendu: useRef(null),
    photosVideos: useRef(null),
    documents: useRef(null),
    pv: useRef(null),
    fichePresence: useRef(null)
  };

  // Recommandations
  const [recommendations, setRecommendations] = useState([]);
  const [prevRecommendations, setPrevRecommendations] = useState([]);
  const [newRecContent, setNewRecContent] = useState('');
  const [editingRec, setEditingRec] = useState(null);

  // Gestion des participants (dropdown)
  const [participantDropdownOpen, setParticipantDropdownOpen] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const participantDropdownRef = useRef(null);

  // Réunion précédente (drawer)
  const [dependencyMeeting, setDependencyMeeting] = useState(null);
  const [prevMeetingDrawerOpen, setPrevMeetingDrawerOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks'); // tasks | media | presence | points

  // Discussion Points
  const [points, setPoints] = useState([]);
  const [selectedSpeaker, setSelectedSpeaker] = useState(null); // { type: 'USER'|'PARTICIPANT', id: number, name: string }
  const [draftContent, setDraftContent] = useState('');
  const [viewModePoints, setViewModePoints] = useState('chronological'); // 'chronological' | 'grouped'
  const textareaRef = useRef(null);

  const groupedBySpeaker = React.useMemo(() => {
    const groups = {};
    for (const point of points) {
      const key = `${point.speakerType}-${point.speakerId}`;
      if (!groups[key]) {
        groups[key] = { speakerName: point.speakerName, points: [] };
      }
      groups[key].points.push(point);
    }
    return Object.values(groups);
  }, [points]);

  const allowedPeople = React.useMemo(() => {
    if (!meeting) return [];

    // 1. Invités
    const invited = participants.map(p => ({
      ...p,
      _type: p._type,
      name: p.name || p.fullName || p.email
    }));

    // 2. Présidents de la réunion
    const presidentsList = (meeting.presidents || []).map(p => ({
      ...p,
      id: p.id,
      _type: 'user',
      name: p.name
    }));

    const map = new Map();
    [...invited, ...presidentsList].forEach(person => {
      if (person.id) {
        map.set(`${person._type}_${person.id}`, person);
      }
    });

    return Array.from(map.values());
  }, [participants, meeting]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ============ CHARGEMENT INITIAL ============
  const fetchMeeting = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setError('Session expirée');
      return;
    }
    try {
      setLoading(true);
      const data = await apiFetch(`/api/meetings/${id}`);
      const mapped = mapApiMeetingToFrontend(data);
      setMeeting(mapped);

      // Participants (invités)

      const invitedUsers = (mapped.invitedUsers || []).map(u => ({
        id: u.id,
        name: u.name || u.email,
        status: 'present',
        _type: 'user'
      }));
      const invitedParts = (mapped.invitedParticipants || []).map(p => ({
        id: p.id,
        name: p.fullName || p.name,
        status: 'present',
        _type: 'participant'
      }));
      const allParticipantsList = [...invitedUsers, ...invitedParts];
      setParticipants(allParticipantsList);
      setPresenceList(allParticipantsList.map(p => ({
        ...p,
        isPresent: true,
        motifType: null,
        motifText: ''
      })));

      // Tâches & recommandations depuis le meeting
      setRecommendations(mapped.recommendations || []);

      // Charger les réunions précédentes pour récupérer leurs tâches/recommandations
      if (mapped.prevMeetings && mapped.prevMeetings.length > 0) {
        try {
          const prevMeetingsData = await Promise.all(
            mapped.prevMeetings.map(async (pmId) => {
              const pm = await apiFetch(`/api/meetings/${pmId}`);
              return mapApiMeetingToFrontend(pm);
            })
          );
          // Agréger les tâches et recommandations des réunions précédentes
          const allPrevTasks = [];
          const allPrevRecs = [];
          prevMeetingsData.forEach(pm => {
            if (pm.tasks) allPrevTasks.push(...pm.tasks.map(t => ({ ...t, meetingId: pm.id, meetingTitle: pm.objective || pm.title })));
            if (pm.recommendations) allPrevRecs.push(...pm.recommendations.map(r => ({ ...r, meetingId: pm.id, meetingTitle: pm.objective || pm.title })));
          });
          setPrevMeetingTasks(allPrevTasks);
          setPrevRecommendations(allPrevRecs);
          // Pour le drawer, on utilise la première réunion précédente
          if (prevMeetingsData.length > 0) {
            setDependencyMeeting(prevMeetingsData[0]);
          }
        } catch (err) {
          console.error('Erreur chargement réunions précédentes', err);
        }
      }

      setLoading(false);
    } catch (err) {
      console.error('fetchMeeting error:', err);
      if (err.message === 'AUTH_ERROR_401') {
        logout();
        navigate('/login');
      } else {
        setError(err.message);
        showToast('Impossible de charger la réunion', 'error');
        navigate('/reunions');
      }
      setLoading(false);
    }
  }, [id, isAuthenticated, logout, navigate]);

  // Charger les utilisateurs et participants pour le dropdown
  const loadReferenceData = useCallback(async () => {
    try {
      const [usersRes, participantsRes] = await Promise.allSettled([
        apiFetch('/api/users'),
        apiFetch('/api/participants')
      ]);
      if (usersRes.status === 'fulfilled') setAllUsers(usersRes.value || []);
      if (participantsRes.status === 'fulfilled') {
        const parts = participantsRes.value || {};
        setAllParticipants(Object.values(parts).flat());
      }
    } catch (err) {
      console.error('Reference data load failed:', err);
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    if (!isAuthenticated || !id) return;
    try {
      const data = await apiFetch(`/api/meetings/${id}/tasks`);
      setTasks(data);
    } catch (err) {
      console.error('Erreur chargement des recommandations:', err);
    }
  }, [id, isAuthenticated]);

  const fetchPoints = useCallback(async () => {
    if (!isAuthenticated || !id) return;
    try {
      const data = await apiFetch(`/api/meetings/${id}/discussion-points`);
      setPoints(data);
    } catch (err) {
      console.error('Erreur chargement des points de discussion:', err);
    }
  }, [id, isAuthenticated]);



  useEffect(() => {
    if (isAuthenticated) {
      fetchMeeting();
      fetchTasks();
      fetchPoints();
      loadReferenceData();
      if (user?.role === 'PHOTOGRAPHER') {
        setActiveTab('media');
      }
    } else {
      setLoading(false);
      setError('Session expirée');
    }
  }, [isAuthenticated, fetchMeeting, fetchTasks, fetchPoints, loadReferenceData, user]);

  useEffect(() => {
    // Fermer le dropdown au clic externe
    const handler = (e) => {
      if (participantDropdownRef.current && !participantDropdownRef.current.contains(e.target)) {
        setParticipantDropdownOpen(false);
        setParticipantSearch('');
      }
    };
    if (participantDropdownOpen) {
      document.addEventListener('mousedown', handler);
      return () => document.removeEventListener('mousedown', handler);
    }
  }, [participantDropdownOpen]);

  // ============ SAUVEGARDE DU MEETING (non-timer data only) ============
  const saveMeeting = async (updatedMeeting) => {
    if (!updatedMeeting) return;
    try {
      const payload = mapFrontendToApiPayload(updatedMeeting);
      await apiFetch(`/api/meetings/${updatedMeeting.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.error('Save meeting failed', err);
      showToast('Erreur lors de la sauvegarde', 'error');
    }
  };


  // ============ GESTION DES PARTICIPANTS ============
  const handleAddParticipant = async (participant) => {
    try {
      const isUser = participant._type === 'user';
      const endpoint = isUser
        ? `/api/meetings/${meeting.id}/invites/users`
        : `/api/meetings/${meeting.id}/invites/participants`;
      const body = isUser
        ? { userIds: [participant.id] }
        : { participantIds: [participant.id] };
      await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body) });
      const newP = {
        id: participant.id,
        name: participant.name || participant.fullName || participant.email || `#${participant.id}`,
        status: 'present',
        _type: participant._type
      };
      setParticipants(prev => [...prev, newP]);
      setPresenceList(prev => [...prev, { ...newP, isPresent: true, motifType: null, motifText: '' }]);
      setParticipantDropdownOpen(false);
      setParticipantSearch('');
      showToast(`${newP.name} ajouté`, 'success');
      await fetchMeeting();
    } catch (err) {
      showToast('Erreur ajout participant', 'error');
    }
  };

  const handleRemoveParticipant = async (participant) => {
    if (!window.confirm(`Retirer ${participant.name} de la réunion ?`)) return;
    try {
      const isUser = participant._type === 'user';
      const endpoint = isUser
        ? `/api/meetings/${meeting.id}/invites/users/${participant.id}`
        : `/api/meetings/${meeting.id}/invites/participants/${participant.id}`;
      await apiFetch(endpoint, { method: 'DELETE' });
      setParticipants(prev => prev.filter(p => !(p._type === participant._type && p.id === participant.id)));
      setPresenceList(prev => prev.filter(p => !(p._type === participant._type && p.id === participant.id)));
      showToast(`${participant.name} retiré`, 'success');
      await fetchMeeting();
    } catch (err) {
      showToast('Erreur suppression participant', 'error');
    }
  };

  // ============ GESTION DES RECOMMANDATIONS ============
  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) {
      showToast('Le titre de la recommandation est obligatoire', 'error');
      return;
    }
    const isUser = newTaskAssignedTo && newTaskAssignedTo.startsWith('user_');
    const isParticipant = newTaskAssignedTo && newTaskAssignedTo.startsWith('participant_');
    const assignedId = newTaskAssignedTo ? Number(newTaskAssignedTo.split('_')[1]) : null;

    const baseDate = meeting.date ? new Date(meeting.date) : new Date();
    baseDate.setHours(0, 0, 0, 0);
    const due = newTaskDueDate ? new Date(newTaskDueDate) : new Date();
    due.setHours(0, 0, 0, 0);
    let durationDays = Math.ceil((due - baseDate) / (1000 * 60 * 60 * 24));
    if (durationDays < 1) durationDays = 1;

    const payload = {
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      dueDate: newTaskDueDate || undefined,
      durationDays: durationDays,
      assignedUserId: isUser ? assignedId : null,
      assignedParticipantId: isParticipant ? assignedId : null,
      dependsOnTaskId: newTaskDependsOn ? Number(newTaskDependsOn) : null
    };

    try {
      await apiFetch(`/api/meetings/${id}/tasks`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      // Rafraîchir les recommandations depuis le serveur
      await fetchTasks();

      // Réinitialiser le formulaire
      setNewTaskTitle('');
      setNewTaskAssignedTo('');
      setNewTaskDueDate('');
      setNewTaskPriority('MEDIUM');
      setNewTaskDependsOn('');
      showToast('Recommandation ajoutée', 'success');
    } catch (err) {
      console.error('Task creation failed:', err);
      showToast(err.message || "Erreur lors de l'ajout de la recommandation", 'error');
    }
  };

  const handleChangeTaskStatus = async (taskId, newStatus) => {
    try {
      await apiFetch(`/api/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus })
      });
      await fetchTasks();
      showToast(`Statut mis à jour : ${TASK_STATUS_CONFIG[newStatus]?.label}`, 'success');
    } catch (err) {
      showToast('Erreur mise à jour statut', 'error');
    }
  };

  const handleLinkTask = async (taskId, dependsOnId) => {
    try {
      await apiFetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ dependsOnTaskId: dependsOnId })
      });
      await fetchTasks();
      showToast('Recommandation liée', 'success');
      setLinkingTask(null);
    } catch (err) {
      showToast('Erreur liaison recommandation', 'error');
    }
  };

  const handleUnlinkTask = async (taskId) => {
    try {
      await apiFetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ dependsOnTaskId: null })
      });
      await fetchTasks();
      showToast('Lien supprimé', 'success');
    } catch (err) {
      showToast('Erreur suppression lien', 'error');
    }
  };

const handleDeleteTask = async (taskId) => {
  try {
    // 1. D'abord, trouver et délier les tâches qui dépendent de celle-ci
    const dependentTasks = tasks.filter(t => t.dependsOn === taskId || t.dependsOnTaskId === taskId);
    
    for (const depTask of dependentTasks) {
      await apiFetch(`/api/tasks/${depTask.id}`, {
        method: 'PUT',
        body: JSON.stringify({ dependsOnTaskId: null })
      });
    }
    
    // 2. Ensuite, supprimer la tâche
    await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    
    // 3. Mettre à jour l'état local
    const updated = recommendations.filter(r => r.id !== taskId);
    setRecommendations(updated);
    
    // 4. Rafraîchir depuis le serveur pour avoir les données à jour
    await fetchTasks();
    
    showToast('Recommandation supprimée', 'success');
  } catch (err) {
    console.error('Delete task error:', err);
    showToast('Erreur suppression recommandation : ' + (err.message || 'Contrainte de dépendance'), 'error');
  }
};

  // ============ GESTION DES POINTS DE DISCUSSION ============
  const handleAddPoint = async () => {
    if (!selectedSpeaker || !draftContent.trim()) {
      showToast('Sélectionnez un intervenant et saisissez un point', 'error');
      return;
    }
    const payload = {
      ...(selectedSpeaker.type === 'USER'
        ? { speakerUserId: selectedSpeaker.id }
        : { speakerParticipantId: selectedSpeaker.id }),
      content: draftContent.trim()
    };
    try {
      await apiFetch(`/api/meetings/${id}/discussion-points`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setDraftContent(''); // clear text, keep speaker selected
      await fetchPoints();
      textareaRef.current?.focus();
    } catch (err) {
      showToast(err.message || "Erreur lors de l'ajout du point", 'error');
    }
  };

  // ============ GESTION DES RECOMMANDATIONS ============
  const handleAddRecommendation = async () => {
    if (!newRecContent.trim()) {
      showToast('Veuillez saisir une recommandation', 'error');
      return;
    }
    const newRec = {
      id: Date.now(),
      content: newRecContent.trim(),
      author: 'Utilisateur actuel', // à améliorer avec le user connecté
      date: new Date().toISOString().split('T')[0]
    };
    const updatedRecs = [...recommendations, newRec];
    setRecommendations(updatedRecs);
    const updatedMeeting = { ...meeting, recommendations: updatedRecs };
    await saveMeeting(updatedMeeting);
    setMeeting(updatedMeeting);
    setNewRecContent('');
    showToast('Recommandation ajoutée', 'success');
  };

  const handleEditRecommendation = (rec) => {
    setEditingRec(rec);
    setNewRecContent(rec.content);
  };

  const handleSaveEditRecommendation = async () => {
    if (!newRecContent.trim()) {
      showToast('Le contenu ne peut pas être vide', 'error');
      return;
    }
    const updatedRecs = recommendations.map(r =>
      r.id === editingRec.id ? { ...r, content: newRecContent.trim() } : r
    );
    setRecommendations(updatedRecs);
    const updatedMeeting = { ...meeting, recommendations: updatedRecs };
    await saveMeeting(updatedMeeting);
    setMeeting(updatedMeeting);
    setEditingRec(null);
    setNewRecContent('');
    showToast('Recommandation modifiée', 'success');
  };

  const handleDeleteRecommendation = async (recId) => {
    const updatedRecs = recommendations.filter(r => r.id !== recId);
    setRecommendations(updatedRecs);
    const updatedMeeting = { ...meeting, recommendations: updatedRecs };
    await saveMeeting(updatedMeeting);
    setMeeting(updatedMeeting);
    showToast('Recommandation supprimée', 'success');
  };

  // ============ GESTION DE LA PRÉSENCE ============
  const togglePresence = (participantId) => {
    setPresenceList(prev =>
      prev.map(p =>
        p.id === participantId
          ? { ...p, isPresent: !p.isPresent, motifType: p.isPresent ? null : p.motifType }
          : p
      )
    );
  };

  const toggleSelectPresence = (participantId) => {
    setSelectedPresence(prev =>
      prev.includes(participantId)
        ? prev.filter(id => id !== participantId)
        : [...prev, participantId]
    );
  };

  const toggleSelectAllPresence = () => {
    const allIds = presenceList.map(p => p.id);
    if (selectedPresence.length === allIds.length) {
      setSelectedPresence([]);
    } else {
      setSelectedPresence(allIds);
    }
  };

  const markSelectedAbsent = (motifType) => {
    setPresenceList(prev =>
      prev.map(p =>
        selectedPresence.includes(p.id)
          ? { ...p, isPresent: false, motifType }
          : p
      )
    );
    showToast(`${selectedPresence.length} participant(s) marqué(s) absent${selectedPresence.length > 1 ? 's' : ''}`, 'success');
    setSelectedPresence([]);
  };

  const updateMotifText = (participantId, text) => {
    setPresenceList(prev =>
      prev.map(p => p.id === participantId ? { ...p, motifText: text } : p)
    );
  };

  const updateMotifType = (participantId, type) => {
    setPresenceList(prev =>
      prev.map(p => p.id === participantId ? { ...p, motifType: type } : p)
    );
  };

  const savePresence = useCallback(async () => {
    if (!meeting) return;
    try {
      // On pourrait envoyer la présence via un endpoint dédié, ou stocker dans le meeting
      // Ici on stocke dans le meeting via un champ presenceData
      const updatedMeeting = { ...meeting, presenceData: presenceList };
      await saveMeeting(updatedMeeting);
    } catch (err) {
      console.error('Save presence failed', err);
    }
  }, [meeting, presenceList]);

  // Appeler savePresence à chaque modification de presenceList (debounced)
  useEffect(() => {
    if (meeting) {
      const timer = setTimeout(() => {
        savePresence();
      }, 1000);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presenceList]);

  // ============ GESTION DES MÉDIAS ============
  const handleFileSelect = (type, e) => {
    const files = Array.from(e.target.files);
    setMediaUploads(prev => ({ ...prev, [type]: [...prev[type], ...files] }));
    // Uploader automatiquement ?
    // Pour l'instant on les garde en mémoire, on pourra les uploader via un bouton "Enregistrer"
    showToast(`${files.length} fichier(s) ajouté(s) à ${MEDIA_TYPES.find(m => m.key === type)?.label}`, 'success');
  };

  const removeMediaFile = (type, fileName) => {
    setMediaUploads(prev => ({ ...prev, [type]: prev[type].filter(f => f.name !== fileName) }));
  };

  const uploadAllMedia = async () => {
    // Pour chaque type, uploader les fichiers
    try {
      for (const type of MEDIA_TYPES) {
        const files = mediaUploads[type.key];
        if (files.length === 0) continue;
        for (const file of files) {
          const formData = new FormData();
          formData.append('file', file);
          // Déterminer l'endpoint selon le type
          let endpoint = `/api/meetings/${meeting.id}/media/upload`;
          if (type.key === 'compteRendu') endpoint = `/api/meetings/${meeting.id}/documents/upload?documentType=REPORT`;
          else if (type.key === 'pv') endpoint = `/api/meetings/${meeting.id}/documents/upload?documentType=PV`;
          else if (type.key === 'fichePresence') endpoint = `/api/meetings/${meeting.id}/documents/upload?documentType=PRESENCE`;
          else if (type.key === 'documents') endpoint = `/api/meetings/${meeting.id}/documents/upload?documentType=OTHER`;
          // photosVideos -> /media/upload
          await apiFetch(endpoint, { method: 'POST', body: formData });
        }
      }
      showToast('Tous les fichiers ont été uploadés', 'success');
      setMediaUploads({
        compteRendu: [],
        photosVideos: [],
        documents: [],
        pv: [],
        fichePresence: []
      });
      await fetchMeeting(); // rafraîchir les documents
    } catch (err) {
      showToast('Erreur lors de l\'upload', 'error');
    }
  };

  // ============ FONCTIONS AFFICHAGE ============
  const formatDate = (dateInput) => {
    if (!dateInput) return "Date non définie";
    if (Array.isArray(dateInput)) {
      const [year, month, day] = dateInput;
      return `${String(day).padStart(2, '0')} ${new Date(year, month - 1, day).toLocaleString('fr-FR', { month: 'long' })} ${year}`;
    }
    return new Date(dateInput).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const formatMinutes = (minutes) => {
    if (minutes == null || minutes <= 0) return '0 min';
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
  };

  const formatSeconds = (totalSeconds) => {
    if (totalSeconds == null || totalSeconds < 0) return '00:00';
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ============ GANTT ============
  const getAllTasksForGantt = () => {
    const all = [];
    prevMeetingTasks.forEach((t, idx) => all.push({ ...t, ganttId: `prev-${t.id}`, isPrevious: true, rowIndex: idx }));
    tasks.forEach((t, idx) => all.push({ ...t, ganttId: `curr-${t.id}`, isPrevious: false, rowIndex: prevMeetingTasks.length + idx }));
    return all;
  };

  const getTaskStartDay = (task, allTasks) => {
    if (task.isPrevious) return task.rowIndex * 2;
    const depId = task.dependsOn || task.dependsOnTaskId;
    if (depId) {
      const dep = allTasks.find(t => t.id === depId || t.ganttId === `prev-${depId}` || t.ganttId === `curr-${depId}`);
      if (dep) return getTaskStartDay(dep, allTasks) + 2;
    }
    return 0;
  };

  const getTaskDuration = (task, startDay = 0) => {
    if (!task.dueDate) {
      return task.priority === 'HIGH' ? 3 : task.priority === 'MEDIUM' ? 2 : 1;
    }
    try {
      const start = meeting?.date ? new Date(meeting.date) : new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(task.dueDate);
      end.setHours(0, 0, 0, 0);
      
      const diffTime = end.getTime() - start.getTime();
      const deadlineDay = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      const duration = deadlineDay - startDay;
      return duration > 0 ? duration : 1;
    } catch (e) {
      return task.priority === 'HIGH' ? 3 : task.priority === 'MEDIUM' ? 2 : 1;
    }
  };

  const getTaskAssigneeName = (task) => {
    // Data from backend TaskDTO
    if (task.assigneeName) return task.assigneeName;

    if (task.assigneeType === 'USER' && task.assigneeId) {
      const u = allUsers.find(u => u.id === task.assigneeId);
      if (u) return u.name || u.firstName || `Utilisateur #${task.assigneeId}`;
      const p = presenceList.find(p => p._type === 'user' && p.id === task.assigneeId);
      if (p) return p.name;
    }
    if (task.assigneeType === 'PARTICIPANT' && task.assigneeId) {
      const p = allParticipants.find(p => p.id === task.assigneeId);
      if (p) return p.name || p.fullName || `Participant #${task.assigneeId}`;
      const pl = presenceList.find(pl => pl._type === 'participant' && pl.id === task.assigneeId);
      if (pl) return pl.name;
    }

    // Fallbacks for frontend created tasks
    if (task.assignedToName) return task.assignedToName;
    if (task.assignedUserId) {
      const u = allUsers.find(u => u.id === task.assignedUserId);
      if (u) return u.name || u.firstName || `Utilisateur #${task.assignedUserId}`;
      const p = presenceList.find(p => p._type === 'user' && p.id === task.assignedUserId);
      if (p) return p.name;
    }
    if (task.assignedParticipantId) {
      const p = allParticipants.find(p => p.id === task.assignedParticipantId);
      if (p) return p.name || p.fullName || `Participant #${task.assignedParticipantId}`;
      const pl = presenceList.find(pl => pl._type === 'participant' && pl.id === task.assignedParticipantId);
      if (pl) return pl.name;
    }
    return 'Non assigné';
  };

  // ============ RENDU ============
  if (loading) {
    return (
      <div className="live-loading">
        <div className="spinner"></div>
        <p>Chargement de la réunion...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="live-error">
        <AlertCircle size={48} color="#dc2626" />
        <h3>Erreur</h3>
        <p>{error}</p>
        <button className="btn-primary" onClick={() => navigate('/reunions')}>Retour à la liste</button>
      </div>
    );
  }

  if (!meeting) {
    return <div className="live-error">Réunion introuvable</div>;
  }

  const isLive = meeting.status === 'IN_PROGRESS';
  const statusLabel = isLive ? 'En direct' : meeting.status === 'COMPLETED' ? 'Terminée' : 'Planifiée';
  const statusClass = isLive ? 'is-live' : meeting.status === 'COMPLETED' ? 'is-completed' : 'is-planned';


  if (meeting.status === 'COMPLETED') {
    if (user?.role === 'LOGISTICS' || isAdminTriad) {
      return (
        <div className="live-dashboard-container logistics-eval-screen">
          <header className="live-header">
            <div className="live-header-left">
              <div className="live-header-title-row">
                <Link to="/reunions" className="live-back-btn">
                  <ArrowLeft size={18} />
                  <span>Retour</span>
                </Link>
                <h1>{meeting.objective || meeting.title || 'Évaluation de la réunion'}</h1>
                <span className={`live-badge is-completed`}>Terminée</span>
              </div>
            </div>
          </header>
          <main className="live-content" style={{ display: 'block', padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
            <div className="inline-satisfaction-container" style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
              <SatisfactionSurveyModal
                meetingId={meeting.id}
                inline={true}
                onClose={() => navigate('/reunions')}
              />
            </div>
          </main>
        </div>
      );
    } else {
      return (
        <div className="live-dashboard-container">
          <header className="live-header">
            <div className="live-header-left">
              <div className="live-header-title-row">
                <Link to="/reunions" className="live-back-btn">
                  <ArrowLeft size={18} />
                  <span>Retour</span>
                </Link>
                <h1>{meeting.objective || meeting.title || 'Réunion terminée'}</h1>
                <span className={`live-badge is-completed`}>Terminée</span>
              </div>
            </div>
          </header>
          <main className="live-content" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
            <div className="meeting-ended-generic" style={{ textAlign: 'center', background: '#fff', padding: '3rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <CheckCircle2 size={64} color="#10b981" style={{ margin: '0 auto 1.5rem auto' }} />
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#1e293b' }}>Cette réunion est terminée</h2>
              <p style={{ color: '#64748b', marginBottom: '2rem' }}>La réunion a été clôturée avec succès. Vous pouvez consulter les détails dans l'historique.</p>
              <button className="btn-primary" onClick={() => navigate('/reunions')} style={{ padding: '0.75rem 2rem' }}>
                Retour aux réunions
              </button>
            </div>
          </main>
        </div>
      );
    }
  }

  const TAB_CONFIG = [
    { key: 'tasks', label: 'Recommandations', icon: ListTodo },
    { key: 'recommendations', label: 'Le Déroulé de la réunion', icon: MessageSquare },
    { key: 'presence', label: 'Présence', icon: Users },

    { key: 'documents', label: 'Documentation', icon: Upload },
    { key: 'media', label: 'Médias', icon: Camera },
  ].filter(tab => {
    if (user?.role === 'PHOTOGRAPHER') {
      return tab.key === 'media' || tab.key === 'documents';
    }
    if (tab.key === 'media' || tab.key === 'documents') {
      return isAdminTriad || user?.role === 'RAPPORTEUR' || isCreator;
    }
    return true;
  });

  // Construction de la liste des participants pour le dropdown d'ajout (tous les utilisateurs + participants)
  const allPeople = [
    ...allUsers.map(u => ({ ...u, _type: 'user', name: u.name || u.email })),
    ...allParticipants.map(p => ({ ...p, _type: 'participant', name: p.fullName || p.name }))
  ];



  return (
    <div className="live-dashboard-container">
      {toast && (
        <div className={`live-toast toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      <header className="live-header">
        <div className="live-header-left">
          <div className="live-header-title-row">
            <Link to="/reunions" className="live-back-btn">
              <ArrowLeft size={18} />
              <span>Retour</span>
            </Link>
            <h1>{meeting.objective || meeting.title || 'Réunion en direct'}</h1>
            <span className={`live-badge ${statusClass}`}>
              {isLive && <span className="live-dot" />}
              {statusLabel}
            </span>
          </div>
          <div className="live-header-meta">
            <span><CalendarDays size={14} /> {formatDate(meeting.date)}</span>
            <span><Clock3 size={14} /> {meeting.timeStart || '--:--'} - {meeting.timeEnd || '--:--'}</span>
            {meeting.room && <span><MapPin size={14} /> {meeting.room}</span>}
          </div>
        </div>
        <div className="live-header-actions">
          {meeting.status === 'COMPLETED' && (
            <span className="live-completed-note">
              <Timer size={16} /> {formatMinutes(meeting.finalDurationMinutes)}
            </span>
          )}
        </div>
      </header>

      <main className="live-content">
        <section className="left-panel">
          {/* COUNTDOWN TIMER — powered by WebSocket */}
          {user?.role !== 'PHOTOGRAPHER' && (
            <LiveTimer
              meetingId={parseInt(id)}
              meetingStatus={meeting.status}
              hasControl={hasControl}
              disabledStart={!meeting.date || !meeting.timeStart}
              onStatusChange={(newStatus) => {
                setMeeting(prev => ({ ...prev, status: newStatus }));
              }}
              onMeetingEnded={(finalMinutes) => {
                showToast('✅ Réunion terminée', 'success');
                if (user?.role !== 'RAPPORTEUR') {
                  setTimeout(() => navigate(`/debriefing?meetingId=${id}`), 1500);
                }
              }}
              onExtend={async (minutesToAdd) => {
                const newDuration = (meeting.plannedDurationMinutes || 60) + minutesToAdd;
                const updatedMeeting = { ...meeting, plannedDurationMinutes: newDuration };
                await saveMeeting(updatedMeeting);
                setMeeting(updatedMeeting);
                showToast(`Durée prolongée de ${minutesToAdd} min`, 'success');
              }}
            />
          )}

          {/* Rapporteur specific eval screen is handled in the early return above */}

          {/* Participants */}
          <div className="participants-section">
            <div className="section-header participants-header">
              <div className="section-title"><Users size={16} /><span>Participants ({participants.length})</span></div>
              {hasControl && (
                <button type="button" className="add-participant-btn" onClick={() => setParticipantDropdownOpen((prev) => !prev)}>
                  <UserPlus size={14} />
                </button>
              )}
              {participantDropdownOpen && (
                <div className="participant-dropdown-live" ref={participantDropdownRef}>
                  <div className="participant-search-wrap"><Search size={14} />
                    <input className="participant-search-input" type="text" placeholder="Rechercher..." value={participantSearch} onChange={(e) => setParticipantSearch(e.target.value)} autoFocus />
                  </div>
                  <div className="participant-list-dropdown">
                    {allPeople.filter((p) => {
                      if (participants.some((sp) => sp._type === p._type && sp.id === p.id)) return false;
                      if (!participantSearch.trim()) return true;
                      const q = participantSearch.toLowerCase();
                      return (p.name || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q);
                    }).map((p) => (
                      <div key={`${p._type}_${p.id}`} className="participant-option" onClick={() => handleAddParticipant(p)}>
                        <span className="participant-avatar-sm">{(p.name || p.email || '?').charAt(0).toUpperCase()}</span>
                        <span className="participant-info">
                          <span className="participant-name">{p.name}</span>
                          <span className="participant-email">{p.email}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="participants-list">
              {participants.length > 0 ? participants.map((p) => (
                <div key={`${p._type}_${p.id}`} className="participant-chip">
                  <span>{p.name}</span>
                  {hasControl && (
                    <button type="button" className="participant-chip-remove" onClick={(e) => { e.stopPropagation(); handleRemoveParticipant(p); }}><X size={12} /></button>
                  )}
                </div>
              )) : (
                <div className="empty-state compact"><Users size={20} className="empty-state-icon" /><p>Aucun participant</p></div>
              )}
            </div>
          </div>

          {/* Previous Meeting */}
          {dependencyMeeting && (
            <div className="prev-meeting-card" onClick={() => setPrevMeetingDrawerOpen(true)}>
              <div className="prev-meeting-card-icon"><BookOpen size={20} /></div>
              <div className="prev-meeting-card-content">
                <h4>Réunion précédente</h4>
                <p>{dependencyMeeting.objective || 'Consulter les détails'}</p>
              </div>
              <ChevronRight size={18} className="prev-meeting-card-arrow" />
            </div>
          )}
        </section>

        <section className="right-panel">
          {/* Tabs */}
          <div className="tabs-bar">
            {TAB_CONFIG.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── TASKS TAB ── */}
          {activeTab === 'tasks' && (
            <div className="tasks-module">
              <div className="module-header">
                <div>
                  <h2><ListTodo size={18} />Recommandations</h2>
                  <p className="subtitle">{tasks.filter(t => t.status !== 'COMPLETED' && t.status !== 'CANCELED').length} actives, {tasks.filter(t => t.status === 'COMPLETED').length} terminées</p>
                </div>
                <div className="view-toggle">
                  <button className={`view-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}><ListTodo size={16} /></button>
                  <button className={`view-btn ${viewMode === 'gantt' ? 'active' : ''}`} onClick={() => setViewMode('gantt')}><BarChart3 size={16} /></button>
                </div>
              </div>

              {viewMode === 'list' ? (
                <>
                  <div className="quick-add-form">
                    <input type="text" placeholder="Titre de la recommandation..." value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} className="form-control" />
                    <div className="live-form-row">
                      <select value={newTaskAssignedTo} onChange={(e) => setNewTaskAssignedTo(e.target.value)} className="form-control">
                        <option value="">Non assigné</option>
                        {presenceList.map((p) => (<option key={`${p._type}_${p.id}`} value={`${p._type}_${p.id}`}>{p.name}</option>))}
                      </select>
                      <input type="date" value={newTaskDueDate} onChange={(e) => setNewTaskDueDate(e.target.value)} className="form-control" />
                      <select value={newTaskPriority} onChange={(e) => setNewTaskPriority(e.target.value)} className="form-control">
                        <option value="LOW">Faible</option>
                        <option value="MEDIUM">Moyenne</option>
                        <option value="HIGH">Haute</option>
                      </select>
                      <select value={newTaskDependsOn} onChange={(e) => setNewTaskDependsOn(e.target.value)} className="form-control">
                        <option value="">Dépend de</option>
                        {[
                          ...prevMeetingTasks.map(t => ({ ...t, _meetingId: t.meetingId || 'prev' })),
                          ...tasks.map(t => ({ ...t, _meetingId: meeting.id }))
                        ].map((t) => (
                          <option key={`task-${t._meetingId}-${t.id}`} value={t.id}>
                            {t.title} {t._meetingId !== meeting.id ? ' (réunion précédente)' : ''}
                          </option>
                        ))}
                      </select>
                      {hasControl && <button type="button" onClick={handleAddTask} className="task-btn"><Plus size={14} /> Ajouter</button>}
                    </div>
                  </div>

                  {prevMeetingTasks.length > 0 && (
                    <div className="prev-tasks-section">
                      <div className="prev-tasks-header"><Bookmark size={14} /><span>Recommandations des réunions précédentes ({prevMeetingTasks.length})</span></div>
                      <div className="task-list">
                        {prevMeetingTasks.map((task) => {
                       
                          const StatusIcon = TASK_STATUS_CONFIG[task.status]?.icon || Clock3;
                          return (
                            <div key={`prev-${task.id}`} className={`task-item prev-task ${task.status === 'COMPLETED' ? 'completed' : ''}`}>
                              <div className="task-item-left">
                                <StatusIcon size={14} style={{ color: TASK_STATUS_CONFIG[task.status]?.color }} />
                                <span className={`task-title ${task.status === 'COMPLETED' ? 'completed' : ''}`}>{task.title}</span>
                                <span className={`task-priority priority-${task.priority?.toLowerCase()}`}>{task.priority === 'LOW' ? 'Faible' : task.priority === 'MEDIUM' ? 'Moyenne' : 'Haute'}</span>
                                <span className="task-assignee">{getTaskAssigneeName(task)}</span>
                                <span className="task-meeting-tag">{task.meetingTitle}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="task-list">
                    {tasks.length > 0 ? tasks.map((task) => {
                      const statusCfg = TASK_STATUS_CONFIG[task.status] || TASK_STATUS_CONFIG.PENDING;
                      const StatusIcon = statusCfg.icon;
                      const isLinking = linkingTask === task.id;
                      return (
                        <div key={`curr-${task.id}`} className={`task-item status-${task.status.toLowerCase()}`}>
                          <div className="task-item-left">
                            <StatusIcon size={14} style={{ color: statusCfg.color }} />
                            <span className="task-title">{task.title}</span>
                            <span className={`task-priority priority-${task.priority.toLowerCase()}`}>{task.priority === 'LOW' ? 'Faible' : task.priority === 'MEDIUM' ? 'Moyenne' : 'Haute'}</span>
                            <span className="task-assignee">{getTaskAssigneeName(task)}</span>
                            {task.dueDate && <span className="task-due">{task.dueDate}</span>}
                            {task.dependsOn && <span className="task-dependency-tag"><Link2 size={10} /> Dépend de #{task.dependsOn}</span>}
                          </div>
                          <div className="task-actions">
                            <select value={task.status} onChange={(e) => handleChangeTaskStatus(task.id, e.target.value)} className="task-status-select" style={{ color: statusCfg.color, borderColor: statusCfg.color + '40' }}>
                              {Object.entries(TASK_STATUS_CONFIG).map(([key, cfg]) => (<option key={key} value={key}>{cfg.label}</option>))}
                            </select>
                            {isLinking ? (
                              <select className="task-link-select" onChange={(e) => handleLinkTask(task.id, Number(e.target.value))} defaultValue="">
                                <option value="" disabled>Lier à...</option>
                                {[
                                  ...prevMeetingTasks.map(t => ({ ...t, _meetingId: t.meetingId || 'prev' })),
                                  ...tasks.filter(t => t.id !== task.id).map(t => ({ ...t, _meetingId: meeting.id }))
                                ].map((t) => (
                                  <option key={`link-${t._meetingId}-${t.id}`} value={t.id}>
                                    {t.title} {t._meetingId !== meeting.id ? ' (réunion précédente)' : ''}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <button className="task-action-icon" onClick={() => setLinkingTask(task.id)} title="Lier"><Link2 size={14} /></button>
                            )}
                            {task.dependsOn && <button className="task-action-icon" onClick={() => handleUnlinkTask(task.id)} title="Délier"><Unlink size={14} /></button>}
                            <button className="task-delete-btn" onClick={() => handleDeleteTask(task.id)}><Trash2 size={14} /></button>
                          </div>
                        </div>
                      );
                    }) : (
                      <div className="empty-state"><CheckCircle2 size={24} className="empty-state-icon" /><p>Aucune recommandation</p></div>
                    )}
                  </div>
                </>
              ) : (
                <div className="gantt-container">
                  <div className="gantt-main-title">
                    <h2>📋 Recommandations & Planification (Gantt)</h2>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', background: '#e2e8f0', padding: '2px 8px', borderRadius: '12px' }}>
                      {getAllTasksForGantt().length} actions
                    </span>
                  </div>

                  <div className="gantt-layout">
                    {/* Left Column: Tasks List */}
                    <div className="gantt-tasks-column">
                      <div className="gantt-tasks-header">Action / Recommandation</div>
                      {getAllTasksForGantt().map((task) => (
                        <div key={task.ganttId} className="gantt-task-row-header">
                          <div className="gantt-task-name" title={task.title}>
                            {task.isPrevious && <Bookmark size={11} className="gantt-prev-icon" />}
                            <span>{task.title}</span>
                          </div>
                          <div className="gantt-task-meta">
                            <span>{getTaskAssigneeName(task)}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Right Column: Timeline Grid */}
                    <div className="gantt-timeline-pane">
                      <div className="gantt-timeline-header">
                        {Array.from({ length: 14 }, (_, i) => {
                          const date = meeting?.date ? new Date(meeting.date) : new Date();
                          date.setDate(date.getDate() + i);
                          const dayNum = date.getDate();
                          const dayName = date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
                          const isToday = i === 0;

                          return (
                            <div key={i} className={`gantt-timeline-day ${isToday ? 'today' : ''}`}>
                              <span className="gantt-timeline-day-num">{dayNum}</span>
                              <span className="gantt-timeline-day-name">{dayName}</span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="gantt-timeline-body">
                        {getAllTasksForGantt().map((task) => {
                          const startDay = getTaskStartDay(task, getAllTasksForGantt());
                          const duration = getTaskDuration(task, startDay);
                          const statusCfg = TASK_STATUS_CONFIG[task.status] || TASK_STATUS_CONFIG.PENDING;

                          return (
                            <div key={task.ganttId} className="gantt-timeline-row">
                              {/* Background grid cells */}
                              {Array.from({ length: 14 }, (_, i) => (
                                <div key={i} className={`gantt-grid-cell ${i === 0 ? 'today' : ''}`} />
                              ))}

                              {/* Task Bar placement */}
                              {startDay < 14 && (
                                <div
                                  className="gantt-bar-wrapper"
                                  style={{
                                    gridColumn: `${startDay + 1} / span ${Math.min(duration, 14 - startDay)}`
                                  }}
                                >
                                  <div
                                    className={`gantt-bar status-${task.status.toLowerCase()} ${task.isPrevious ? 'bar-alt' : ''}`}
                                    title={`${task.title}\nAssigné à: ${getTaskAssigneeName(task)}\nStatut: ${statusCfg.label}`}
                                  >
                                    {(task.dependsOn || task.dependsOnTaskId) && (
                                      <div className="gantt-dependency-arrow">
                                        <Link2 size={11} />
                                      </div>
                                    )}
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {task.title}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="gantt-legend">
                    <div className="gantt-legend-item">
                      <Bookmark size={11} className="gantt-prev-icon" />
                      <span>Réunion précédente</span>
                    </div>
                    <div className="gantt-legend-item">
                      <Link2 size={11} />
                      <span>Lien de dépendance</span>
                    </div>
                    <div className="gantt-legend-item">
                      <span className="gantt-legend-dot" style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }} />
                      <span>Terminée</span>
                    </div>
                    <div className="gantt-legend-item">
                      <span className="gantt-legend-dot" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' }} />
                      <span>En cours</span>
                    </div>
                    <div className="gantt-legend-item">
                      <span className="gantt-legend-dot" style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }} />
                      <span>En attente</span>
                    </div>
                    <div className="gantt-legend-item">
                      <span className="gantt-legend-dot" style={{ background: 'linear-gradient(135deg, #94a3b8 0%, #64748b 100%)' }} />
                      <span>Arrêtée</span>
                    </div>
                    <div className="gantt-legend-item">
                      <span className="gantt-legend-dot" style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' }} />
                      <span>Annulée</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── DOCUMENTS TAB ── */}
          {activeTab === 'documents' && (
            <div className="media-module">
              <div className="module-header">
                <h2><Upload size={18} />Documentation</h2>
                <p>
                  {Object.values(mediaUploads)
                    .filter((_, idx) => MEDIA_TYPES[idx].key !== 'photosVideos')
                    .flat().length} fichier(s) en attente
                </p>
                <button className="btn-submit" onClick={uploadAllMedia}><Upload size={14} /> Uploader tout</button>
              </div>
              <div className="media-upload-grid">
                {MEDIA_TYPES.filter(type => type.key !== 'photosVideos').map((type) => {
                  const TypeIcon = type.icon;
                  const files = mediaUploads[type.key];
                  return (
                    <div key={type.key} className="media-upload-card">
                      <div className="media-upload-header" style={{ borderColor: type.color }}>
                        <TypeIcon size={18} style={{ color: type.color }} />
                        <h4>{type.label}</h4>
                        <span className="upload-count">{files.length}</span>
                      </div>
                      <div className="media-upload-zone" onClick={() => fileInputRefs[type.key].current?.click()}>
                        <input type="file" ref={fileInputRefs[type.key]} multiple accept={type.accept} onChange={(e) => handleFileSelect(type.key, e)} style={{ display: 'none' }} />
                        <Upload size={20} style={{ color: type.color }} />
                        <p>Cliquer pour sélectionner</p>
                        <span className="upload-hint">{type.accept.replace(/,/g, ', ')}</span>
                      </div>
                      {files.length > 0 && (
                        <div className="upload-file-list">
                          {files.map((file, i) => (
                            <div key={i} className="upload-file-item">
                              <FileText size={14} style={{ color: type.color }} />
                              <span className="upload-file-name">{file.name}</span>
                              <span className="upload-file-size">{formatFileSize(file.size)}</span>
                              <button className="upload-file-remove" onClick={() => removeMediaFile(type.key, file.name)}><X size={12} /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── MEDIA TAB (Photos / Vidéos) ── */}
          {activeTab === 'media' && (
            <div className="media-module">
              <div className="module-header">
                <h2><Camera size={18} />Médias</h2>
                <p>{(mediaUploads['photosVideos'] || []).length} fichier(s) en attente</p>
                <button className="btn-submit" onClick={uploadAllMedia}><Upload size={14} /> Uploader tout</button>
              </div>
              <div className="media-upload-grid">
                {MEDIA_TYPES.filter(type => type.key === 'photosVideos').map((type) => {
                  const TypeIcon = type.icon;
                  const files = mediaUploads[type.key] || [];
                  return (
                    <div key={type.key} className="media-upload-card">
                      <div className="media-upload-header" style={{ borderColor: type.color }}>
                        <TypeIcon size={18} style={{ color: type.color }} />
                        <h4>{type.label}</h4>
                        <span className="upload-count">{files.length}</span>
                      </div>
                      <div className="media-upload-zone" onClick={() => fileInputRefs[type.key].current?.click()}>
                        <input type="file" ref={fileInputRefs[type.key]} multiple accept={type.accept} onChange={(e) => handleFileSelect(type.key, e)} style={{ display: 'none' }} />
                        <Upload size={20} style={{ color: type.color }} />
                        <p>Cliquer pour sélectionner</p>
                        <span className="upload-hint">{type.accept.replace(/,/g, ', ')}</span>
                      </div>
                      {files.length > 0 && (
                        <div className="upload-file-list">
                          {files.map((file, i) => (
                            <div key={i} className="upload-file-item">
                              <FileText size={14} style={{ color: type.color }} />
                              <span className="upload-file-name">{file.name}</span>
                              <span className="upload-file-size">{formatFileSize(file.size)}</span>
                              <button className="upload-file-remove" onClick={() => removeMediaFile(type.key, file.name)}><X size={12} /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}


          {/* ── PRESENCE TAB ── */}
          {activeTab === 'presence' && (
            <div className="presence-module">
              <div className="module-header">
                <h2><Users size={18} />Présence</h2>
                <p>{presenceList.filter(p => p.isPresent).length} présent(s) / {presenceList.filter(p => !p.isPresent).length} absent(s)</p>
              </div>

              {selectedPresence.length > 0 && (
                <div className="presence-bulk-actions">
                  <span><strong>{selectedPresence.length}</strong> sélectionné(s)</span>
                  <div className="bulk-btn-group">
                    <button className="bulk-btn" onClick={() => markSelectedAbsent('avec')}>Avec motif</button>
                    <button className="bulk-btn" onClick={() => markSelectedAbsent('sans')}>Sans motif</button>
                    <button className="bulk-btn present" onClick={() => { setPresenceList(prev => prev.map(p => selectedPresence.includes(p.id) ? { ...p, isPresent: true, motifType: null, motifText: '' } : p)); setSelectedPresence([]); showToast('Marqué présent', 'success'); }}>Marquer présent</button>
                    <button className="bulk-btn cancel" onClick={() => setSelectedPresence([])}><X size={14} /> Annuler</button>
                  </div>
                </div>
              )}

              <div className="presence-list">
                <div className="presence-row presence-header">
                  <div className="presence-checkbox">
                    <button className="checkbox-btn" onClick={toggleSelectAllPresence}>
                      {selectedPresence.length === presenceList.length ? <Check size={16} /> : selectedPresence.length > 0 ? <Check size={16} style={{ color: '#1e5a8b' }} /> : <div className="empty-check" />}
                    </button>
                  </div>
                  <div className="presence-name">Participant</div>
                  <div className="presence-status">Statut</div>
                  <div className="presence-motif">Motif</div>
                </div>
                {presenceList.map((p) => (
                  <div key={`${p._type}_${p.id}`} className={`presence-row ${!p.isPresent ? 'absent' : ''} ${selectedPresence.includes(`${p._type}_${p.id}`) ? 'selected' : ''}`}>
                    <div className="presence-checkbox">
                      <button className="checkbox-btn" onClick={() => toggleSelectPresence(`${p._type}_${p.id}`)}>
                        {selectedPresence.includes(`${p._type}_${p.id}`) ? <Check size={16} /> : <div className="empty-check" />}
                      </button>
                    </div>
                    <div className="presence-name">
                      <span className="presence-avatar">{p.name.charAt(0).toUpperCase()}</span>
                      <span>{p.name}</span>
                    </div>
                    <div className="presence-status">
                      <button
                        className={`presence-toggle ${p.isPresent ? 'present' : 'absent'}`}
                        onClick={() => togglePresence(p.id)}
                      >
                        {p.isPresent ? <><Check size={12} /> Présent</> : <><XCircle size={12} /> Absent</>}
                      </button>
                    </div>
                    <div className="presence-motif">
                      {!p.isPresent && (
                        <div className="motif-controls">
                          <div className="motif-type-toggle">
                            <button className={`motif-type-btn ${p.motifType === 'avec' ? 'active' : ''}`} onClick={() => updateMotifType(p.id, 'avec')}>Avec motif</button>
                            <button className={`motif-type-btn ${p.motifType === 'sans' ? 'active' : ''}`} onClick={() => updateMotifType(p.id, 'sans')}>Sans motif</button>
                          </div>
                          {p.motifType === 'avec' && (
                            <input
                              type="text"
                              className="motif-text-input"
                              placeholder="Préciser le motif..."
                              value={p.motifText}
                              onChange={(e) => updateMotifText(p.id, e.target.value)}
                            />
                          )}
                          {p.motifType === 'sans' && <span className="motif-sans-label">Sans motif</span>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── DISCUSSION POINTS TAB ── */}
          {activeTab === 'recommendations' && (
            <div className="recommendations-module">
              <div className="module-header">
                <div>
                  <h2><MessageSquare size={18} />Le déroulé de la réunion</h2>
                  <p className="subtitle">{points.length} point(s) enregistré(s)</p>
                </div>
                <div className="view-toggle">
                  <button className={`view-btn ${viewModePoints === 'chronological' ? 'active' : ''}`} onClick={() => setViewModePoints('chronological')} title="Vue chronologique"><ListTodo size={16} /></button>
                  <button className={`view-btn ${viewModePoints === 'grouped' ? 'active' : ''}`} onClick={() => setViewModePoints('grouped')} title="Vue groupée par intervenant"><Users size={16} /></button>
                </div>
              </div>

              {/* PART 1 - Speaker selector + input */}
              <div className="discussion-input-section">
                <div className="speaker-chips">
                  {allowedPeople.map((p) => {
                    const isSelected = selectedSpeaker?.id === p.id && selectedSpeaker?.type === p._type.toUpperCase();
                    return (
                      <button
                        key={`${p._type}_${p.id}`}
                        className={`speaker-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedSpeaker({ type: p._type.toUpperCase(), id: p.id, name: p.name });
                          textareaRef.current?.focus();
                        }}
                        title={p.name}
                      >
                        {p.name ? p.name.split(' ')[0] : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="discussion-form">
                  <select
                    className="form-control speaker-select"
                    value={selectedSpeaker ? `${selectedSpeaker.type.toLowerCase()}_${selectedSpeaker.id}` : ''}
                    onChange={(e) => {
                      if (!e.target.value) {
                        setSelectedSpeaker(null);
                        return;
                      }
                      const [typeStr, idStr] = e.target.value.split('_');
                      const p = allowedPeople.find(person => person._type === typeStr && person.id === Number(idStr));
                      if (p) {
                        setSelectedSpeaker({ type: p._type.toUpperCase(), id: p.id, name: p.name });
                      }
                    }}
                  >
                    <option value="">Sélectionner l'intervenant...</option>
                    {allowedPeople.map((p) => (
                      <option key={`sel_${p._type}_${p.id}`} value={`${p._type}_${p.id}`}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <div className="discussion-input-wrapper">
                    <textarea
                      ref={textareaRef}
                      placeholder="Saisir ce qui se dit..."
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      className="form-control discussion-textarea"
                      rows="2"
                    />
                    {hasControl && <button className="btn-submit" onClick={handleAddPoint}><Plus size={16} /> Ajouter</button>}
                  </div>
                </div>
              </div>

              {/* PART 2 & 3 - Feed or Grouped */}
              <div className="discussion-feed-container">
                {viewModePoints === 'chronological' ? (
                  <div className="discussion-chronological">
                    {points.length > 0 ? points.map((point, index) => {
                      // Group consecutive points by same speaker
                      const isSameSpeakerAsPrev = index > 0 && points[index - 1].speakerId === point.speakerId && points[index - 1].speakerType === point.speakerType;

                      return (
                        <div key={point.id} className={`discussion-point ${isSameSpeakerAsPrev ? 'consecutive' : ''}`}>
                          {!isSameSpeakerAsPrev && (
                            <div className="point-speaker-header">
                              <span className="point-speaker-name">{point.speakerName}</span>
                              <span className="point-time">{new Date(point.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          )}
                          <div className="point-content-box">
                            {point.content}
                          </div>
                        </div>
                      );
                    }) : (
                      <div className="empty-state"><MessageSquare size={24} className="empty-state-icon" /><p>Aucun point de discussion</p></div>
                    )}
                  </div>
                ) : (
                  <div className="discussion-grouped">
                    {groupedBySpeaker.length > 0 ? groupedBySpeaker.map((group, idx) => (
                      <div key={idx} className="speaker-group-card">
                        <div className="speaker-group-header">
                          <Users size={14} />
                          <h3>{group.speakerName}</h3>
                          <span className="point-count-badge">{group.points.length}</span>
                        </div>
                        <div className="speaker-group-points">
                          {group.points.map(point => (
                            <div key={point.id} className="grouped-point-item">
                              <span className="grouped-point-time">{new Date(point.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                              <div className="grouped-point-content">{point.content}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )) : (
                      <div className="empty-state"><MessageSquare size={24} className="empty-state-icon" /><p>Aucun point de discussion</p></div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Previous Meeting Drawer */}
      {prevMeetingDrawerOpen && dependencyMeeting && (
        <div className="drawer-overlay" onClick={() => setPrevMeetingDrawerOpen(false)}>
          <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div className="drawer-title"><BookOpen size={20} /><h2>Réunion précédente</h2></div>
              <button className="drawer-close-btn" onClick={() => setPrevMeetingDrawerOpen(false)}><X size={20} /></button>
            </div>
            <div className="drawer-body">
              <div className="dependency-body">
                <div className="dependency-field"><span className="dependency-label">Objectif</span><span className="dependency-value dependency-objective">{dependencyMeeting.objective || '—'}</span></div>
                {dependencyMeeting.objet && <div className="dependency-field"><span className="dependency-label">Objet</span><span className="dependency-value">{dependencyMeeting.objet}</span></div>}
                {dependencyMeeting.description && <div className="dependency-field"><span className="dependency-label">Description</span><span className="dependency-value">{dependencyMeeting.description}</span></div>}
                <div className="dependency-row">
                  <div className="dependency-field"><span className="dependency-label">Date</span><span className="dependency-value">{dependencyMeeting.date || '—'}</span></div>
                  <div className="dependency-field"><span className="dependency-label">Type</span><span className="dependency-value">{dependencyMeeting.type || '—'}</span></div>
                </div>
                {dependencyMeeting.rapporteur && <div className="dependency-field"><span className="dependency-label">Rapporteur</span><span className="dependency-value">{dependencyMeeting.rapporteur}</span></div>}
                {dependencyMeeting.presidente && <div className="dependency-field"><span className="dependency-label">Présidente</span><span className="dependency-value">{dependencyMeeting.presidente}</span></div>}
                {dependencyMeeting.tasks && dependencyMeeting.tasks.length > 0 && (
                  <div className="dependency-field">
                    <span className="dependency-label">Actions ({dependencyMeeting.tasks.length})</span>
                    <ul className="dependency-task-list">
                      {dependencyMeeting.tasks.map((t, idx) => (
                        <li key={idx} className={`dependency-task-item ${t.status === 'COMPLETED' ? 'completed' : ''}`}>
                          <label className="dependency-task-label">
                            <input type="checkbox" checked={t.status === 'COMPLETED'} onChange={() => {
                              // On peut permettre de basculer le statut d'une tâche précédente
                              // Pour l'exemple, on ne fait rien ou on pourrait appeler une API
                              showToast('Modification non persistée pour les réunions passées', 'info');
                            }} className="dependency-task-checkbox" />
                            <span className="dependency-task-title">{t.title}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Satisfaction survey handled inline above for Rapporteur */}
    </div>
  );
}

// Helper pour formater la taille des fichiers
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}