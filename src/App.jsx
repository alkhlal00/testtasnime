import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Layout from './layouts/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Reunions from './pages/Reunions.jsx'
import LiveMeetingDashboard from './pages/LiveMeetingDashboard.jsx'
import LogisticsDashboard from './pages/LogisticsDashboard.jsx'
import Projets from './pages/Projets.jsx'
import Participants from './pages/Participants.jsx'
import Media from './pages/Media.jsx'
import Notifications from './pages/Notifications.jsx'
import Parametres from './pages/Parametres.jsx'
import User from './pages/User.jsx'
import Calendrier from './pages/Calendrier.jsx'
import LoginPage from './Login.jsx'
import ToastProvider from './components/Toast.jsx'
import OrganisationPage from './pages/Organisation.jsx'
import Rapports from './pages/Rapports.jsx'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <Routes>
        {/* Public route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes */}
        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="reunions" element={<Reunions />} />
          <Route path="reunions/live/:id" element={<LiveMeetingDashboard />} />
          {/* <Route path="projets" element={<Projets />} /> */}
          <Route path="users" element={<User />} />
          <Route path="calendrier" element={<Calendrier />} />
          <Route path="participants" element={<Participants />} />
          <Route path="media" element={<Media />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="parametres" element={<Parametres />} />
          {/* <Route path="logistics" element={<LogisticsDashboard />} /> */}
          <Route path="organisation" element={<OrganisationPage />} />
          <Route path="debriefing" element={<Rapports />} />
        </Route>

        {/* Redirect /dashboard to / (protected) */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Navigate to="/" replace />
          </ProtectedRoute>
        } />

        {/* Catch-all: redirect to / (protected, will bounce to login if not auth) */}
        <Route path="*" element={
          <ProtectedRoute>
            <Navigate to="/" replace />
          </ProtectedRoute>
        } />
      </Routes>
      </ToastProvider>
    </AuthProvider>
  )
}