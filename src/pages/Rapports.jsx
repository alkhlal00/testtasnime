import React, { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { apiFetch } from '../api.js'
import { showToastMessage } from '../components/Toast.jsx'
import { 
  Info, Target, Gavel, ThumbsUp, AlertTriangle, 
  TrendingUp, Lightbulb, ClipboardCheck, Flag, 
  Save, FileDown, Plus, Trash2, Calendar, Clock, 
  MapPin, Users, Star, ArrowLeft
} from 'lucide-react'
import './Rapports.css'

export default function Debriefing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlMeetingId = searchParams.get('meetingId')

  const [meetings, setMeetings] = useState([])
  const [selectedMeetingId, setSelectedMeetingId] = useState('')
  const [selectedMeeting, setSelectedMeeting] = useState(null)
  const [meetingTasks, setMeetingTasks] = useState([])
  
  const [users, setUsers] = useState([])
  const [participants, setParticipants] = useState([])
  const [loading, setLoading] = useState(true)
  const [lastSaved, setLastSaved] = useState('')

  // Form State
  const [formData, setFormData] = useState({
    general: {
      title: '',
      dateTime: '',
      room: '',
      organizer: '',
      participantsCount: '',
      agendaCount: ''
    },
    objectives: [],
    decisions: [],
    positives: {
      checkboxes: {
        participation: true,
        exchangesQuality: true,
        agendaRespect: true,
        timeRespect: false,
        docsQuality: true
      },
      comment: ''
    },
    difficulties: [],
    eval: {
      preparation: 4,
      objectives: 5,
      debates: 4,
      timeManagement: 3,
      decisions: 4,
      followUp: 4
    },
    lessons: {
      good: '',
      bad: ''
    },
    improvements: [],
    conclusion: {
      message: '',
      writer: '',
      writeDate: ''
    }
  })

  // Load initial reference data & meetings
  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true)
      try {
        const [meetingsData, usersData, participantsData] = await Promise.all([
          apiFetch('/api/meetings').then(res => res.json()),
          apiFetch('/api/users').then(res => res.json()).catch(() => []),
          apiFetch('/api/participants').then(res => res.json()).catch(() => ({}))
        ])

        const meetingsArray = Array.isArray(meetingsData) ? meetingsData : (meetingsData?.content || [])
        const resolvedMeetings = meetingsArray.map(item => {
          const m = item?.data || item
          return {
            ...m,
            id: m?.id || item?.id
          }
        })
        setMeetings(resolvedMeetings)

        setUsers(Array.isArray(usersData) ? usersData : [])
        setParticipants(Object.values(participantsData).flat())

        // Handle URL pre-selection or select the first meeting
        if (urlMeetingId) {
          setSelectedMeetingId(urlMeetingId)
        } else if (resolvedMeetings.length > 0) {
          // Default to first completed meeting, or just the first meeting
          const completed = resolvedMeetings.find(m => m.status === 'COMPLETED')
          setSelectedMeetingId(completed ? String(completed.id) : String(resolvedMeetings[0].id))
        }
      } catch (err) {
        console.error('Failed to load initial data:', err)
        showToastMessage('Erreur lors du chargement des données', 'error')
      } finally {
        setLoading(false)
      }
    }

    loadInitialData()
  }, [urlMeetingId])

  // Fetch full details of selected meeting and its tasks
  useEffect(() => {
    if (!selectedMeetingId) return

    const fetchDetails = async () => {
      try {
        const [meetingDetail, tasksDetail] = await Promise.all([
          apiFetch(`/api/meetings/${selectedMeetingId}`).then(res => res.json()),
          apiFetch(`/api/meetings/${selectedMeetingId}/tasks`).then(res => res.json()).catch(() => [])
        ])
        const resolvedMeeting = meetingDetail?.data || meetingDetail
        const resolvedTasks = Array.isArray(tasksDetail) ? tasksDetail : (tasksDetail?.data || [])
        const resolvedTasksList = resolvedTasks.map(t => t?.data || t)

        setSelectedMeeting(resolvedMeeting)
        setMeetingTasks(resolvedTasksList)
      } catch (err) {
        console.error('Failed to fetch meeting details:', err)
      }
    }

    fetchDetails()
  }, [selectedMeetingId])

  // Handle meeting load & prepopulate logic
  useEffect(() => {
    if (!selectedMeetingId) return

    const savedDraft = localStorage.getItem(`debrief_draft_${selectedMeetingId}`)
    if (savedDraft) {
      try {
        setFormData(JSON.parse(savedDraft))
        setLastSaved(localStorage.getItem(`debrief_saved_at_${selectedMeetingId}`) || '')
        return
      } catch (e) {
        console.error('Error parsing draft:', e)
      }
    }

    if (selectedMeeting) {
      const attendeesCount = (selectedMeeting.invitedParticipants?.length || 0) + (selectedMeeting.invitedUsers?.length || 0)
      const agendaList = selectedMeeting.agendaItems?.map(a => a.title) || []
      const formattedDate = selectedMeeting.date ? selectedMeeting.date.split('-').reverse().join('/') : ''

      const newGeneral = {
        title: selectedMeeting.objet || 'Réunion',
        dateTime: `${formattedDate} - ${selectedMeeting.startTime?.substring(0, 5) || '--:--'} à ${selectedMeeting.endTime?.substring(0, 5) || '--:--'}`,
        room: selectedMeeting.room || '—',
        organizer: selectedMeeting.creatorName || 'Mr le Gouverneur',
        participantsCount: `${attendeesCount} participants`,
        agendaCount: `${agendaList.length} points à l'ordre du jour`
      }

      const newObjectives = agendaList.map((item, idx) => ({
        id: idx + 1,
        text: item,
        reached: 'Oui',
        comment: ''
      }))
      if (newObjectives.length === 0) {
        newObjectives.push({ id: 1, text: '', reached: 'Oui', comment: '' })
      }

      const newDecisions = meetingTasks.map((t, idx) => ({
        id: idx + 1,
        text: t.title || '',
        responsible: t.assigneeName || '',
        dueDate: t.dueDate ? t.dueDate.split('T')[0] : ''
      }))
      if (newDecisions.length === 0) {
        newDecisions.push({ id: 1, text: '', responsible: '', dueDate: '' })
      }

      const newImprovements = [
        { id: 1, action: "Réviser la procédure de test audio (30 min avant)", responsible: "NOURDDINE GHAZRANI", dueDate: "2026-07-05" },
        { id: 2, action: "Acquérir un micro de secours pour la salle", responsible: "Mr le Secretaire General", dueDate: "2026-07-15" }
      ]

      const initialForm = {
        general: newGeneral,
        objectives: newObjectives,
        decisions: newDecisions,
        positives: {
          checkboxes: {
            participation: true,
            exchangesQuality: true,
            agendaRespect: true,
            timeRespect: false,
            docsQuality: true
          },
          comment: "Excellente préparation des dossiers. Les participants étaient bien informés des points à traiter. Les échanges ont été constructifs et respectueux."
        },
        difficulties: [
          { id: 1, point: "Retard de 15 minutes au démarrage", cause: "Problème technique de sonorisation", impact: "Faible - réunion rattrapée" },
          { id: 2, point: "Micro-coupures pendant les interventions", cause: "Larsen non maîtrisé par le responsable audio", impact: "Moyen - perte de 2 minutes" },
          { id: 3, point: "", cause: "", impact: "" }
        ],
        eval: {
          preparation: 4,
          objectives: 5,
          debates: 4,
          timeManagement: 3,
          decisions: 4,
          followUp: 4
        },
        lessons: {
          good: "- La préparation des dossiers par les services a été exemplaire\n- La distribution des micros par le responsable salle a facilité les interventions\n- Le support informatique a été sans faille (0 panne)\n- La couverture photo/video a permis d'archiver la réunion dans de bonnes conditions",
          bad: "- Tester la sonorisation plus en amont (arrivée 30 min avant minimum)\n- Prévoir un micro de secours en cas de larsen\n- Allouer plus de temps pour la gestion du temps (réunion légèrement en retard)\n- Améliorer les angles de prise de vue pour la vidéo"
        },
        improvements: newImprovements,
        conclusion: {
          message: `La réunion du ${newGeneral.title} du ${formattedDate} s'est globalement bien déroulée. Les objectifs principaux ont été atteints (budget validé, projets examinés). La préparation technique était satisfaisante malgré un incident de sonorisation mineur. Les équipes opérationnelles ont fait preuve de professionnalisme. Les actions d'amélioration identifiées seront mises en œuvre avant la prochaine réunion.`,
          writer: user?.name || 'Mr le Gouverneur',
          writeDate: new Date().toLocaleDateString('fr-FR') + ' - ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        }
      }

      setFormData(initialForm)
      setLastSaved('')
    }
  }, [selectedMeetingId, selectedMeeting, meetingTasks, user])

  // Calculations
  const globalScore = Object.values(formData.eval).reduce((a, b) => a + b, 0) / 6

  // Handlers
  const handleMeetingChange = (e) => {
    setSelectedMeetingId(e.target.value)
  }

  const handleObjectiveChange = (id, field, val) => {
    setFormData(prev => ({
      ...prev,
      objectives: prev.objectives.map(o => o.id === id ? { ...o, [field]: val } : o)
    }))
  }

  const addObjective = () => {
    setFormData(prev => ({
      ...prev,
      objectives: [...prev.objectives, { id: Date.now(), text: '', reached: 'Oui', comment: '' }]
    }))
  }

  const removeObjective = (id) => {
    setFormData(prev => ({
      ...prev,
      objectives: prev.objectives.filter(o => o.id !== id)
    }))
  }

  const handleDecisionChange = (id, field, val) => {
    setFormData(prev => ({
      ...prev,
      decisions: prev.decisions.map(d => d.id === id ? { ...d, [field]: val } : d)
    }))
  }

  const addDecision = () => {
    setFormData(prev => ({
      ...prev,
      decisions: [...prev.decisions, { id: Date.now(), text: '', responsible: '', dueDate: '' }]
    }))
  }

  const removeDecision = (id) => {
    setFormData(prev => ({
      ...prev,
      decisions: prev.decisions.filter(d => d.id !== id)
    }))
  }

  const handleDifficultyChange = (id, field, val) => {
    setFormData(prev => ({
      ...prev,
      difficulties: prev.difficulties.map(d => d.id === id ? { ...d, [field]: val } : d)
    }))
  }

  const addDifficulty = () => {
    setFormData(prev => ({
      ...prev,
      difficulties: [...prev.difficulties, { id: Date.now(), point: '', cause: '', impact: '' }]
    }))
  }

  const removeDifficulty = (id) => {
    setFormData(prev => ({
      ...prev,
      difficulties: prev.difficulties.filter(d => d.id !== id)
    }))
  }

  const handleImprovementChange = (id, field, val) => {
    setFormData(prev => ({
      ...prev,
      improvements: prev.improvements.map(i => i.id === id ? { ...i, [field]: val } : i)
    }))
  }

  const addImprovement = () => {
    setFormData(prev => ({
      ...prev,
      improvements: [...prev.improvements, { id: Date.now(), action: '', responsible: '', dueDate: '' }]
    }))
  }

  const removeImprovement = (id) => {
    setFormData(prev => ({
      ...prev,
      improvements: prev.improvements.filter(i => i.id !== id)
    }))
  }

  const handleCheckboxChange = (key) => {
    setFormData(prev => ({
      ...prev,
      positives: {
        ...prev.positives,
        checkboxes: {
          ...prev.positives.checkboxes,
          [key]: !prev.positives.checkboxes[key]
        }
      }
    }))
  }

  const handleEvalChange = (criteria, score) => {
    const val = Math.max(0, Math.min(5, Number(score) || 0))
    setFormData(prev => ({
      ...prev,
      eval: {
        ...prev.eval,
        [criteria]: val
      }
    }))
  }

  const handleSave = () => {
    if (!selectedMeetingId) return
    localStorage.setItem(`debrief_draft_${selectedMeetingId}`, JSON.stringify(formData))
    const nowStr = new Date().toLocaleDateString('fr-FR') + ' à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    localStorage.setItem(`debrief_saved_at_${selectedMeetingId}`, nowStr)
    setLastSaved(nowStr)
    showToastMessage('✅ Débriefing enregistré localement avec succès', 'success')
  }

  const handleCancel = () => {
    navigate('/reunions')
  }

  const exportToDoc = () => {
    const title = `Debriefing_Reunion_${selectedMeetingId || 'export'}`
    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <title>Fiche de Debriefing</title>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #334155; line-height: 1.6; padding: 24px; }
          h1 { color: #1e5a8b; font-size: 22px; border-bottom: 2px solid #1e5a8b; padding-bottom: 6px; margin-bottom: 20px; }
          h2 { color: #0f172a; font-size: 15px; margin-top: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; margin-bottom: 16px; }
          th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 13px; }
          th { background-color: #f8fafc; color: #475569; font-weight: bold; }
          .info-grid { display: table; width: 100%; margin-bottom: 16px; border: 1px solid #cbd5e1; border-radius: 8px; }
          .info-row { display: table-row; }
          .info-label { display: table-cell; font-weight: bold; width: 30%; padding: 8px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
          .info-value { display: table-cell; padding: 8px; border-bottom: 1px solid #e2e8f0; }
          .score-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; text-align: center; margin-top: 16px; border-radius: 8px; }
          .score-val { font-size: 28px; font-weight: bold; color: #1e5a8b; }
          ul { margin-top: 6px; margin-bottom: 12px; padding-left: 20px; }
          li { font-size: 13px; margin-bottom: 4px; }
        </style>
      </head>
      <body>
        <h1>Fiche de Debriefing - ${formData.general.title || 'Réunion'}</h1>
        
        <h2>1. Informations Générales</h2>
        <div class="info-grid">
          <div class="info-row">
            <div class="info-label">Titre de la réunion</div>
            <div class="info-value">${formData.general.title || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Date et heure</div>
            <div class="info-value">${formData.general.dateTime || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Salle</div>
            <div class="info-value">${formData.general.room || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Organisateur</div>
            <div class="info-value">${formData.general.organizer || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Participants</div>
            <div class="info-value">${formData.general.participantsCount || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Ordre du jour</div>
            <div class="info-value">${formData.general.agendaCount || '—'}</div>
          </div>
        </div>

        <h2>2. Objectifs de la Réunion</h2>
        <table>
          <thead>
            <tr>
              <th style="width: 5%;">N°</th>
              <th style="width: 50%;">Objectif prévu</th>
              <th style="width: 15%;">Atteint ?</th>
              <th style="width: 30%;">Commentaires</th>
            </tr>
          </thead>
          <tbody>
            ${formData.objectives.filter(o => o.text.trim()).map((o, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${o.text}</td>
                <td>${o.reached}</td>
                <td>${o.comment || ''}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h2>3. Principales Décisions Prises</h2>
        <table>
          <thead>
            <tr>
              <th style="width: 5%;">N°</th>
              <th style="width: 55%;">Décision</th>
              <th style="width: 25%;">Responsable</th>
              <th style="width: 15%;">Échéance</th>
            </tr>
          </thead>
          <tbody>
            ${formData.decisions.filter(d => d.text.trim()).map((d, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${d.text}</td>
                <td>${d.responsible}</td>
                <td>${d.dueDate || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h2>4. Points Positifs Observés</h2>
        <ul>
          ${Object.entries(formData.positives.checkboxes)
            .filter(([_, val]) => val)
            .map(([key]) => {
              const labels = {
                participation: "Participation des membres",
                exchangesQuality: "Qualité des échanges",
                agendaRespect: "Respect de l'ordre du jour",
                timeRespect: "Respect du temps",
                docsQuality: "Qualité des documents préparatoires"
              }
              return `<li>${labels[key] || key}</li>`
            }).join('')}
        </ul>
        ${formData.positives.comment ? `<p style="font-size: 13px;"><strong>Commentaires complémentaires :</strong> ${formData.positives.comment}</p>` : ''}

        <h2>5. Difficultés Rencontrées</h2>
        <table>
          <thead>
            <tr>
              <th>Point identifié</th>
              <th>Cause probable</th>
              <th>Impact</th>
            </tr>
          </thead>
          <tbody>
            ${formData.difficulties.filter(d => d.point.trim()).map(d => `
              <tr>
                <td>${d.point}</td>
                <td>${d.cause || '—'}</td>
                <td>${d.impact || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h2>6. Évaluation de l'Efficacité</h2>
        <table>
          <thead>
            <tr>
              <th>Critère</th>
              <th>Note (/5)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Préparation de la réunion</td><td>${formData.eval.preparation}/5</td></tr>
            <tr><td>Clarté des objectifs</td><td>${formData.eval.objectives}/5</td></tr>
            <tr><td>Qualité des débats</td><td>${formData.eval.debates}/5</td></tr>
            <tr><td>Gestion du temps</td><td>${formData.eval.timeManagement}/5</td></tr>
            <tr><td>Prise de décision</td><td>${formData.eval.decisions}/5</td></tr>
            <tr><td>Suivi des actions</td><td>${formData.eval.followUp}/5</td></tr>
          </tbody>
        </table>
        <div class="score-box">
          <div style="font-size: 13px; color: #64748b;">Note globale de la réunion</div>
          <div class="score-val">${globalScore.toFixed(1)} / 5</div>
        </div>

        <h2>7. Enseignements Tirés (Retour d'Expérience)</h2>
        <p><strong>Ce qui a bien fonctionné :</strong></p>
        <p style="font-size: 13px;">${(formData.lessons.good || '—').replace(/\n/g, '<br>')}</p>
        <p><strong>Ce qui doit être amélioré :</strong></p>
        <p style="font-size: 13px;">${(formData.lessons.bad || '—').replace(/\n/g, '<br>')}</p>

        <h2>8. Plan d'Amélioration</h2>
        <table>
          <thead>
            <tr>
              <th style="width: 60%;">Action d'amélioration</th>
              <th style="width: 25%;">Responsable</th>
              <th style="width: 15%;">Échéance</th>
            </tr>
          </thead>
          <tbody>
            ${formData.improvements.filter(i => i.action.trim()).map(i => `
               <tr>
                 <td>${i.action}</td>
                 <td>${i.responsible}</td>
                 <td>${i.dueDate || '—'}</td>
               </tr>
            `).join('')}
          </tbody>
        </table>

        <h2>9. Conclusion</h2>
        <p style="font-size: 13px;">${(formData.conclusion.message || '—').replace(/\n/g, '<br>')}</p>
        <div class="info-grid" style="margin-top: 16px;">
          <div class="info-row">
            <div class="info-label">Rédigé par</div>
            <div class="info-value">${formData.conclusion.writer || '—'}</div>
          </div>
          <div class="info-row">
            <div class="info-label">Date de rédaction</div>
            <div class="info-value">${formData.conclusion.writeDate || '—'}</div>
          </div>
        </div>
      </body>
      </html>
    `
    
    const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${title}.doc`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    showToastMessage('Fiche de debriefing exportée en Word avec succès', 'success')
  }

  const renderStars = (score) => {
    const stars = []
    const rounded = Math.round(score)
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star
          key={i}
          size={18}
          fill={i <= rounded ? '#eab308' : 'none'}
          color={i <= rounded ? '#eab308' : '#cbd5e1'}
        />
      )
    }
    return stars
  }

  if (loading) {
    return (
      <div className="debrief-container" style={{ textAlign: 'center', padding: '80px' }}>
        <p style={{ color: '#64748b' }}>Chargement de la fiche de debriefing...</p>
      </div>
    )
  }

  return (
    <div className="debrief-container">
      {/* HEADER */}
      <div className="content-header">
        <div>
          <h1 className="content-title">Fiche de debriefing</h1>
          <p className="content-desc">Analyse rétrospective et retour d'expérience des réunions</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <select 
            className="filter-select" 
            value={selectedMeetingId} 
            onChange={handleMeetingChange}
          >
            <option value="">-- Sélectionner une réunion --</option>
            {meetings.map(m => {
              const formattedDate = m.date ? m.date.split('-').reverse().join('/') : ''
              const dateDisplay = formattedDate ? ` (${formattedDate})` : ''
              const STATUS_LABELS = {
                COMPLETED: 'Terminée',
                IN_PROGRESS: 'En cours',
                CANCELLED: 'Annulée',
                SCHEDULED: 'Planifiée',
                PLANNED: 'Planifiée',
                POSTPONED: 'Reportée'
              }
              const statusLabel = STATUS_LABELS[m.status] || m.status || 'Planifiée'
              return (
                <option key={m.id} value={m.id}>
                  {m.objet || 'Réunion'}{dateDisplay} [{statusLabel}]
                </option>
              )
            })}
          </select>
          <button className="btn btn-primary" onClick={handleSave} disabled={!selectedMeetingId}>
            <Save size={16} /> Enregistrer
          </button>
        </div>
      </div>

      {!selectedMeetingId ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
          <Info size={40} style={{ margin: '0 auto 16px auto', display: 'block', color: '#94a3b8' }} />
          <p>Veuillez sélectionner une réunion dans le menu déroulant pour rédiger ou consulter sa fiche de débriefing.</p>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Fiche de debriefing - {formData.general.title || 'Détails'}</h3>
            <span className="badge badge-info">
              <ClipboardCheck size={14} /> En cours de rédaction
            </span>
          </div>

          <div className="card-body">
            {/* 1. INFORMATIONS GENERALES */}
            <div className="form-section">
              <div className="form-section-title">
                <Info size={18} /> 1. Informations générales
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Titre de la réunion</label>
                  <input type="text" className="form-input" value={formData.general.title} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Date et heure</label>
                  <input type="text" className="form-input" value={formData.general.dateTime} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Salle</label>
                  <input type="text" className="form-input" value={formData.general.room} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Organisateur</label>
                  <input type="text" className="form-input" value={formData.general.organizer} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Nombre de participants</label>
                  <input type="text" className="form-input" value={formData.general.participantsCount} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Ordre du jour</label>
                  <input type="text" className="form-input" value={formData.general.agendaCount} readOnly />
                </div>
              </div>
            </div>

            {/* 2. OBJECTIFS DE LA REUNION */}
            <div className="form-section">
              <div className="form-section-title">
                <Target size={18} /> 2. Objectifs de la réunion
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>N°</th>
                      <th>Objectif prévu</th>
                      <th style={{ width: '180px' }}>Atteint ?</th>
                      <th>Commentaires</th>
                      <th style={{ width: '60px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.objectives.map((obj, idx) => (
                      <tr key={obj.id || idx}>
                        <td>{idx + 1}</td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={obj.text} 
                            onChange={(e) => handleObjectiveChange(obj.id, 'text', e.target.value)} 
                            placeholder="Objectif de la réunion..."
                          />
                        </td>
                        <td>
                          <select 
                            className="form-select"
                            value={obj.reached}
                            onChange={(e) => handleObjectiveChange(obj.id, 'reached', e.target.value)}
                          >
                            <option value="Oui">Oui</option>
                            <option value="Partiellement">Partiellement</option>
                            <option value="Non">Non</option>
                          </select>
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={obj.comment || ''} 
                            onChange={(e) => handleObjectiveChange(obj.id, 'comment', e.target.value)} 
                            placeholder="Commentaires..."
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            type="button" 
                            className="btn btn-danger btn-icon-only"
                            onClick={() => removeObjective(obj.id)}
                            title="Supprimer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addObjective}>
                <Plus size={14} /> Ajouter un objectif
              </button>
            </div>

            {/* 3. PRINCIPALES DECISIONS */}
            <div className="form-section">
              <div className="form-section-title">
                <Gavel size={18} /> 3. Principales décisions prises
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>N°</th>
                      <th>Décision</th>
                      <th>Responsable</th>
                      <th style={{ width: '180px' }}>Échéance</th>
                      <th style={{ width: '60px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.decisions.map((dec, idx) => (
                      <tr key={dec.id || idx}>
                        <td>{idx + 1}</td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={dec.text} 
                            onChange={(e) => handleDecisionChange(dec.id, 'text', e.target.value)}
                            placeholder="Description de la décision..."
                          />
                        </td>
                        <td>
                          <select 
                            className="form-select"
                            value={dec.responsible}
                            onChange={(e) => handleDecisionChange(dec.id, 'responsible', e.target.value)}
                          >
                            <option value="">-- Choisir un responsable --</option>
                            {users.map(u => <option key={u.id} value={u.name || u.email}>{u.name || u.email}</option>)}
                            {participants.map(p => <option key={p.id} value={p.fullName || p.name}>{p.fullName || p.name}</option>)}
                          </select>
                        </td>
                        <td>
                          <input 
                            type="date" 
                            className="form-input" 
                            value={dec.dueDate} 
                            onChange={(e) => handleDecisionChange(dec.id, 'dueDate', e.target.value)}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            type="button" 
                            className="btn btn-danger btn-icon-only"
                            onClick={() => removeDecision(dec.id)}
                            title="Supprimer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addDecision}>
                <Plus size={14} /> Ajouter une décision
              </button>
            </div>

            {/* 4. POINTS POSITIFS */}
            <div className="form-section">
              <div className="form-section-title">
                <ThumbsUp size={18} /> 4. Points positifs observés
              </div>
              <div className="checkbox-grid">
                <div className="checkbox-wrapper" onClick={() => handleCheckboxChange('participation')}>
                  <div className={`checkbox-custom ${formData.positives.checkboxes.participation ? 'checked' : ''}`}>
                    {formData.positives.checkboxes.participation && <ClipboardCheck size={12} />}
                  </div>
                  <span className="checkbox-label">Participation des membres</span>
                </div>
                <div className="checkbox-wrapper" onClick={() => handleCheckboxChange('exchangesQuality')}>
                  <div className={`checkbox-custom ${formData.positives.checkboxes.exchangesQuality ? 'checked' : ''}`}>
                    {formData.positives.checkboxes.exchangesQuality && <ClipboardCheck size={12} />}
                  </div>
                  <span className="checkbox-label">Qualité des échanges</span>
                </div>
                <div className="checkbox-wrapper" onClick={() => handleCheckboxChange('agendaRespect')}>
                  <div className={`checkbox-custom ${formData.positives.checkboxes.agendaRespect ? 'checked' : ''}`}>
                    {formData.positives.checkboxes.agendaRespect && <ClipboardCheck size={12} />}
                  </div>
                  <span className="checkbox-label">Respect de l'ordre du jour</span>
                </div>
                <div className="checkbox-wrapper" onClick={() => handleCheckboxChange('timeRespect')}>
                  <div className={`checkbox-custom ${formData.positives.checkboxes.timeRespect ? 'checked' : ''}`}>
                    {formData.positives.checkboxes.timeRespect && <ClipboardCheck size={12} />}
                  </div>
                  <span className="checkbox-label">Respect du temps</span>
                </div>
                <div className="checkbox-wrapper" onClick={() => handleCheckboxChange('docsQuality')}>
                  <div className={`checkbox-custom ${formData.positives.checkboxes.docsQuality ? 'checked' : ''}`}>
                    {formData.positives.checkboxes.docsQuality && <ClipboardCheck size={12} />}
                  </div>
                  <span className="checkbox-label">Qualité des documents préparatoires</span>
                </div>
              </div>
              <div className="form-group full-width" style={{ marginTop: '16px' }}>
                <label className="form-label">Commentaires complémentaires</label>
                <textarea 
                  className="form-textarea" 
                  value={formData.positives.comment}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    positives: { ...prev.positives, comment: e.target.value }
                  }))}
                  placeholder="Précisez les points positifs remarqués..."
                  rows="3"
                />
              </div>
            </div>

            {/* 5. DIFFICULTES RENCONTREES */}
            <div className="form-section">
              <div className="form-section-title">
                <AlertTriangle size={18} /> 5. Difficultés rencontrées
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Point identifié</th>
                      <th>Cause probable</th>
                      <th>Impact</th>
                      <th style={{ width: '60px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.difficulties.map((diff, idx) => (
                      <tr key={diff.id || idx}>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={diff.point} 
                            onChange={(e) => handleDifficultyChange(diff.id, 'point', e.target.value)}
                            placeholder="Difficulté identifiée..."
                          />
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={diff.cause} 
                            onChange={(e) => handleDifficultyChange(diff.id, 'cause', e.target.value)}
                            placeholder="Cause probable..."
                          />
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={diff.impact} 
                            onChange={(e) => handleDifficultyChange(diff.id, 'impact', e.target.value)}
                            placeholder="Impact..."
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            type="button" 
                            className="btn btn-danger btn-icon-only"
                            onClick={() => removeDifficulty(diff.id)}
                            title="Supprimer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addDifficulty}>
                <Plus size={14} /> Ajouter une difficulté
              </button>
            </div>

            {/* 6. EVALUATION DE L'EFFICACITE */}
            <div className="form-section">
              <div className="form-section-title">
                <TrendingUp size={18} /> 6. Évaluation de l'efficacité de la réunion
              </div>
              <div className="table-container">
                <table className="eval-table">
                  <thead>
                    <tr>
                      <th style={{ width: '300px' }}>Critère</th>
                      <th style={{ width: '120px' }}>Note (/5)</th>
                      <th>Barre de progression</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { key: 'preparation', label: 'Préparation de la réunion' },
                      { key: 'objectives', label: 'Clarté des objectifs' },
                      { key: 'debates', label: 'Qualité des débats' },
                      { key: 'timeManagement', label: 'Gestion du temps' },
                      { key: 'decisions', label: 'Prise de décision' },
                      { key: 'followUp', label: 'Suivi des actions' }
                    ].map(crit => {
                      const score = formData.eval[crit.key] || 0
                      const scorePct = (score / 5) * 100
                      const fillClass = score >= 4 ? 'high' : score >= 3 ? 'medium' : 'low'
                      return (
                        <tr key={crit.key}>
                          <td className="eval-criteria">{crit.label}</td>
                          <td>
                            <input 
                              type="number" 
                              className="form-input score-input" 
                              value={score} 
                              min="0" 
                              max="5" 
                              onChange={(e) => handleEvalChange(crit.key, e.target.value)}
                            />
                          </td>
                          <td>
                            <div className="eval-score">
                              <div className="score-bar">
                                <div className={`score-bar-fill ${fillClass}`} style={{ width: `${scorePct}%` }}></div>
                              </div>
                              <span style={{ fontSize: '12px', color: '#64748b', minWidth: '30px' }}>{score}/5</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="global-rating-card">
                <div style={{ fontSize: '14px', color: '#64748b', marginBottom: '4px' }}>Note globale</div>
                <div style={{ fontSize: '40px', fontWeight: '700', color: '#1e5a8b' }}>{globalScore.toFixed(1)}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>sur 5</div>
                <div className="rating-stars">
                  {renderStars(globalScore)}
                </div>
              </div>
            </div>

            {/* 7. ENSEIGNEMENTS TIRES */}
            <div className="form-section">
              <div className="form-section-title">
                <Lightbulb size={18} /> 7. Enseignements tirés (Retour d'expérience)
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Ce qui a bien fonctionné</label>
                  <textarea 
                    className="form-textarea" 
                    value={formData.lessons.good}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      lessons: { ...prev.lessons, good: e.target.value }
                    }))}
                    placeholder="Décrivez les éléments positifs à conserver..."
                    rows="4"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Ce qui doit être amélioré</label>
                  <textarea 
                    className="form-textarea" 
                    value={formData.lessons.bad}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      lessons: { ...prev.lessons, bad: e.target.value }
                    }))}
                    placeholder="Décrivez les points à améliorer..."
                    rows="4"
                  />
                </div>
              </div>
            </div>

            {/* 8. PLAN D'AMELIORATION */}
            <div className="form-section">
              <div className="form-section-title">
                <ClipboardCheck size={18} /> 8. Plan d'amélioration
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Action d'amélioration</th>
                      <th>Responsable</th>
                      <th style={{ width: '180px' }}>Échéance</th>
                      <th style={{ width: '60px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.improvements.map((imp, idx) => (
                      <tr key={imp.id || idx}>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={imp.action} 
                            onChange={(e) => handleImprovementChange(imp.id, 'action', e.target.value)}
                            placeholder="Action corrective..."
                          />
                        </td>
                        <td>
                          <select 
                            className="form-select"
                            value={imp.responsible}
                            onChange={(e) => handleImprovementChange(imp.id, 'responsible', e.target.value)}
                          >
                            <option value="">-- Choisir un responsable --</option>
                            {users.map(u => <option key={u.id} value={u.name || u.email}>{u.name || u.email}</option>)}
                            {participants.map(p => <option key={p.id} value={p.fullName || p.name}>{p.fullName || p.name}</option>)}
                          </select>
                        </td>
                        <td>
                          <input 
                            type="date" 
                            className="form-input" 
                            value={imp.dueDate} 
                            onChange={(e) => handleImprovementChange(imp.id, 'dueDate', e.target.value)}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            type="button" 
                            className="btn btn-danger btn-icon-only"
                            onClick={() => removeImprovement(imp.id)}
                            title="Supprimer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addImprovement}>
                <Plus size={14} /> Ajouter une action
              </button>
            </div>

            {/* 9. CONCLUSION */}
            <div className="form-section">
              <div className="form-section-title">
                <Flag size={18} /> 9. Conclusion
              </div>
              <div className="form-group full-width">
                <label className="form-label">Principaux messages à retenir</label>
                <textarea 
                  className="form-textarea" 
                  value={formData.conclusion.message}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    conclusion: { ...prev.conclusion, message: e.target.value }
                  }))}
                  placeholder="Synthèse des points essentiels..."
                  rows="3"
                />
              </div>
              <div className="form-grid" style={{ marginTop: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Rédigé par</label>
                  <input type="text" className="form-input" value={formData.conclusion.writer} readOnly />
                </div>
                <div className="form-group">
                  <label className="form-label">Date de rédaction</label>
                  <input type="text" className="form-input" value={formData.conclusion.writeDate} readOnly />
                </div>
              </div>
            </div>
          </div>

          <div className="card-footer">
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              {lastSaved ? `Dernière sauvegarde : ${lastSaved}` : 'Aucune sauvegarde locale'}
            </span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={handleCancel}>
                Annuler
              </button>
              <button type="button" className="btn btn-success" onClick={handleSave}>
                <Save size={16} /> Enregistrer le debriefing
              </button>
              <button type="button" className="btn btn-primary" onClick={exportToDoc}>
                <FileDown size={16} /> Exporter Word / DOC
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
