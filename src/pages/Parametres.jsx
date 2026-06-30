import React, { useState, useEffect } from 'react'
import EmptyPage from '../components/EmptyPage.jsx'
import { useAuth, apiFetch } from '../context/AuthContext.jsx'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { Save, LogOut, Plus, ClipboardCheck, Trash2 } from 'lucide-react'
import { showToastMessage } from '../components/Toast.jsx'
import { useNavigate } from 'react-router-dom'

export default function Parametres() {
  const { user, setUser, logout } = useAuth()
  const navigate = useNavigate()
  const [newinfos, setNewinfos] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  
  const isAdminTriad = ['ADMIN', 'SECRETARY', 'DAI'].includes(user?.role);
  const [logisticsItems, setLogisticsItems] = useState([]);
  const [newItemName, setNewItemName] = useState('');

  useEffect(() => {
    if (user) {
      setNewinfos(prev => ({
        ...prev,
        name: user.name || '',
        email: user.email || '',
      }))
    }
    if (isAdminTriad) {
      loadLogisticsItems();
    }
  }, [user, isAdminTriad])

  const loadLogisticsItems = async () => {
    try {
      const data = await apiFetch('/api/logistics/items');
      setLogisticsItems(data);
    } catch (err) {
      console.error('Failed to load logistics items', err);
    }
  };

  const handleAddLogisticsItem = async () => {
    if (!newItemName.trim()) return;
    try {
      await apiFetch('/api/logistics/items', {
        method: 'POST',
        body: JSON.stringify({ name: newItemName.trim(), isActive: true })
      });
      setNewItemName('');
      loadLogisticsItems();
      showToastMessage('Critère ajouté', 'success');
    } catch (err) {
      showToastMessage(err.message || 'Erreur ajout critère', 'error');
    }
  };

  const handleChange = (e) => {
    setNewinfos(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmitClick = (e) => {
    e.preventDefault()

    if (newinfos.password && newinfos.password !== newinfos.confirmPassword) {
      showToastMessage('Les mots de passe ne correspondent pas.', 'error')
      return
    }

    setShowConfirm(true)
  }

  const handleConfirm = async () => {
    setShowConfirm(false)
    setIsSubmitting(true)

    const isEmailChanged = newinfos.email !== user.email
    const isPasswordChanged = !!newinfos.password

    try {
      const payload = {
        name: newinfos.name,
        email: newinfos.email,
        password: newinfos.password || undefined,
        role: user?.role || 'USER'
      }

      if (!payload.password) delete payload.password

      await apiFetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Accept': '*/*'
        },
        body: JSON.stringify(payload)
      })

      if (isEmailChanged || isPasswordChanged) {
        showToastMessage('Email ou mot de passe modifié. Déconnexion en cours...', 'info')
        setTimeout(() => {
          logout()
          navigate('/login')
        }, 1500)
        return
      }

      // Only name changed — refresh user data without logout
      const updatedUser = await apiFetch(`/api/users/${user.id}`)
      const userData = updatedUser.data || updatedUser
      localStorage.setItem('auth_user', JSON.stringify(userData))
      setUser(userData)

      showToastMessage('Informations mises à jour avec succès !', 'success')
      setNewinfos(prev => ({ ...prev, password: '', confirmPassword: '' }))
    } catch (error) {
      console.error('Error updating user info:', error)
      showToastMessage(error.message || 'Une erreur est survenue lors de la mise à jour des informations.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isFormValid = !newinfos.password || newinfos.password === newinfos.confirmPassword

  if (!user) return <EmptyPage />

  return (
    <div style={{ maxWidth: '400px', margin: '0 auto', padding: '20px' }}>
      <h2>Paramètres</h2>

      <input
        type="text"
        name="name"
        placeholder="Nom"
        value={newinfos.name}
        onChange={handleChange}
        style={inputStyle}
        disabled
      />

      <input
        type="email"
        name="email"
        placeholder="Email"
        value={newinfos.email}
        onChange={handleChange}
        style={inputStyle}
        disabled
      />

      <input
        type="password"
        name="password"
        placeholder="Nouveau mot de passe (optionnel)"
        value={newinfos.password}
        onChange={handleChange}
        style={editableInputStyle}
      />

      <input
        type="password"
        name="confirmPassword"
        placeholder="Confirmer le mot de passe"
        value={newinfos.confirmPassword}
        onChange={handleChange}
        style={editableInputStyle}
      />

      <button
        onClick={handleSubmitClick}
        disabled={!isFormValid || isSubmitting}
        style={isFormValid && !isSubmitting ? activeButtonStyle : disabledButtonStyle}
      >
        {isSubmitting ? 'Mise à jour...' : 'Mettre à jour'}
      </button>

      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleConfirm}
        title="Confirmer la modification"
        message={`Voulez-vous vraiment mettre à jour vos informations ?${newinfos.password ? '\n\nLe mot de passe sera également modifié.' : ''
          }${newinfos.email !== user.email ? '\n\n⚠️ L\'email sera modifié, vous devrez vous reconnecter.' : ''
          }`}
        confirmLabel="Confirmer"
        cancelLabel="Annuler"
        confirmColor="#dc2626"
        icon={Save}
      />

      {isAdminTriad && (
        <div style={{ marginTop: '40px', paddingTop: '20px', borderTop: '1px solid #e2e8f0' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b' }}>
            <ClipboardCheck size={20} color="#3b82f6" /> 
            Critères d'inspection (Logistique)
          </h3>
          <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '15px' }}>Gérez les éléments vérifiés par le responsable logistique avant chaque réunion.</p>
          
          <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
            <input 
              type="text" 
              placeholder="Nouveau critère (ex: Micros)" 
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              style={{ ...editableInputStyle, marginBottom: 0, flex: 1 }}
            />
            <button 
              onClick={handleAddLogisticsItem}
              disabled={!newItemName.trim()}
              style={{ 
                backgroundColor: !newItemName.trim() ? '#94a3b8' : '#2563eb', 
                color: '#fff', border: 'none', borderRadius: '5px', padding: '0 15px',
                cursor: !newItemName.trim() ? 'not-allowed' : 'pointer'
              }}
            >
              <Plus size={18} />
            </button>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px' }}>
            {logisticsItems.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '14px', margin: 0, textAlign: 'center' }}>Aucun critère défini.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {logisticsItems.map(item => (
                  <li key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
                    <span style={{ color: '#334155' }}>{item.name}</span>
                    {/* Add delete logic later if needed */}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const inputStyle = {
  marginBottom: '20px',
  padding: '10px',
  borderRadius: '5px',
  border: '1px solid #ccc',
  width: '100%',
  boxSizing: 'border-box',
  cursor: 'not-allowed',
}

const editableInputStyle = {
  marginBottom: '20px',
  padding: '10px',
  borderRadius: '5px',
  border: '1px solid #ccc',
  width: '100%',
  boxSizing: 'border-box',
}

const activeButtonStyle = {
  marginBottom: '20px',
  backgroundColor: '#dc2626',
  color: '#fff',
  border: 'none',
  padding: '10px 20px',
  borderRadius: '5px',
  cursor: 'pointer',
  width: '100%'
}

const disabledButtonStyle = {
  marginBottom: '20px',
  backgroundColor: '#ccc',
  color: '#fff',
  border: 'none',
  padding: '10px 20px',
  borderRadius: '5px',
  cursor: 'not-allowed',
  width: '100%'
}