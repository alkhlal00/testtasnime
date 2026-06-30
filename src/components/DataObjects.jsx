import {
  Search, Calendar, Clock, MapPin, Users, Plus, Filter,
  ChevronDown, Search as SearchIcon,
  ListOrdered, Trash, Play, RotateCcw, CheckCircle, XCircle,
  Pause, Info, LayoutGrid, List, Loader2, AlertTriangle,
  FileText, Bookmark, UserPlus, Save, Upload, Image, X,
  CheckSquare, ChevronRight, Eye, Edit, Trash2, LogIn, Lock
} from 'lucide-react'

export const getAvailableActions = (status) => {
  const actions = {
    SCHEDULED: [
      { label: 'Démarrer', action: 'start', icon: Play, color: '#2563eb' },
      { label: 'Reporter', action: 'postpone', icon: Pause, color: '#f59e0b' },
      { label: 'Annuler', action: 'cancel', icon: XCircle, color: '#dc2626' },
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' },
      { label: 'Modifier', action: 'edit', icon: Edit, color: '#374151' },
      { label: 'Supprimer', action: 'delete', icon: Trash2, color: '#dc2626' }
    ],
    PLANNED: [
      { label: 'Démarrer', action: 'start', icon: Play, color: '#2563eb' },
      { label: 'Reporter', action: 'postpone', icon: Pause, color: '#f59e0b' },
      { label: 'Annuler', action: 'cancel', icon: XCircle, color: '#dc2626' },
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' },
      { label: 'Modifier', action: 'edit', icon: Edit, color: '#374151' },
      { label: 'Supprimer', action: 'delete', icon: Trash2, color: '#dc2626' }
    ],
    IN_PROGRESS: [
      { label: 'Terminer', action: 'complete', icon: CheckCircle, color: '#16a34a' },
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' }
    ],
    POSTPONED: [
      { label: 'Replanifier', action: 'replan', icon: RotateCcw, color: '#2563eb' },
      { label: 'Annuler', action: 'cancel', icon: XCircle, color: '#dc2626' },
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' },
      { label: 'Modifier', action: 'edit', icon: Edit, color: '#374151' },
      { label: 'Supprimer', action: 'delete', icon: Trash2, color: '#dc2626' }
    ],
    COMPLETED: [
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' },
      { label: 'Supprimer', action: 'delete', icon: Trash2, color: '#dc2626' }
    ],
    CANCELLED: [
      { label: 'Replanifier', action: 'replan', icon: RotateCcw, color: '#2563eb' },
      { label: 'Voir détails', action: 'details', icon: Info, color: '#6b7280' },
      { label: 'Supprimer', action: 'delete', icon: Trash2, color: '#dc2626' }
    ]
  };
  return actions[status] || actions.SCHEDULED;
};


export const STATUS_TYPES = {
  CANCELLED: { label: 'Annulée', class: 'status-cancelled', color: '#dc2626', icon: XCircle },
  COMPLETED: { label: 'Terminée', class: 'status-completed', color: '#16a34a', icon: CheckCircle },
  IN_PROGRESS: { label: 'En cours', class: 'status-in-progress', color: '#2563eb', icon: Play },
  POSTPONED: { label: 'Reportée', class: 'status-postponed', color: '#f59e0b', icon: Pause },
  SCHEDULED: { label: 'Planifiée', class: 'status-scheduled', color: '#7c3aed', icon: Calendar },
  PLANNED: { label: 'Planifiée', class: 'status-scheduled', color: '#7c3aed', icon: Calendar }
}

export const API_MEETING_TYPES = [
  'PREINSTRUCTION', 'INFORMATION_ORIENTATION', 'SENSIBILISATION', 'CONCERTATION',
  'COORDINATION', 'SUIVI_COORDINATION', 'PLANIFICATION', 'VALIDATION',
  'STRATEGIC', 'FINANCIAL', 'PROJECT', 'SECURITY', 'GENERAL_ASSEMBLY', 'COMITE_DE_PILOTAGE'
]

