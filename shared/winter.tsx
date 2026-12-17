'use client'

import { Snowflake } from 'lucide-react'
import type { CSSProperties } from 'react'
import './winter.css'

// A start beyond 100% lets the flake drift off screen intact.
function meltStart(chance: number) {
  return chance < 0.5 ? 15 + chance * 136 + '%' : '110%'
}

// Stagger the flakes deterministically so server and client render the same sky.
const flakes = Array.from({ length: 82 }, (_, i) => {
  const speed = 9 + ((i * 17) % 13)
  const size = 3 + ((i * 7) % 5)
  return (
    <i
      key={i}
      style={{
        left: ((i * 61.8034) % 104) - 2 + '%',
        width: size,
        opacity: size / 10,
        '--melt-start': meltStart((i * 0.75487766) % 1),
        '--melt-duration': 120 / speed + '%',
        animationDuration: speed + 's',
        animationDelay: -((i * 0.41421) % 1) * speed + 's',
      } as CSSProperties}
      onAnimationIteration={({ animationName, currentTarget }) => {
        if (animationName === 'snow-melt') {
          currentTarget.style.setProperty('--melt-start', meltStart(Math.random()))
        }
      }}
    >
      {i % 4 === 0 && <Snowflake size={size + 8} />}
    </i>
  )
})

function Santa() {
  return (
    <svg viewBox="0 0 80 94" aria-hidden="true" fill="#fffaf0" stroke="#572d30"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="40" cy="88" rx="31" ry="4" fill="#684321" opacity=".2" stroke="none" />
      <path fill="#392a30" d="M23 78q-14 10 1 10h11v-9m21-1q14 10-1 10H44v-9" />
      <path fill="#de2739" d="M23 54Q8 56 7 73l10 2 2-6-2 12q22 6 45 0l-2-13 9-8-5-9-10 4Z" />
      <path fill="#175944" d="M7 70q-7 9 2 12 10 1 9-9Zm54-17q-3-9 2-9l3 3q3-13 10-3 4 8-9 15Z" />
      <path d="m59 54 4-4 9 9-5 5ZM5 70l1-6 13 4-2 6Z" />
      <path fill="#392a30" d="M18 70q22 4 43 0l1 7q-23 4-45 0Z" />
      <rect x="33" y="70" width="13" height="9" rx="2" fill="#ffcd50" />
      <path fill="#fffaf0" d="M15 33Q6 44 16 51q-1 9 9 10 3 6 9 5 6 7 13 0 9 0 11-8 12-5 6-16L58 30Z" />
      <rect x="18" y="25" width="42" height="29" rx="14" fill="#ffc49a" />
      <path d="M29 37v3m20-3v3" strokeWidth="3.8" />
      <path d="M23 44h4m24 0h4" stroke="#f47d72" strokeWidth="4" />
      <path d="M33 50q6 14 13 0" fill="#c73237" />
      <path d="M39 46c-10-4-11 6-18 4q5 10 18 3 14 7 19-3-7 2-19-4Z" />
      <ellipse cx="39" cy="45" rx="6" ry="4" fill="#ff9475" />
      <path d="M16 27Q28-8 58 8q12 5 12 19l-11-8 2 9Z" fill="#df2538" />
      <path d="M25 20q7-10 19-11" stroke="#ff7674" strokeWidth="3" />
      <path d="M16 24q23-7 45 0 7 5 0 11-22-6-45 0-7-5 0-11Z" />
      <circle cx="70" cy="29" r="7" />
      <path d="M23 27q-10-1-9-9 9 0 9 9 0-10 9-11 1 9-9 11" fill="#217c53" stroke="#155139" />
      <circle cx="23" cy="27" r="3" fill="#ed3237" />
    </svg>
  )
}

export default function Winter({ theme }: { theme: string }) {
  if (theme !== 'winter' && theme !== 'christmas') return null
  return (
    <>
      <div className="winter-snow" aria-hidden="true">{flakes}</div>
      <button
        className="winter-top"
        type="button"
        aria-label="点击回到顶部"
        onClick={() => window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant' : 'smooth',
        })}
      >
        <span aria-hidden="true" className="winter-tip">点击回到顶部</span>
        {theme === 'christmas' ? <Santa /> : <Snowman />}
      </button>
    </>
  )
}

function Snowman() {
  return (
    <svg viewBox="0 0 80 94" aria-hidden="true" fill="#fff" stroke="#285478"
      strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="40" cy="86" rx="31" ry="5" fill="#a9dbff" stroke="none" />
      <g stroke="#76462f" strokeWidth="3">
        <path d="M24 65 6 52m7 5-1-9M57 64l16-17m-6 6 9-1" />
      </g>
      <ellipse cx="40" cy="68" rx="24" ry="20" />
      <path d="M21 74Q39 90 62 65Q63 81 45 86Q27 88 21 74" fill="#cdeaff" stroke="none" />
      <path d="M51 54q5 14 15 14l-4 8Q47 74 44 56" fill="#f04f54" />
      <ellipse cx="40" cy="38" rx="21" ry="18" />
      <path d="M21 48q18 9 38 0q6 4 1 9-21 9-40 0-4-4 1-9Z" fill="#ff595b" />
      <path d="M46 53l2 6m4-7 2 5" stroke="#ffcd9f" />
      <g transform="rotate(-10 40 26)">
        <path d="M20 27Q22 5 41 8Q58 9 60 27" fill="#348cdf" />
        <path d="M30 22q1-8 6-11m6 0q4 5 5 11" stroke="#76caff" />
        <circle cx="41" cy="8" r="6" />
        <rect x="17" y="22" width="46" height="9" rx="4.5" fill="#86d9ff" />
      </g>
      <path d="M30 37v2m19-2v2" strokeWidth="3.6" />
      <path d="M38 40l9 2-9 2Z" stroke="#ed852b" fill="#ffac46" />
      <path d="M35 46q5 4 10 0" fill="none" />
      <path d="M25 43h4m22 0h4" stroke="#ffacac" strokeWidth="4" />
      <path d="M33 72l7-7 7 7m-7-6v13" stroke="#1266ac" strokeWidth="3.5" fill="none" />
    </svg>
  )
}
