import React, { useState } from 'react';
import { X, Star, Loader2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../context/AuthContext.jsx';
import { showToastMessage } from './Toast.jsx';
import './SatisfactionSurveyModal.css';

export default function SatisfactionSurveyModal({ meetingId, onClose, inline = false }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  
  const [ratings, setRatings] = useState({
    roomCleanliness: 0,
    soundQuality: 0,
    internetReliability: 0,
    projectorFunctionality: 0
  });
  const [comments, setComments] = useState('');

  const handleRatingChange = (field, value) => {
    setRatings(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const payload = { ...ratings, comments };
      await apiFetch(`/api/meetings/${meetingId}/satisfaction`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSuccess(true);
      showToastMessage('Formulaire de satisfaction soumis avec succès.', 'success');
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err) {
      showToastMessage(err.message || 'Erreur lors de la soumission du formulaire', 'error');
      setLoading(false);
    }
  };

  const renderStars = (field, label) => (
    <div className="satisfaction-field">
      <label>{label}</label>
      <div className="stars-container">
        {[1, 2, 3, 4, 5].map(star => (
          <button 
            type="button" 
            key={star} 
            className={`star-btn ${ratings[field] >= star ? 'filled' : ''}`}
            onClick={() => handleRatingChange(field, star)}
          >
            <Star size={24} fill={ratings[field] >= star ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
    </div>
  );

  const content = (
    <div className={inline ? "satisfaction-inline" : "modal-content satisfaction-modal"}>
        <div className="modal-header">
          <h2>Formulaire de satisfaction</h2>
          {!inline && <button className="modal-close" onClick={onClose}><X size={20} /></button>}
        </div>
        
        {success ? (
          <div className="satisfaction-success">
            <CheckCircle2 size={48} color="#16a34a" />
            <h3>Merci pour votre retour !</h3>
            <p>Vos réponses ont bien été enregistrées.</p>
          </div>
        ) : (
          <form className="modal-form" onSubmit={handleSubmit}>
            <p className="satisfaction-intro">
              La réunion est maintenant terminée. En tant que responsable logistique, veuillez évaluer les conditions matérielles de la réunion.
            </p>
            
            {renderStars('roomCleanliness', 'Propreté de la salle')}
            {renderStars('soundQuality', 'Qualité du son')}
            {renderStars('internetReliability', 'Connexion Internet')}
            {renderStars('projectorFunctionality', 'État du vidéoprojecteur')}

            <div className="form-group form-full" style={{ marginTop: '1rem' }}>
              <label>Commentaires supplémentaires</label>
              <textarea 
                className="field-textarea"
                rows="4" 
                value={comments} 
                onChange={e => setComments(e.target.value)}
                placeholder="Remarques éventuelles sur la logistique..."
              />
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
                Ignorer
              </button>
              <button type="submit" className="btn-submit" disabled={loading}>
                {loading ? <Loader2 size={18} className="spin" /> : 'Soumettre'}
              </button>
            </div>
          </form>
        )}
    </div>
  );

  if (inline) return content;
  return <div className="modal-overlay">{content}</div>;
}