export const MEETING_TYPE_LABELS = {
  PREINSTRUCTION: 'préinstruction',
  INFORMATION_ORIENTATION: "information et d'orientation",
  SENSIBILISATION: 'sensibilisation',
  CONCERTATION: 'concertation',
  COORDINATION: 'coordination',
  SUIVI_COORDINATION: 'suivi et coordination',
  PLANIFICATION: 'planification',
  VALIDATION: 'validation',
  STRATEGIC: 'stratégique',
  FINANCIAL: 'financière',
  PROJECT: 'projet',
  SECURITY: 'sécurité',
  GENERAL_ASSEMBLY: 'assemblée générale',
  COMITE_DE_PILOTAGE: 'comité de pilotage'
}

export const ROOMS = [
  'Salle de réunion "Cabinet"',
  'Salle de réunion "Secrétariat Général"',
  'Salle de réunion "Secrétaire Général"',
  'Salle de réunion "Hall"',
  'Salle de conférences',
  'Salle de réunion "Chef DAI"',
]

export const COMMUNES_LIST = [
  "Agadir", "Casablanca", "Rabat", "Marrakech",
  "Fès", "Tanger", "Meknès", "Oujda", "Settat", "Ben Ahmed", "Bouskoura"
]

export const PRESIDENT_OPTIONS = [
  { value: '', label: '-- Sélectionner --' },
  { value: 'Le gouverneur', label: 'Le gouverneur' },
  { value: 'Le secrétaire général', label: 'Le secrétaire général' },
  { value: 'Le chef de la division des affaires intérieures', label: 'Le chef de la division des affaires intérieures' }
]

export const typeColors = {
  'PREINSTRUCTION': '#2563eb', 'INFORMATION_ORIENTATION': '#f59e0b',
  'SENSIBILISATION': '#14b8a6', 'CONCERTATION': '#7c3aed',
  'COORDINATION': '#16a34a', 'SUIVI_COORDINATION': '#2563eb',
  'PLANIFICATION': '#f59e0b', 'VALIDATION': '#7c3aed',
  'STRATEGIC': '#7c3aed', 'FINANCIAL': '#14b8a6',
  'PROJECT': '#2563eb', 'SECURITY': '#dc2626', 'GENERAL_ASSEMBLY': '#6b7280'
}

export const ACTION_CONFIRM_CONFIG = {
  start: {
    title: 'Démarrer la réunion',
    message: (m) => `Voulez-vous démarrer la réunion "${m.title || m.objective}" ? Cette action la passera en statut "En cours".`,
    confirmLabel: 'Démarrer',
    cancelLabel: 'Annuler',
    confirmColor: '#2563eb',
    icon: Play
  },
  postpone: {
    title: 'Reporter la réunion',
    message: (m) => `Voulez-vous reporter la réunion "${m.title || m.objective}" ? Elle passera en statut "Reportée".`,
    confirmLabel: 'Reporter',
    cancelLabel: 'Annuler',
    confirmColor: '#f59e0b',
    icon: Pause
  },
  cancel: {
    title: 'Annuler la réunion',
    message: (m) => `Êtes-vous sûr de vouloir annuler la réunion "${m.title || m.objective}" ? Cette action est irréversible.`,
    confirmLabel: 'Annuler',
    cancelLabel: 'Retour',
    confirmColor: '#dc2626',
    icon: XCircle
  },
  delete: {
    title: 'Supprimer la réunion',
    message: (m) => `Êtes-vous sûr de vouloir supprimer la réunion "${m.title || m.objective}" ? Cette action est irréversible et supprimera toutes les données associées.`,
    confirmLabel: 'Supprimer',
    cancelLabel: 'Retour',
    confirmColor: '#dc2626',
    icon: Trash2
  },
  complete: {
    title: 'Terminer la réunion',
    message: (m) => `Voulez-vous marquer la réunion "${m.title || m.objective}" comme terminée ?`,
    confirmLabel: 'Terminer',
    cancelLabel: 'Annuler',
    confirmColor: '#16a34a',
    icon: CheckCircle
  },
  replan: {
    title: 'Replanifier la réunion',
    message: (m) => `Voulez-vous replanifier la réunion "${m.title || m.objective}" ? Vous pourrez modifier la date et l'heure.`,
    confirmLabel: 'Replanifier',
    cancelLabel: 'Annuler',
    confirmColor: '#2563eb',
    icon: RotateCcw
  }
};

