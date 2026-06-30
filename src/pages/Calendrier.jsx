import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight as ChevronRightIcon, 
  MapPin, CheckCircle2, Clock, Activity, XCircle, AlertCircle, Database
} from 'lucide-react';
import './Calendrier.css';
import { apiGet } from '../api.js';

// ─── Helpers ───
const parseDate = (dateStr) => new Date(dateStr + 'T00:00:00');
const getMonthYear = (date) => date.toLocaleString('fr', { month: 'long', year: 'numeric' });
const getWeekDays = () => ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const STATUS_META = {
  SCHEDULED: { label: 'Programmée', color: '#3b82f6', bg: '#dbeafe', icon: CalendarIcon },
  PLANNED: { label: 'Planifiée', color: '#10b981', bg: '#dcfce7', icon: CheckCircle2 },
  CONFIRMED: { label: 'Confirmée', color: '#8b5cf6', bg: '#f3e8ff', icon: CheckCircle2 },
  PENDING: { label: 'En attente', color: '#f59e0b', bg: '#fef3c7', icon: Clock },
  IN_PROGRESS: { label: 'En cours', color: '#06b6d4', bg: '#cffafe', icon: Activity },
  COMPLETED: { label: 'Terminée', color: '#10b981', bg: '#dcfce7', icon: CheckCircle2 },
  CANCELLED: { label: 'Annulée', color: '#ef4444', bg: '#fee2e2', icon: XCircle },
  POSTPONED: { label: 'Reportée', color: '#f97316', bg: '#ffedd5', icon: AlertCircle },
};

const formatTime = (timeInput) => {
  if (!timeInput) return 'Non défini';
  if (Array.isArray(timeInput)) {
    const [hour, minute] = timeInput;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
  if (typeof timeInput === 'object' && timeInput.hour !== undefined) {
    return `${String(timeInput.hour).padStart(2, '0')}:${String(timeInput.minute).padStart(2, '0')}`;
  }
  return String(timeInput).substring(0, 5);
};

const TYPE_COLORS = {
  PREINSTRUCTION: '#3b82f6', INFORMATION_ORIENTATION: '#10b981',
  SENSIBILISATION: '#f59e0b', CONCERTATION: '#8b5cf6',
  COORDINATION: '#14b8a6', SUIVI_COORDINATION: '#3b82f6',
  PLANIFICATION: '#f59e0b', VALIDATION: '#8b5cf6',
  STRATEGIC: '#ef4444', FINANCIAL: '#14b8a6',
  PROJECT: '#3b82f6', SECURITY: '#ef4444',
  GENERAL_ASSEMBLY: '#8b5cf6', COMITE_DE_PILOTAGE: '#ef4444',
};

const generateCalendarDays = (year, month) => {
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) days.push({ day: prevMonthDays - i, other: true });
  for (let i = 1; i <= daysInMonth; i++) days.push({ day: i, other: false });
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) days.push({ day: i, other: true });
  return days;
};

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.PLANNED;
  const Icon = meta.icon;
  return (
    <span className="cal-status-badge" style={{ background: meta.bg, color: meta.color }}>
      <Icon size={12} />
      {meta.label}
    </span>
  );
};

