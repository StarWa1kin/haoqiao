'use client'
import { motion, useReducedMotion } from 'motion/react'
import { useState, useEffect, useRef } from 'react'
import {
  Bookmark,
  Flame,
  ThumbsDown,
  Code2,
  Palette,
  BookOpen,
  Layers,
  Triangle,
  Frame,
  Github,
  Megaphone,
  X,
} from 'lucide-react'
import { api, date, domain, Status } from '../shared/ui'
export {
  api,
  date,
  domain,
  Form,
  Modal,
  Status,
  visText,
  localTime,
} from '../shared/ui'
export const catIcons = {
  设计创意: Palette,
  开发工具: Code2,
  效率办公: Layers,
  学习资源: BookOpen,
}
const ids: any = {
  figma: ['#22232a', 'figma'],
  github: ['#24252b', 'github'],
  notion: ['#f8f8f6', 'N'],
  linear: ['#655cdb', 'linear'],
  vercel: ['#19191b', 'vercel'],
  awwwards: ['#222', 'W.'],
  mdn: ['#262628', 'M'],
  framer: ['#177cfa', 'framer'],
  'are.na': ['#eee', '❖'],
  astro: ['#35264e', 'A'],
  obsidian: ['#7851bc', 'O'],
  freecodecamp: ['#18213a', 'ƒ'],
}
export function Logo({ s, large = false }) {
  const [bad, setBad] = useState(false)
  const cached = s.icon?.startsWith('data:image/')
  const [bg, mark] = (!cached && ids[s.id]) || ['#e8edff', Array.from(String(s.name))[0]]
  useEffect(() => setBad(false), [s.icon])
  return (
    <span
      aria-hidden
      className={'site-logo ' + (large ? 'detail-logo' : '')}
      style={{
        background: bg,
        color: ['N', '❖'].includes(mark)
          ? '#222'
          : ids[s.id]
            ? 'white'
            : '#4a51af',
      }}
    >
      {mark === 'figma' ? (
        <span className="figma-mark">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : mark === 'github' ? (
        <GitMark />
      ) : mark === 'linear' ? (
        <span className="linear-mark" />
      ) : mark === 'vercel' ? (
        <Triangle size={24} fill="currentColor" />
      ) : mark === 'framer' ? (
        <Frame size={23} />
      ) : (cached || !ids[s.id]) && s.icon && !bad ? (
        <img
          alt=""
          src={s.icon}
          referrerPolicy="no-referrer"
          onError={() => setBad(true)}
        />
      ) : (
        mark
      )}
    </span>
  )
}
function GitMark() {
  return <Github size={25} strokeWidth={2.4} />
}
function LevelSticker({ level }) {
  if (level !== '夯爆了' && level !== '拉完了') return null
  return (
    <span className="level-sticker">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        {level === '夯爆了' ? (
          <>
            <path fill="#ff5726" stroke="#fff4dc" strokeWidth="2.5" strokeLinejoin="round"
              d="M22 2C34 7 37 17 36 21L41 15Q52 43 24 45Q-2 44 6 18L12 23C11 14 23 12 22 2Z" />
            <path fill="#ffce42" d="M14 26Q23 22 25 13Q29 18 29 25L35 23C44 48 5 49 11 25Z" />
            <path fill="#55201a" d="M15 26L22 29Q15 34 15 26M34 26L27 29Q34 34 34 26M18 33Q24 35 31 32Q26 44 18 33" />
            <path fill="#ffac23" d="M9 3L11 8L16 10L11 12L9 17L7 12L2 10L7 8Z" />
          </>
        ) : (
          <>
            <path fill="#9185fa" stroke="#f4f1ff" strokeWidth="2.5"
              d="M6 28C6 4 38 4 39 28Q39 34 45 36Q49 42 35 41Q29 46 21 42Q0 45 3 38Z" />
            <path fill="#c8c2ff" d="M10 28C10 13 34 13 35 29Q41 40 23 38Q5 40 10 28" />
            <path fill="none" stroke="#34275d" strokeWidth="2.6" strokeLinecap="round"
              d="M13 25L18 29M18 25L13 29M26 25L31 29M31 25L26 29M19 35Q22 32 25 35" />
            <path fill="#74dfff" stroke="#edfbff" strokeWidth="1.6" d="M37 3Q27 17 37 17Q47 17 37 3Z" />
          </>
        )}
      </svg>
      {level}
    </span>
  )
}

export function Rating({ s, onRate, compact = false }) {
  if (!s?.rating || s.visibility !== 'published') return null
  const { level, choice, hype, flop } = s.rating
  return (
    <div className="rating" role="group" aria-label={s.name + ' 锐评'} data-level={level}>
      {!compact && <strong>{level}</strong>}
      <div className="rating-actions">
        <small>{choice ? '今日已评' : '锐评'}</small>
        <button type="button" disabled={!!choice} aria-pressed={choice === 'hype'}
          onClick={() => onRate(s.id, 'hype')}>
          <Flame size={15} />夯 {hype}
        </button>
        <button type="button" disabled={!!choice} aria-pressed={choice === 'flop'}
          onClick={() => onRate(s.id, 'flop')}>
          <ThumbsDown size={14} />拉 {flop}
        </button>
      </div>
    </div>
  )
}

export function Card({ s, follow, onRate, onFollow, onOpen, traffic = false }) {
  const reduced = useReducedMotion()
  return (
    <motion.article
      className="site-card"
      data-level={s.rating?.level}
      layout={reduced ? false : 'position'}
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0 : 0.18,
        layout: { type: 'spring', stiffness: 500, damping: 42 },
      }}
    >
      <div className="card-top">
        <Logo s={s} />
        <div>
          <h3>
            <a
              className="stretched"
              href={'/sites/' + s.id}
              onClick={(e) => {
                if (!e.ctrlKey && !e.metaKey) {
                  e.preventDefault()
                  onOpen(e)
                }
              }}
            >
              {s.name}
            </a>
          </h3>
          <small className="domain">{domain(s.url)}</small>
        </div>
        <LevelSticker level={s.rating?.level} />
        <button
          type="button"
          className="card-bookmark"
          aria-label={(follow ? '取消关注 ' : '关注 ') + s.name}
          aria-pressed={follow}
          onClick={onFollow}
        >
          <motion.span
            className="bookmark-mark"
            initial={false}
            animate={{ scale: follow && !reduced ? [1, 1.22, 1] : 1 }}
            transition={{ duration: 0.22 }}
          >
            <Bookmark fill={follow ? 'currentColor' : 'none'} size={17} />
          </motion.span>
        </button>
      </div>
      <p className="card-text">{s.description || '暂无站点介绍'}</p>
      <div className="card-foot">
        <span
          className={
            'category-tag cat-' + Object.keys(catIcons).indexOf(s.category)
          }
        >
          {s.category}
        </span>
        <Rating s={s} onRate={onRate} compact />
        <span className="card-health" title={'最近检测 ' + date(s.checked)}>
          {s.checked > 0 && (
            <time
              className="card-checked"
              dateTime={new Date(s.checked).toISOString()}
            >
              {new Date(s.checked).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              })}
            </time>
          )}
          <Status s={s} />
        </span>
      </div>
    </motion.article>
  )
}
export function track(event, params = {}) {
  try {
    let visitor = localStorage.getItem('sx-visitor')
    if (!visitor) {
      visitor = crypto.randomUUID()
      localStorage.setItem('sx-visitor', visitor)
    }
    void api('track', {
      visitor,
      source: document.referrer,
      ...event,
      ...params,
    }).catch(() => {})
  } catch {}
}
export function SponsorList({ items, view, path, site, contact }) {
  const [closed, setClosed] = useState(false)
  if (closed || !items.length) return null
  return (
    <section className="sponsor-list" aria-label="赞助商列表">
      <header>
        <h2>赞助商列表</h2>
        <button type="button" onClick={contact}>成为赞助商</button>
        <button type="button" aria-label="关闭赞助商列表" onClick={() => setClosed(true)}>
          <X size={15} />
        </button>
      </header>
      <div className="sponsor-grid">
        {items.map(ad => (
          <Ad key={ad.id} ad={ad} view={view} path={path} site={site} />
        ))}
      </div>
    </section>
  )
}

export function Ad({ ad, view, path, site = '' }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const send = (kind: string) =>
    track({
      kind,
      path,
      site,
      creative: ad.creative,
      event:
        kind === 'click'
          ? crypto.randomUUID()
          : view + ':' + ad.placement + ':' + ad.creative,
    })
  useEffect(() => {
    if (!ad || !view || !ref.current) return
    const o = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        send('impression')
        o.disconnect()
      }
    })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [ad?.creative, view, path])
  if (!ad) return null
  return (
    <a
      className={ad.placement === 'home' ? 'ad' : 'sponsor-card'}
      ref={ref}
      href={ad.link}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={() => send('click')}
    >
      {ad.placement === 'home' ? (
        <img key={ad.creative} src={ad.image} alt={ad.name} />
      ) : (
        <>
          <img src={ad.image} alt="" loading="lazy" />
          <div>
            <strong>{ad.name}</strong>
            <small><Megaphone size={12} />赞助</small>
            <p>{ad.description || domain(ad.link)}</p>
          </div>
        </>
      )}
    </a>
  )
}
