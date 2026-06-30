import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  LogIn, Mail, Lock, Eye, EyeOff, AlertTriangle,
  Building2, ArrowRight, CheckCircle, Loader2
} from 'lucide-react'
import { useAuth } from './context/AuthContext.jsx'
import './Login.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [toast, setToast] = useState(null)

  const { user, logout } = useAuth()

  // Get the redirect path from location state
  const intendedPath = location.state?.from?.pathname

  const showToastMessage = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const validateForm = () => {
    const newErrors = {}
    if (!email.trim()) {
      newErrors.email = 'Email requis'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Email invalide'
    }
    if (!password.trim()) {
      newErrors.password = 'Mot de passe requis'
    } else if (password.length < 4) {
      newErrors.password = 'Minimum 4 caractères'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const data = await login(email, password)
      showToastMessage('✅ Connexion réussie', 'success')

      const loggedInRole = data?.role || data?.user?.role || data?.roles?.[0] || 'USER';
      let targetPath = intendedPath;
      if (!targetPath) {
        if (['PHOTOGRAPHER', 'USER', 'RAPPORTEUR', 'SALLE', 'INFORMATIC', 'SOUNDING'].includes(loggedInRole)) {
          targetPath = '/reunions';
        } else if (loggedInRole === 'LOGISTICS') {
          targetPath = '/logistics';
        } else {
          targetPath = '/';
        }
      }

      // Redirect to the page they tried to visit or dashboard
      setTimeout(() => {
        navigate(targetPath, { replace: true })
      }, 500)
    } catch (error) {
      showToastMessage(error.message || 'Échec de la connexion', 'error')
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (field, value) => {
    if (field === 'email') setEmail(value)
    if (field === 'password') setPassword(value)
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  return (
    <div className="login-page">
      {/* Toast */}
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.message}
        </div>
      )}

      <div className="login-container">
        {/* Left Side - Branding */}
        <div className="login-branding">
          <div className="branding-content">
            <div className="branding-logo">
              <Building2 size={48} />
            </div>
            <h1>Province de Settat</h1>
            <div className="branding-features">
              <div className="feature-item">
                <CheckCircle size={18} />
                <span>Gestion des réunions</span>
              </div>
              <div className="feature-item">
                <CheckCircle size={18} />
                <span>Suivi des projets</span>
              </div>
              <div className="feature-item">
                <CheckCircle size={18} />
                <span>Archivage média</span>
              </div>
            </div>
          </div>
          <div className="branding-footer">
            © 2026 Province de Settat. Tous droits réservés.
          </div>
        </div>

        {/* Right Side - Form */}
        <div className="login-form-section">
          <div className="login-form-card">
            <div className="login-form-header">
              <div className="login-icon">
                <LogIn size={28} />
              </div>
              <h2>Connexion</h2>
              <p className="text-muted">Accédez à votre espace de travail</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              <div className="form-group">
                <label>
                  <Mail size={14} />
                  Email
                </label>
                <div className={`field-input-wrap ${errors.email ? 'field-error' : ''}`}>
                  <Mail size={16} className="input-icon" />
                  <input
                    type="email"
                    placeholder="votre.email@province.gov.ma"
                    value={email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
                  />
                </div>
                {errors.email && <span className="field-error-msg">{errors.email}</span>}
              </div>

              <div className="form-group">
                <label>
                  <Lock size={14} />
                  Mot de passe
                </label>
                <div className={`field-input-wrap ${errors.password ? 'field-error' : ''}`}>
                  <Lock size={16} className="input-icon" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    disabled={isLoading}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <span className="field-error-msg">{errors.password}</span>}
              </div>

              <button
                type="submit"
                className={`btn-login ${isLoading ? 'loading' : ''}`}
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="spinner"></span>
                ) : (
                  <>
                    <span>Se connecter</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}