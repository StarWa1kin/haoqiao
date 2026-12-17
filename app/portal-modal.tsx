import type { ReactNode } from 'react'
import { Modal } from './ui'
import './portal-modal.css'

export default function PortalModal({ name, logo, title, greeting, subtitle, close, children }: {
  name: string
  logo?: string
  title: string
  greeting?: string
  subtitle?: string
  close: () => void
  children: ReactNode
}) {
  const heading = (
    <div className="portal-heading">
      <div className="portal-brand">
        <img src={logo || '/icon.png'} alt="" />
        <strong>{name}</strong>
      </div>
      <h2>{greeting || title}</h2>
      {subtitle && <p>{subtitle}</p>}
      <svg className="portal-sun" viewBox="0 0 170 145" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round">
          <g transform="translate(89 107) rotate(12)">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={`rotate(${30 * i})`} d="M0-65v-12" />
            ))}
            <circle r="55" fill="#fff9ec" />
            <path d="M-21-18v10M5-18v10M-29 4Q-9 35 16 1" strokeWidth="5" />
            <path d="M-34-2h4M18-4h4" stroke="#ff9877" strokeWidth="8" />
          </g>
          <path d="M17 13q2 13 12 15-10 2-12 15-2-13-12-15 10-2 12-15Z" fill="#ff941f" strokeWidth="2" />
        </g>
      </svg>
    </div>
  )
  return (
    <Modal className={subtitle ? 'portal-modal auth-modal' : 'portal-modal task-modal'}
      title={title} heading={heading} close={close}>
      {children}
    </Modal>
  )
}
