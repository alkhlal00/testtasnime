import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ClipboardCheck, MapPin, Calendar, Clock, Loader2, Check, X, Plus } from 'lucide-react';
import { showToastMessage } from '../components/Toast.jsx';

const API_BASE_URL = 'http://172.16.20.45:8081';

export default function LogisticsDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [logisticsItems, setLogisticsItems] = useState([]);
  
  // State for the inspection form
  const [inspectionResults, setInspectionResults] = useState({});
  const [inspectionNotes, setInspectionNotes] = useState({});
  const [customIssues, setCustomIssues] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Redirect if not LOGISTICS (or admin)
  useEffect(() => {
    if (user && user.role !== 'LOGISTICS' && user.role !== 'ADMIN' && user.role !== 'SECRETARY') {
      navigate('/');
    }
  }, [user, navigate]);

  useEffect(() => {
    fetchMeetings();
    fetchLogisticsItems();
  }, []);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('auth_token');
    return {
      'accept': '*/*',
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  const fetchMeetings = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/meetings`, {
        headers: getAuthHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch meetings');
      const data = await response.json();
      
      const upcoming = data
        .map(wrapper => wrapper.data || wrapper)
        .filter(m => ['SCHEDULED', 'PLANNED'].includes(m.status));
        
      setMeetings(upcoming);
    } catch (err) {
      console.error(err);
      showToastMessage('Erreur de chargement des réunions', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchLogisticsItems = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/logistics/items`, {
        headers: getAuthHeaders()
      });
      if (!response.ok) throw new Error('Failed to fetch catalog');
      const data = await response.json();
      setLogisticsItems(data);
    } catch (err) {
      console.error(err);
      showToastMessage('Erreur de chargement du catalogue logistique', 'error');
    }
  };

  const handleSelectMeeting = (meeting) => {
    setSelectedMeeting(meeting);
    const initialResults = {};
    const initialNotes = {};
    logisticsItems.forEach(item => {
      initialResults[item.id] = true;
      initialNotes[item.id] = '';
    });
    setInspectionResults(initialResults);
    setInspectionNotes(initialNotes);
    setCustomIssues([]);
  };

  const handleAddCustomIssue = () => {
    setCustomIssues([...customIssues, '']);
  };

  const updateCustomIssue = (index, value) => {
    const newIssues = [...customIssues];
    newIssues[index] = value;
    setCustomIssues(newIssues);
  };
  
  const removeCustomIssue = (index) => {
    setCustomIssues(customIssues.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!selectedMeeting) return;
    setSubmitting(true);
    try {
      const checks = Object.keys(inspectionResults).map(itemId => ({
        logisticsItemId: parseInt(itemId, 10),
        isWorking: inspectionResults[itemId],
        issueDescription: !inspectionResults[itemId] ? inspectionNotes[itemId] : null
      }));

      const validCustomIssues = customIssues.filter(i => i.trim() !== '');
      let notes = '';
      if (validCustomIssues.length > 0) {
        notes = "Problèmes supplémentaires signalés:\n- " + validCustomIssues.join('\n- ');
      }

      const payload = { checks, notes };

      const response = await fetch(`${API_BASE_URL}/api/logistics/meetings/${selectedMeeting.id}/pre-inspection`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error('Failed to submit inspection');
      
      showToastMessage('Inspection validée avec succès', 'success');
      
      setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, roomStatus: 'ISSUE_REPORTED' } : m));
      fetchMeetings();
      setSelectedMeeting(null);
    } catch (err) {
      console.error(err);
      showToastMessage('Erreur lors de la validation', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <Loader2 size={32} className="spin" color="#3b82f6" />
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <ClipboardCheck size={28} color="#3b82f6" />
        <h1 style={{ fontSize: '1.75rem', color: '#1e293b', margin: 0 }}>Inspections des Salles</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedMeeting ? '1fr 1fr' : '1fr', gap: '2rem' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', color: '#475569', marginBottom: '1rem' }}>Réunions à venir</h2>
          {meetings.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '8px', color: '#64748b' }}>
              Aucune réunion planifiée.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {meetings.map(meeting => (
                <div 
                  key={meeting.id}
                  onClick={() => handleSelectMeeting(meeting)}
                  style={{
                    padding: '1.25rem',
                    backgroundColor: '#fff',
                    borderRadius: '12px',
                    border: selectedMeeting?.id === meeting.id ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                    boxShadow: selectedMeeting?.id === meeting.id ? '0 4px 6px -1px rgb(59 130 246 / 0.1)' : '0 1px 3px 0 rgb(0 0 0 / 0.1)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <h3 style={{ fontSize: '1.1rem', margin: '0 0 0.75rem 0', color: '#0f172a' }}>
                    {meeting.objet || 'Sans titre'}
                  </h3>
                  <div style={{ display: 'flex', gap: '1rem', color: '#64748b', fontSize: '0.9rem', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <MapPin size={16} /> {meeting.room || 'Non définie'}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Calendar size={16} /> {meeting.date}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Clock size={16} /> {meeting.startTime?.substring(0,5)}
                    </span>
                  </div>
                  {meeting.roomStatus && meeting.roomStatus !== 'UNCHECKED' && (
                    <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', fontWeight: '500', color: meeting.roomStatus === 'READY' ? '#16a34a' : '#dc2626' }}>
                      Statut: {meeting.roomStatus === 'READY' ? 'Prête' : 'Problème signalé'}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedMeeting && (
          <div style={{ backgroundColor: '#fff', padding: '2rem', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', alignSelf: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', color: '#1e293b', margin: '0 0 0.5rem 0' }}>Inspection: {selectedMeeting.room || 'Salle'}</h2>
                <p style={{ color: '#64748b', margin: 0, fontSize: '0.9rem' }}>{selectedMeeting.objet}</p>
              </div>
              <button onClick={() => setSelectedMeeting(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
              {logisticsItems.length === 0 ? (
                <p style={{ color: '#94a3b8' }}>Aucun critère d'inspection défini.</p>
              ) : (
                logisticsItems.map(item => (
                  <div key={item.id} style={{ padding: '1rem', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#f8fafc' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <span style={{ fontWeight: '500', color: '#334155' }}>{item.name}</span>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="button"
                          style={{
                            padding: '0.4rem 0.75rem',
                            borderRadius: '6px',
                            border: '1px solid',
                            backgroundColor: inspectionResults[item.id] ? '#dcfce7' : '#fff',
                            borderColor: inspectionResults[item.id] ? '#16a34a' : '#cbd5e1',
                            color: inspectionResults[item.id] ? '#16a34a' : '#64748b',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontSize: '0.85rem'
                          }}
                          onClick={() => setInspectionResults(prev => ({ ...prev, [item.id]: true }))}
                        >
                          <Check size={14} /> Conforme
                        </button>
                        <button
                          type="button"
                          style={{
                            padding: '0.4rem 0.75rem',
                            borderRadius: '6px',
                            border: '1px solid',
                            backgroundColor: !inspectionResults[item.id] ? '#fee2e2' : '#fff',
                            borderColor: !inspectionResults[item.id] ? '#dc2626' : '#cbd5e1',
                            color: !inspectionResults[item.id] ? '#dc2626' : '#64748b',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontSize: '0.85rem'
                          }}
                          onClick={() => setInspectionResults(prev => ({ ...prev, [item.id]: false }))}
                        >
                          <X size={14} /> Problème
                        </button>
                      </div>
                    </div>
                    {!inspectionResults[item.id] && (
                      <textarea
                        value={inspectionNotes[item.id] || ''}
                        onChange={(e) => setInspectionNotes(prev => ({ ...prev, [item.id]: e.target.value }))}
                        placeholder="Décrire le problème..."
                        style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', minHeight: '60px', fontFamily: 'inherit', boxSizing: 'border-box' }}
                      />
                    )}
                  </div>
                ))
              )}

              {/* Custom Issues */}
              {customIssues.length > 0 && (
                <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: '1rem' }}>
                  <h4 style={{ color: '#475569', margin: '0 0 1rem 0', fontSize: '0.95rem' }}>Problèmes supplémentaires signalés</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {customIssues.map((issue, index) => (
                      <div key={index} style={{ display: 'flex', gap: '0.5rem' }}>
                        <textarea
                          value={issue}
                          onChange={(e) => updateCustomIssue(index, e.target.value)}
                          placeholder="Décrire l'autre problème..."
                          style={{ flex: 1, padding: '0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', minHeight: '60px', fontFamily: 'inherit', boxSizing: 'border-box' }}
                        />
                        <button 
                          onClick={() => removeCustomIssue(index)}
                          style={{ alignSelf: 'flex-start', padding: '0.5rem', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button 
                onClick={handleAddCustomIssue}
                style={{ 
                  display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#3b82f6', 
                  background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: '500' 
                }}
              >
                <Plus size={16} /> Signaler un autre problème
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem' }}>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem',
                  padding: '0.75rem 2rem', borderRadius: '6px', border: 'none',
                  backgroundColor: '#3b82f6', color: '#fff', fontWeight: '500', cursor: submitting ? 'not-allowed' : 'pointer',
                  opacity: submitting ? 0.7 : 1
                }}
              >
                {submitting ? <Loader2 size={18} className="spin" /> : <ClipboardCheck size={18} />}
                Valider l'inspection
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
