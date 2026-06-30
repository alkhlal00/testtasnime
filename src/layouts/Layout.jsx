import React, { useState, useEffect, useRef } from 'react'
import { Outlet, NavLink, useLocation, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import {
  LayoutDashboard, Users, Calendar, FolderTree, FileText,
  ClipboardCheck, SquareCheck, BarChart, Mail, Bell, Settings,
  Menu, Search, ChevronDown, MapPin, Globe, Phone, Landmark, X,
  FolderKanban, Briefcase, LogOut
} from 'lucide-react'
import './Layout.css'

const API_BASE_URL = 'http://172.16.20.45:8081'

function getToken() {
  return localStorage.getItem('auth_token')
}

function getAuthHeaders() {
  const token = getToken()
  return {
    'accept': '*/*',
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  }
}

async function apiFetch(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`

  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers || {})
    }
  })

  if (response.status === 401) {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    window.location.href = '/login'
    throw new Error('Session expirée')
  }

  if (!response.ok) {
    const error = await response.text()
    throw new Error(error || `HTTP ${response.status}`)
  }

  return response
}

async function apiGet(endpoint) {
  return apiFetch(endpoint, { method: 'GET' })
}

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Tableau de bord' },
  { to: '/reunions', icon: Users, label: 'Réunions' },
  // { to: '/logistics', icon: ClipboardCheck, label: 'Inspections des Salles' },
  // { to: '/projets', icon: FolderKanban, label: 'Projets' },
  // { to: '/organisation', icon: FolderTree, label: 'Organisation' },
  { to: '/users', icon: Users, label: 'Utilisateurs' },
  { to: '/calendrier', icon: Calendar, label: 'Calendrier' },
  { to: '/participants', icon: Users, label: 'Participants' },
  { to: '/debriefing', icon: ClipboardCheck, label: 'Débriefing' },
  { to: '/media', icon: FileText, label: 'Documentation' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/parametres', icon: Settings, label: 'Paramètres' },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)
  const location = useLocation()

  // Dynamic notification count from API
  const [notificationCount, setNotificationCount] = useState(0)

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024)
      if (window.innerWidth < 1024 && sidebarOpen) {
        setSidebarOpen(false)
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [sidebarOpen])

  // Fetch notification count on mount
  useEffect(() => {
    fetchNotificationCount()
  }, [])

  // Listen for notification count refresh events from Notifications page
  useEffect(() => {
    const handleRefreshCount = () => {
      fetchNotificationCount()
    }
    window.addEventListener('refreshNotificationCount', handleRefreshCount)
    return () => window.removeEventListener('refreshNotificationCount', handleRefreshCount)
  }, [])

  // Also refresh count when navigating TO the notifications page
  useEffect(() => {
    if (location.pathname === '/notifications') {
      fetchNotificationCount()
    }
  }, [location.pathname])

  // Polling every 30 seconds as backup
  useEffect(() => {
    const interval = setInterval(fetchNotificationCount, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchNotificationCount = async () => {
    try {
      const response = await apiGet('/api/notifications/count')
      const data = await response.json()
      const count = typeof data === 'number' ? data : data.unread || 0
      setNotificationCount(count)
    } catch (err) {
      console.error('Failed to fetch notification count:', err)
    }
  }

  // Close user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const getPageTitle = () => {
    const item = navItems.find(n => n.to === location.pathname)
    return item ? item.label : 'Tableau de bord'
  }

  const mainContentMargin = isDesktop && sidebarOpen ? '260px' : '0px'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleGoToSettings = () => {
    navigate('/parametres')
    setUserMenuOpen(false)
  }

  // Get user display info from auth context
  const userName = user?.name || user?.firstName || 'Utilisateur'
  const userRole = user?.role || 'Secrétaire Général'
  const userEmail = user?.email || ''

  return (
    <div className="app-container">
      {!isDesktop && sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="logo-icon"><Landmark size={20} /></div>
          <div className="logo-text">
            <h2>Province Settat</h2>
          </div>
          {!isDesktop && (
            <button className="close-sidebar-mobile" onClick={() => setSidebarOpen(false)}>
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="sidebar-nav">
          {navItems.filter(item => {
            if (['USER', 'RAPPORTEUR', 'SALLE', 'INFORMATIC', 'SOUNDING'].includes(userRole)) {
              return item.to === '/reunions' || item.to === '/parametres' || item.to === '/notifications';
            } else if (userRole === 'LOGISTICS') {
              return item.to === '/logistics' || item.to === '/parametres' || item.to === '/notifications';
            } else if (userRole === 'PHOTOGRAPHER') {
              return item.to === '/media' || item.to === '/notifications' || item.to === '/reunions' || item.to === '/parametres';
            }
            if (item.to === '/users' || item.to === '/calendrier' || item.to === '/organisation' || item.to === '/debriefing') {
              return userRole === 'ADMIN' || userRole === 'SECRETARY';
            }
            return true;
          }).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              end={item.to === '/'}
              onClick={() => !isDesktop && setSidebarOpen(false)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              {item.to === '/notifications' && notificationCount > 0 && (
                <span className="badge">{notificationCount}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="province-info">
            <img
              src="image.jpeg"
              alt="Province Settat"
            />
            <h3>Province Settat</h3>
            <div className="contact-info">
              <div><MapPin size={12} /> Av. Hassan II, Settat</div>
              <div><Globe size={12} /> 26000 - Settat</div>
              <div><Phone size={12} /> Tél : 05 23 40 39 88</div>
              <div><Phone size={12} /> Fax : 05 23 40 24 26</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content" style={{ marginLeft: mainContentMargin }}>
        <header className="top-header">
          <div className="header-left">
            <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu size={20} />
            </button>
            <div className="header-title">
              <h1>{getPageTitle()}</h1>
              <p>Vue d'ensemble des réunions et activités de la Province de Settat</p>
            </div>
          </div>
          <div className="header-right">
            <Link to="/notifications" className="notification-btn">
              <Bell size={18} />
              {notificationCount > 0 && (
                <span className="badge">{notificationCount}</span>
              )}
            </Link>

            <div className="user-profile-wrapper" ref={userMenuRef}>
              <div
                className="user-profile"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                <img
                  src={`https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=1e5a8b&color=fff&size=100`}
                  alt={userName}
                />
                <div className="user-info">
                  <div className="name">{userName}</div>
                  <div className="role">{userRole}</div>
                </div>
                <ChevronDown
                  size={12}
                  className={`chevron-icon ${userMenuOpen ? 'open' : ''}`}
                />
              </div>

              {userMenuOpen && (
                <div className="user-dropdown-menu">
                  <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)', fontSize: '13px', color: 'var(--text-gray)' }}>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{userName}</div>
                    <div>{userEmail}</div>
                  </div>
                  <button className="dropdown-item" onClick={handleGoToSettings}>
                    <Settings size={16} />
                    <span>Paramètres</span>
                  </button>
                  <div className="dropdown-divider"></div>
                  <button className="dropdown-item logout" onClick={handleLogout}>
                    <LogOut size={16} />
                    <span>Déconnexion</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dashboard">
          <Outlet />
        </div>
      </main>
    </div>
  )
}