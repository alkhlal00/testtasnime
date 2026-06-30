import { AlertTriangle, Trash2 } from "lucide-react";
import "./ConfirmDialog.css";
// ============ CONFIRM DIALOG ============
export function ConfirmDialog({ isOpen, onClose, onConfirm, title, message, confirmLabel = 'Confirmer', cancelLabel = 'Annuler', confirmColor = '#dc2626', icon: Icon = AlertTriangle }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="confirm-dialog-content" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-dialog-icon" style={{ backgroundColor: confirmColor + '15' }}>
          <Icon size={32} color={confirmColor} />
        </div>
        <h3 className="confirm-dialog-title">{title}</h3>
        <p className="confirm-dialog-message">{message}</p>
        <div className="confirm-dialog-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {cancelLabel}
          </button>
          <button 
            type="button" 
            className="btn-confirm" 
            style={{ backgroundColor: confirmColor, borderColor: confirmColor }}
            onClick={onConfirm}
          >
            {Icon && <Icon size={16} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}