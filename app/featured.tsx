'use client'

import { useState, useRef, useEffect } from 'react'
import { defaultAdSeconds } from '../shared/ads.mjs'
import { Megaphone, ChevronLeft, ChevronRight } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { Slide, type Banner } from '../shared/banner'
import { api } from '../shared/ui'
import { track, Ad } from './ui'

export default function Featured({
  initial,
  version,
  delay,
  view,
  path,
  onBrowse,
  nav,
}) {
  const [items, setItems] = useState<Banner[]>(initial)
  useEffect(() => {
    let active = true
    let currentVersion = version
    let timer: ReturnType<typeof setTimeout>
    let request = 0
    setItems(initial)
    async function refresh() {
      clearTimeout(timer)
      const seq = ++request
      if (document.hidden) return
      let wait = 30000
      try {
        const fresh = await api('banners?version=' + currentVersion)
        if (!active || seq !== request) return
        if (fresh.banners) setItems(fresh.banners)
        currentVersion = fresh.bannerVersion
        wait = fresh.bannerDelay
      } catch {}
      if (active && seq === request) timer = setTimeout(refresh, wait)
    }
    timer = setTimeout(refresh, Math.min(delay, 1000))
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [initial, version, delay])

  return (
    <Carousel items={items} view={view} path={path} onBrowse={onBrowse} nav={nav} />
  )
}

export function Sponsors({ items, view, path, seconds }) {
  return <Carousel items={items} view={view} path={path} seconds={seconds} sponsored />
}

function Carousel({ items, view, path, seconds = defaultAdSeconds, sponsored = false, onBrowse = null, nav = null }) {
  const [index, select] = useState(0)
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(false)
  const [hidden, setHidden] = useState(false)
  const reduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const touch = useRef(0)
  const swiped = useRef(false)
  const count = items.length
  const current = index < count ? index : 0
  const item = items[current]
  const next = (step: number) => select((current + step + count) % count)


  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  useEffect(() => {
    if (!count) return
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [count])
  useEffect(() => {
    if (sponsored || !visible || hidden || !view || !item || document.hidden) return
    track({
      kind: 'impression',
      placement: 'banner',
      path,
      creative: item.id,
      event: view + ':banner:' + item.id,
    })
  }, [sponsored, item?.id, view, visible, hidden, path])
  useEffect(() => {
    if (
      count < 2 ||
      hover ||
      hidden ||
      focused ||
      !visible ||
      reduced
    )
      return
    const timer = setTimeout(() => next(1), seconds * 1000)
    return () => clearTimeout(timer)
  }, [seconds, current, count, hover, hidden, focused, visible, reduced])
  if (!item) return null
  function open(event) {
    if (swiped.current) return
    track({
      kind: 'click',
      placement: 'banner',
      path,
      creative: item.id,
      event: crypto.randomUUID(),
    })
    const url =
      item.kind === 'category'
        ? '/?category=' + encodeURIComponent(item.target)
        : item.kind === 'site'
          ? '/sites/' + encodeURIComponent(item.target)
          : item.target
    if (item.blank) window.open(url, '_blank', 'noopener,noreferrer')
    else if (item.kind === 'category') onBrowse(item.target)
    else if (item.kind === 'site') nav(url, event)
    else window.location.assign(url)
  }
  const controls = count > 1 && (
      <div className="hero-dots">
        <button aria-label={sponsored ? '上一条广告' : '上一张'} onClick={() => next(-1)}>
          <ChevronLeft size={16} />
        </button>
        {items.map((b, i) => (
          <button
            key={b.id}
            aria-label={'切换到' + (b.title || b.name || '第' + (i + 1) + '张')}
            aria-current={current === i}
            className={'hero-dot ' + (current === i ? 'active' : '')}
            onClick={() => select(i)}
          />
        ))}
        <button aria-label={sponsored ? '下一条广告' : '下一张'} onClick={() => next(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
  )
  return (
    <div
      ref={ref}
      className={sponsored ? 'sponsor-carousel' : 'banner-carousel'}
      role="region"
      aria-label={sponsored ? '赞助广告' : '精选轮播'}
      onClickCapture={(e) => {
        if (swiped.current) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      onPointerEnter={(e) => setHover(e.pointerType === 'mouse')}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      onPointerDown={() => (swiped.current = false)}
      onKeyDown={() => (swiped.current = false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current
        if (count > 1 && Math.abs(dx) > 48) {
          swiped.current = true
          next(dx < 0 ? 1 : -1)
        }
      }}
    >
      {sponsored ? (
        <>
          <div className="sponsor-heading">
            <span><Megaphone size={13} /> 赞助</span>
            {controls}
          </div>
          <Ad ad={item} view={view} path={path} />
        </>
      ) : (
        <Slide item={item} onOpen={open}>{controls}</Slide>
      )}
    </div>
  )
}
