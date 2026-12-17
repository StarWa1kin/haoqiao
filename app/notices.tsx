'use client'

import { useEffect, useState } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'
import { X } from 'lucide-react'
import { api } from '../shared/ui'
import './notices.css'

function Letter() {
  return (
    <svg className="notice-letter" viewBox="0 0 240 100" aria-hidden="true">
      <defs>
        <linearGradient id="letter-fold" x2="0" y2="1">
          <stop stopColor="#acaaff" /><stop offset="1" stopColor="#6154e8" />
        </linearGradient>
        <linearGradient id="letter-front" x2=".3" y2="1">
          <stop stopColor="#989aff" /><stop offset="1" stopColor="#5141d1" />
        </linearGradient>
        <path id="letter-star" d="M0-10Q1-1 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10" />
      </defs>
      <ellipse cx="120" cy="53" rx="109" ry="23" transform="rotate(-10 120 53)"
        fill="none" stroke="currentColor" strokeOpacity=".24" strokeDasharray="4 5" />
      <use href="#letter-star" x="54" y="28" fill="#ffb73c" />
      <use href="#letter-star" x="182" y="66" fill="#9992ff" />
      <circle cx="72" cy="72" r="3" fill="#a59bff" />
      <circle cx="202" cy="24" r="4" fill="#ffbd51" />
      <g transform="rotate(-8 120 52)">
        <path fill="#4336b2" d="M80 42L114 15Q120 10 126 15L160 42V81H80Z" />
        <rect x="88" y="24" width="64" height="54" rx="6" fill="#fff" />
        <path d="M99 36H125M99 45H139M99 54H132" stroke="#c6c5ff" strokeWidth="4" strokeLinecap="round" />
        <path fill="url(#letter-fold)" d="M80 42L120 67L160 42V81Q160 88 153 88H87Q80 88 80 81Z" />
        <path fill="url(#letter-front)" d="M81 84L114 60Q120 56 126 60L159 84Q158 88 153 88H87Q82 88 81 84" />
        <circle cx="150" cy="27" r="14" fill="#ffb336" stroke="#fff" strokeWidth="3" />
        <path d="M150 20V28M150 33V33.2" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </svg>
  )
}

type Notice = { id: string; title: string; body: string; start: number; end: number }

export default function NoticePopup({ close }: { close: () => void }) {
  const [rows, setRows] = useState<Notice[]>(null)
  useEffect(() => {
    if (rows?.length === 0) close()
  }, [rows, close])
  useEffect(() => {
    let version = 0
    let timer: ReturnType<typeof setTimeout>
    let expiry: ReturnType<typeof setTimeout>
    async function refresh() {
      const request = ++version
      clearTimeout(timer)
      const started = Date.now()
      try {
        const { notices, now, delay } = await api('notices')
        if (request !== version) return
        clearTimeout(expiry)
        // Keep expiring entries even if the next request stalls.
        function showActive() {
          const time = now + Date.now() - started
          const active = notices.filter(n => n.end > time)
          setRows(active)
          if (active.length)
            expiry = setTimeout(showActive, Math.min(...active.map(n => n.end)) - time)
        }
        showActive()
        timer = setTimeout(refresh, Math.max(100, delay - (Date.now() - started)))
      } catch {
        if (request !== version) return
        timer = setTimeout(refresh, 5000)
      }
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      version++
      clearTimeout(timer)
      clearTimeout(expiry)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  if (!rows?.length) return null
  return (
    <ModalOverlay className="notice-overlay" isOpen isDismissable onOpenChange={open => !open && close()}>
      <Modal className="notice-card">
        <Dialog className="notice-dialog" aria-label="公告通知">
          <button className="notice-close icon-btn" aria-label="关闭公告" onClick={close}><X size={18} /></button>
          <Letter />
          <h2>公告通知</h2>
          <div className="notice-list">
            {rows.map(n => (
              <article key={n.id}>
                <h3>{n.title}</h3>
                <div className="notice-body" dangerouslySetInnerHTML={{ __html: n.body }} />
              </article>
            ))}
          </div>
          <button className="btn primary notice-confirm" onClick={close}>我知道了</button>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