export default function Calendrier() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [meetings, setMeetings] = useState([]);
  
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const calendarDays = useMemo(() => generateCalendarDays(currentYear, currentMonth), [currentYear, currentMonth]);

  useEffect(() => {
    const fetchMeetings = async () => {
      try {
        setLoading(true);
        const meetingsRes = await apiGet('/api/meetings');
        const meetingsRaw = await meetingsRes.json();
        const meetingsList = meetingsRaw.map(item => ({ ...item.data, id: item.data.id }));
        setMeetings(meetingsList);
        setLoading(false);
      } catch (err) {
        console.error('Calendar fetch error:', err);
        setError(err.message || 'Erreur de chargement');
        setLoading(false);
      }
    };
    fetchMeetings();
  }, []);

  const handleDayClick = (dateStr) => {
    setSelectedDateStr(dateStr);
  };

  const selectedDayMeetings = useMemo(() => {
    if (!selectedDateStr) return [];
    return meetings.filter(m => m.date === selectedDateStr).sort((a, b) => {
      const timeA = formatTime(a.startTime);
      const timeB = formatTime(b.startTime);
      return timeA.localeCompare(timeB);
    });
  }, [meetings, selectedDateStr]);

  if (loading) return (
    <div className="cal-loading">
      <Database size={48} className="cal-loading-icon" />
      <p>Chargement du calendrier...</p>
    </div>
  );
  
  if (error) return (
    <div className="cal-error">
      <AlertCircle size={48} />
      <p>Erreur : {error}</p>
      <button onClick={() => window.location.reload()}>Réessayer</button>
    </div>
  );

  // Format selected date nicely
  const selectedDateObj = selectedDateStr ? new Date(selectedDateStr + 'T00:00:00') : null;
  const selectedDateFormatted = selectedDateObj ? selectedDateObj.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '';

  return (
    <div className="cal-page-container">
      <div className="cal-main-content">
        <div className="cal-card">
          <div className="cal-card-header">
            <div className="cal-card-header-left">
              <CalendarIcon size={24} />
              <h2>Calendrier des Réunions</h2>
            </div>
            <div className="cal-nav-controls">
              <button className="cal-nav-btn" onClick={() => setCurrentDate(new Date(currentYear, currentMonth - 1, 1))}>
                <ChevronLeft size={16} />
              </button>
              <span className="cal-month-year">{getMonthYear(currentDate)}</span>
              <button className="cal-nav-btn" onClick={() => setCurrentDate(new Date(currentYear, currentMonth + 1, 1))}>
                <ChevronRightIcon size={16} />
              </button>
            </div>
          </div>
          
          <div className="cal-grid-wrapper">
            <div className="cal-grid">
              {getWeekDays().map(d => <div key={d} className="cal-day-header">{d}</div>)}
              {calendarDays.map((d, i) => {
                let hasEvent = false;
                let dayMeetings = [];
                let dateStr = '';
                
                if (!d.other) {
                  const dateObj = new Date(currentYear, currentMonth, d.day);
                  // Ensure local time is formatted as YYYY-MM-DD correctly
                  const tzOffset = dateObj.getTimezoneOffset() * 60000;
                  const localISOTime = (new Date(dateObj - tzOffset)).toISOString().slice(0, -1);
                  dateStr = localISOTime.split('T')[0];
                  
                  dayMeetings = meetings.filter(m => m.date === dateStr);
                  if (dayMeetings.length > 0) { 
                    hasEvent = true; 
                  }
                }
                
                const isToday = !d.other && d.day === now.getDate() && currentMonth === now.getMonth() && currentYear === now.getFullYear();
                const isSelected = dateStr === selectedDateStr;

                return (
                  <div
                    key={i}
                    className={`cal-day-cell ${d.other ? 'other-month' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => { if (!d.other && dateStr) handleDayClick(dateStr); }}
                  >
                    <div className="cal-day-number">{d.day}</div>
                    
                    {hasEvent && (
                      <div className="cal-day-events">
                        {dayMeetings.slice(0, 3).map((m, idx) => {
                          const eventColor = TYPE_COLORS[m.type] || '#3b82f6';
                          return (
                            <div key={idx} className="cal-day-event-dot" style={{ background: eventColor }} title={m.objet || m.objective} />
                          );
                        })}
                        {dayMeetings.length > 3 && (
                          <div className="cal-day-event-more">+{dayMeetings.length - 3}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            
            <div className="cal-legend">
              {Object.entries(TYPE_COLORS).slice(0, 5).map(([type, color]) => (
                <div key={type} className="cal-legend-item">
                  <span className="cal-legend-dot" style={{ background: color }} />
                  <span>{type.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="cal-details-panel">
          <div className="cal-details-header">
            <h3>Réunions du {selectedDateFormatted}</h3>
            <span className="cal-details-count">
              {selectedDayMeetings.length} {selectedDayMeetings.length > 1 ? 'réunions' : 'réunion'}
            </span>
          </div>
          
          <div className="cal-details-list">
            {selectedDayMeetings.length === 0 ? (
              <div className="cal-empty-state">
                <CalendarIcon size={48} className="cal-empty-icon" />
                <p>Aucune réunion prévue à cette date.</p>
              </div>
            ) : (
              selectedDayMeetings.map((meeting) => (
                <div key={meeting.id} className="cal-meeting-card" style={{ borderLeftColor: TYPE_COLORS[meeting.type] || '#3b82f6' }}>
                  <div className="cal-meeting-time">
                    <Clock size={14} />
                    <span>{formatTime(meeting.startTime)}</span>
                    {meeting.plannedDurationMinutes && <span className="cal-meeting-duration">({meeting.plannedDurationMinutes} min)</span>}
                  </div>
                  <h4 className="cal-meeting-title">{meeting.objet || meeting.objective || 'Sans objet'}</h4>
                  <div className="cal-meeting-info">
                    <span className="cal-meeting-type" style={{ color: TYPE_COLORS[meeting.type] || '#6b7280', background: (TYPE_COLORS[meeting.type] || '#6b7280') + '20' }}>
                      {meeting.type || 'Autre'}
                    </span>
                    <span className="cal-meeting-room">
                      <MapPin size={12} /> {meeting.room || 'Non spécifiée'}
                    </span>
                  </div>
                  <div className="cal-meeting-footer">
                    <StatusBadge status={meeting.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
