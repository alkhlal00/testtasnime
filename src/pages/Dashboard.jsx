import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck, Users, FileText, ClipboardList, Bell, MapPin,
  ChevronRight, Download, ChevronLeft, Clock, TrendingUp,
  Activity, Database, BarChart3, PieChart, FolderOpen,
  CheckCircle2, AlertCircle, XCircle, Timer, Layers,
  ChevronRight as ChevronRightIcon, Search, Filter,
  MoreHorizontal, ArrowUpRight, ArrowDownRight,
  CalendarDays, Eye
} from 'lucide-react';
import './Dashboard.css';
import { apiGet } from '../api.js';

// ─── Helpers ───
const parseDate = (dateStr) => new Date(dateStr + 'T00:00:00');
const formatDate = (dateStr) => {
  const d = parseDate(dateStr);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};
const getDayMonth = (dateStr) => {
  const d = parseDate(dateStr);
  return { day: d.getDate(), month: d.toLocaleString('fr', { month: 'long' }) };
};
const getMonthYear = (date) => date.toLocaleString('fr', { month: 'long', year: 'numeric' });
const getWeekDays = () => ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const STATUS_META = {
  SCHEDULED: { label: 'Programmée', color: '#3b82f6', bg: '#dbeafe', icon: CalendarCheck },
  PLANNED: { label: 'Planifiée', color: '#10b981', bg: '#dcfce7', icon: CheckCircle2 },
  CONFIRMED: { label: 'Confirmée', color: '#8b5cf6', bg: '#f3e8ff', icon: CheckCircle2 },
  PENDING: { label: 'En attente', color: '#f59e0b', bg: '#fef3c7', icon: Clock },
  IN_PROGRESS: { label: 'En cours', color: '#06b6d4', bg: '#cffafe', icon: Activity },
  // COMPLETED: { label: 'Terminée', color: '#10b981', bg: '#dcfce7', icon: CheckCircle2 },
  CANCELLED: { label: 'Annulée', color: '#ef4444', bg: '#fee2e2', icon: XCircle },
  POSTPONED: { label: 'Reportée', color: '#f97316', bg: '#ffedd5', icon: AlertCircle },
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

// ─── Sub-Components ───

const KPICard = ({ icon: Icon, color, value, label, sublabel, trend, trendValue, delay, onClick }) => (
  <div className="db-kpi-card" style={{ animationDelay: `${delay}ms`, cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}>
    <div className="db-kpi-header">
      <div className={`db-kpi-icon ${color}`}>
        <Icon size={22} strokeWidth={2} />
      </div>
      {trend && (
        <span className={`db-kpi-trend ${trend}`}>
          {trend === 'up' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {trendValue}
        </span>
      )}
    </div>
    <div className="db-kpi-value">{value}</div>
    <div className="db-kpi-label">{label}</div>
    {sublabel && <div className="db-kpi-sublabel">{sublabel}</div>}
  </div>
);

const StatusBadge = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.PLANNED;
  return (
    <span className="db-status-badge" style={{ background: meta.bg, color: meta.color }}>
      <meta.icon size={12} />
      {meta.label}
    </span>
  );
};

const MiniBarChart = ({ data, color = '#3b82f6' }) => {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="db-mini-bar-chart">
      {data.map((d, i) => (
        <div key={i} className="db-mini-bar-wrap">
          <div
            className="db-mini-bar"
            style={{
              height: `${(d.value / max) * 100}%`,
              background: color,
              animationDelay: `${i * 80}ms`
            }}
          />
          <span className="db-mini-bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

const DonutChart = ({ data, size = 140, strokeWidth = 14 }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="db-donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="db-donut-svg">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e5e7eb" strokeWidth={strokeWidth} />
        {data.map((d, i) => {
          const pct = total > 0 ? d.value / total : 0;
          const dash = pct * circumference;
          const offset = -cumulative;
          cumulative += dash;
          return (
            <circle
              key={i}
              cx={size / 2} cy={size / 2} r={radius}
              fill="none" stroke={d.color} strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="db-donut-segment"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          );
        })}
        <text x={size / 2} y={size / 2 - 6} textAnchor="middle" className="db-donut-total">{total}</text>
        <text x={size / 2} y={size / 2 + 12} textAnchor="middle" className="db-donut-label">Total</text>
      </svg>
    </div>
  );
};

const DataTable = ({ columns, data, emptyText = 'Aucune donnée' }) => (
  <div className="db-table-wrap">
    <table className="db-table">
      <thead>
        <tr>
          {columns.map((c, i) => <th key={i} style={c.width ? { width: c.width } : {}}>{c.header}</th>)}
        </tr>
      </thead>
      <tbody>
        {data.length === 0 ? (
          <tr><td colSpan={columns.length} className="db-table-empty">{emptyText}</td></tr>
        ) : (
          data.map((row, ri) => (
            <tr key={ri} className="db-table-row">
              {columns.map((c, ci) => (
                <td key={ci} className={c.className || ''}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

// ─── Upcoming Meetings Card ───
const UpcomingMeetingsCard = ({ meetings, delay }) => {
  const upcoming = useMemo(() => {
    const now = new Date();
    return meetings
      .filter(m => {
        const d = parseDate(m.date);
        return d >= now && m.status !== 'COMPLETED' && m.status !== 'CANCELLED';
      })
      .sort((a, b) => parseDate(a.date) - parseDate(b.date))
      .slice(0, 5);
  }, [meetings]);

  return (
    <div className="db-kpi-card db-upcoming-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="db-kpi-header">
        <div className="db-kpi-icon orange">
          <CalendarDays size={22} strokeWidth={2} />
        </div>
        {/* <Link to="/reunions" className="db-see-all-link">
          <Eye size={14} /> Voir tout
        </Link> */}
      </div>
      <div className="db-kpi-value">{upcoming.length}</div>
      <div className="db-kpi-label">Réunions à venir</div>
      <div className="db-upcoming-list">
        {upcoming.length === 0 && (
          <div className="db-upcoming-empty">Aucune réunion à venir</div>

        )}
      </div>
    </div>
  );
};

// ─── Main Component ───
export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [users, setUsers] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [meetingInvites, setMeetingInvites] = useState({});
  const [meetingDocuments, setMeetingDocuments] = useState({});
  const [meetingTasks, setMeetingTasks] = useState({});
  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');

  // Tooltip state
  const [tooltip, setTooltip] = useState({ visible: false, x: 0, y: 0, meetings: [] });

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const calendarDays = useMemo(() => generateCalendarDays(currentYear, currentMonth), [currentYear, currentMonth]);
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [meetingsRes, usersRes, participantsRes] = await Promise.all([
          apiGet('/api/meetings'),
          apiGet('/api/users'),
          apiGet('/api/participants'),
        ]);

        const meetingsRaw = await meetingsRes.json();
        const usersData = await usersRes.json();
        const participantsData = await participantsRes.json();

        const meetingsList = meetingsRaw.map(item => ({ ...item.data, id: item.data.id }));
        const participantsFlat = Object.values(participantsData).flat();

        setMeetings(meetingsList);
        setUsers(usersData);
        setParticipants(participantsFlat);

        const recentMeetings = meetingsList.slice(0, 5);
        const [invitesResults, docsResults, tasksResults] = await Promise.all([
          Promise.all(recentMeetings.map(m => apiGet(`/api/meetings/${m.id}/invites`).then(r => r.json().catch(() => null)))),
          Promise.all(recentMeetings.map(m => apiGet(`/api/meetings/${m.id}/documents`).then(r => r.json().catch(() => null)))),
          Promise.all(recentMeetings.map(m => apiGet(`/api/meetings/${m.id}/tasks`).then(r => r.json().catch(() => null)))),
        ]);

        const invitesMap = {}, docsMap = {}, tasksMap = {};
        recentMeetings.forEach((m, i) => {
          invitesMap[m.id] = invitesResults[i] || { invitedUsers: [], invitedParticipants: [] };
          docsMap[m.id] = docsResults[i] ? docsResults[i].length : 0;
          tasksMap[m.id] = tasksResults[i] || [];
        });
        setMeetingInvites(invitesMap);
        setMeetingDocuments(docsMap);
        setMeetingTasks(tasksMap);
        setLoading(false);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
        setError(err.message || 'Erreur de chargement');
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // ─── Computed Statistics ───
  const stats = useMemo(() => {
    const totalMeetings = meetings.length;
    const byStatus = meetings.reduce((acc, m) => { acc[m.status] = (acc[m.status] || 0) + 1; return acc; }, {});
    const byType = meetings.reduce((acc, m) => { acc[m.type || 'Autre'] = (acc[m.type || 'Autre'] || 0) + 1; return acc; }, {});
    const todayMeetings = meetings.filter(m => m.date === todayStr);
    const tbdMeetings = meetings.filter(m => !m.date);
    const upcoming = meetings.filter(m => {
      const d = parseDate(m.date);
      const diff = Math.ceil((d - now) / (1000 * 60 * 60 * 24));
      return diff >= 0 && diff <= 7 && m.status !== 'COMPLETED' && m.status !== 'CANCELLED';
    });
    const inProgress = meetings.filter(m => m.status === 'IN_PROGRESS');
    const completed = meetings.filter(m => m.status === 'COMPLETED');

    const currentMonthMeetings = meetings.filter(m => {
      const d = parseDate(m.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });

    let participationRate = 0;
    const inviteMeetings = Object.keys(meetingInvites).filter(id => meetingInvites[id]);
    if (inviteMeetings.length > 0) {
      let totalInvites = 0, totalPresent = 0;
      inviteMeetings.forEach(id => {
        const inv = meetingInvites[id];
        const users = inv.invitedUsers || [];
        const parts = inv.invitedParticipants || [];
        totalInvites += users.length + parts.length;
        totalPresent += users.filter(u => u.present).length + parts.filter(p => p.present).length;
      });
      participationRate = totalInvites > 0 ? Math.round((totalPresent / totalInvites) * 100) : 0;
    }

    const totalDocuments = Object.values(meetingDocuments).reduce((s, c) => s + c, 0);
    const allTasks = Object.values(meetingTasks).flat();
    const tasksInProgress = allTasks.filter(t => t.status !== 'COMPLETED' && t.status !== 'CANCELLED').length;
    const tasksCompleted = allTasks.filter(t => t.status === 'COMPLETED').length;
    const tasksOverdue = allTasks.filter(t => {
      if (!t.dueDate || t.status === 'COMPLETED') return false;
      return parseDate(t.dueDate) < now;
    }).length;

    const monthsData = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('fr', { month: 'short' });
      const count = meetings.filter(m => {
        const md = parseDate(m.date);
        return md.getMonth() === d.getMonth() && md.getFullYear() === d.getFullYear();
      }).length;
      monthsData.push({ label, value: count });
    }

    const roomCounts = meetings.reduce((acc, m) => { acc[m.room || 'Non spécifié'] = (acc[m.room || 'Non spécifié'] || 0) + 1; return acc; }, {});
    const topRooms = Object.entries(roomCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    const typeData = Object.entries(byType).map(([label, value]) => ({
      label, value, color: TYPE_COLORS[label] || '#6b7280'
    }));

    const statusData = Object.entries(byStatus).map(([label, value]) => ({
      label: (STATUS_META[label] || STATUS_META.PLANNED).label,
      value,
      color: (STATUS_META[label] || STATUS_META.PLANNED).color
    }));

    return {
      totalMeetings, byStatus, byType, todayMeetings, tbdMeetings, upcoming, inProgress,
      completed, currentMonthMeetings, participationRate,
      totalDocuments, tasksInProgress, tasksCompleted, tasksOverdue,
      monthsData, topRooms, typeData, statusData
    };
  }, [meetings, meetingInvites, meetingDocuments, meetingTasks]);

  // ─── Filtered meetings for table ───
  const filteredMeetings = useMemo(() => {
    let list = [...meetings];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(m =>
        (m.objet || m.objective || '').toLowerCase().includes(q) ||
        (m.room || '').toLowerCase().includes(q) ||
        (m.type || '').toLowerCase().includes(q)
      );
    }
    if (activeTab === 'today') return list.filter(m => m.date === todayStr);
    if (activeTab === 'upcoming') {
      return list.filter(m => {
        const d = parseDate(m.date);
        return d >= now && m.status !== 'COMPLETED' && m.status !== 'CANCELLED';
      }).sort((a, b) => parseDate(a.date) - parseDate(b.date));
    }
    if (activeTab === 'inprogress') return list.filter(m => m.status === 'IN_PROGRESS');
    if (activeTab === 'completed') return list.filter(m => m.status === 'COMPLETED');
    return list.slice(0, 10);
  }, [meetings, searchQuery, activeTab]);

  // ─── Calendar handlers ───
  const handleDayHover = useCallback((e, dateStr) => {
    const meetingsOnDay = meetings.filter(m => m.date === dateStr);
    if (meetingsOnDay.length === 0) { setTooltip(t => ({ ...t, visible: false })); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      visible: true,
      x: rect.left + rect.width / 2,
      y: rect.bottom + 8,
      meetings: meetingsOnDay
    });
  }, [meetings]);

  const handleDayLeave = useCallback(() => setTooltip(t => ({ ...t, visible: false })), []);

  // ─── Render Loading / Error ───
  if (loading) return (
    <div className="db-loading">
      <Database size={48} className="db-loading-icon" />
      <p>Chargement du tableau de bord...</p>
    </div>
  );
  if (error) return (
    <div className="db-error">
      <AlertCircle size={48} />
      <p>Erreur : {error}</p>
      <button onClick={() => window.location.reload()}>Réessayer</button>
    </div>
  );

  return (
    <div className="db-dashboard">
      {/* ─── KPI Cards ─── */}
      <div className="db-kpi-grid">
        <KPICard icon={CalendarCheck} color="blue" value={stats.totalMeetings} label="Total Réunions"
          sublabel={`${stats.todayMeetings.length} aujourd'hui`} trend="up" trendValue="12%" delay={0} />
        <KPICard icon={Activity} color="cyan" value={stats.inProgress.length} label="En Cours"
          sublabel={`${stats.upcoming.length} cette semaine`} trend="up" trendValue="8%" delay={100} />

        <KPICard icon={AlertCircle} color="orange" value={stats.tbdMeetings.length} label="À Programmer"
          sublabel="En attente de date" delay={250} />
        <KPICard icon={ClipboardList} color="purple" value={stats.tasksInProgress} label="Tâches Actives"
          sublabel={`${stats.tasksOverdue} en retard`} trend="down" trendValue="3%" delay={300} />
        <KPICard icon={FileText} color="orange" value={stats.totalDocuments} label="Documents"
          sublabel="Fichiers attachés" delay={400} />
        <UpcomingMeetingsCard meetings={meetings} delay={500} />
      </div>

      {/* ─── Main Grid ─── */}
      <div className="db-main-grid">
        {/* Left: Meetings Table */}
        <div className="db-card db-card-large">
          <div className="db-card-header">
            <div className="db-card-header-left">
              <Layers size={18} />
              <h3>Réunions</h3>
            </div>
            <div className="db-tabs">
              {[
                { key: 'overview', label: 'Vue d\'ensemble' },
                { key: 'today', label: 'Aujourd\'hui' },
                { key: 'upcoming', label: 'À venir' },
                { key: 'inprogress', label: 'En cours' },
                { key: 'completed', label: 'Terminées' },
              ].map(tab => (
                <button
                  key={tab.key}
                  className={`db-tab ${activeTab === tab.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="db-card-body">
            <DataTable
              columns={[
                {
                  header: 'Date', key: 'date', width: '100px', render: (row) => (
                    <div className="db-date-cell">
                      <span className="db-date-day">{parseDate(row.date).getDate()}</span>
                      <span className="db-date-month">{parseDate(row.date).toLocaleString('fr', { month: 'short' })}</span>
                    </div>
                  )
                },
                {
                  header: 'Objet', key: 'objet', render: (row) => (
                    <div className="db-meeting-title">
                      <span className="db-meeting-dot" style={{ background: TYPE_COLORS[row.type] || '#6b7280' }} />
                      {row.objet || row.objective || 'Sans objet'}
                    </div>
                  )
                },
                {
                  header: 'Type', key: 'type', width: '140px', render: (row) => (
                    <span className="db-type-pill" style={{ background: (TYPE_COLORS[row.type] || '#6b7280') + '20', color: TYPE_COLORS[row.type] || '#6b7280' }}>
                      {row.type || 'Autre'}
                    </span>
                  )
                },
                {
                  header: 'Salle', key: 'room', width: '120px', render: (row) => (
                    <span className="db-room-cell"><MapPin size={12} /> {row.room || '—'}</span>
                  )
                },
                { header: 'Statut', key: 'status', width: '120px', render: (row) => <StatusBadge status={row.status} /> },
                {
                  header: 'Durée', key: 'plannedDurationMinutes', width: '80px', render: (row) => (
                    <span className="db-duration">{row.plannedDurationMinutes ? `${row.plannedDurationMinutes}m` : '—'}</span>
                  )
                },
                {
                  header: '', key: 'actions', width: '40px', className: 'db-actions', render: () => (
                    <MoreHorizontal size={16} className="db-action-icon" />
                  )
                },
              ]}
              data={filteredMeetings}
              emptyText="Aucune réunion trouvée"
            />
          </div>
        </div>

        {/* Right: Calendar */}
        <div className="db-card">
          <div className="db-card-header">
            <div className="db-card-header-left">
              <CalendarCheck size={18} />
              <h3>Calendrier</h3>
            </div>
            <div className="db-calendar-nav">
              <button onClick={() => setCurrentDate(new Date(currentYear, currentMonth - 1, 1))}>
                <ChevronLeft size={14} />
              </button>
              <span>{getMonthYear(currentDate)}</span>
              <button onClick={() => setCurrentDate(new Date(currentYear, currentMonth + 1, 1))}>
                <ChevronRightIcon size={14} />
              </button>
            </div>
          </div>
          <div className="db-card-body">
            <div className="db-calendar-grid">
              {getWeekDays().map(d => <div key={d} className="db-cal-header">{d}</div>)}
              {calendarDays.map((d, i) => {
                let hasEvent = false, eventType = '', dateStr = '';
                if (!d.other) {
                  const dateObj = new Date(currentYear, currentMonth, d.day);
                  dateStr = dateObj.toISOString().split('T')[0];
                  const meetingOnDay = meetings.find(m => m.date === dateStr);
                  if (meetingOnDay) { hasEvent = true; eventType = TYPE_COLORS[meetingOnDay.type] || '#3b82f6'; }
                }
                const isToday = !d.other && d.day === now.getDate() && currentMonth === now.getMonth() && currentYear === now.getFullYear();
                return (
                  <div
                    key={i}
                    className={`db-cal-day ${d.other ? 'other' : ''} ${isToday ? 'today' : ''} ${hasEvent ? 'has-event' : ''}`}
                    style={hasEvent ? { '--event-color': eventType } : {}}
                    onMouseEnter={e => { if (!d.other && dateStr) handleDayHover(e, dateStr); }}
                    onMouseLeave={handleDayLeave}
                  >
                    {d.day}
                    {hasEvent && <span className="db-cal-dot" style={{ background: eventType }} />}
                  </div>
                );
              })}
            </div>
            <div className="db-cal-legend">
              {Object.entries(TYPE_COLORS).slice(0, 5).map(([type, color]) => (
                <div key={type} className="db-legend-item">
                  <span className="db-legend-dot" style={{ background: color }} />
                  <span>{type.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="db-footer">
        © {new Date().getFullYear()} Province de Settat — Système de Gestion des Réunions
      </div>
    </div>
  );
}