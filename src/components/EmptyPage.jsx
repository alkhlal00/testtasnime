import React from 'react'
import { useLocation } from 'react-router-dom'
import { Construction } from 'lucide-react'
import './EmptyPage.css'

export default function EmptyPage({ title, description }) {
  return (
    <div className="empty-page">
      <div className="empty-page-icon">
        <Construction size={48} />
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      <span className="empty-page-hint">Cette page est en cours de développement. Vous pourrez personnaliser son contenu plus tard.</span>
    </div>
  )
}
