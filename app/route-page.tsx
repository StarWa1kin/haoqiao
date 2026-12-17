'use client'

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type ReactNode } from 'react'
import { motion, useIsPresent, usePresence, usePresenceData, useReducedMotion } from 'motion/react'

export type PageTransition = {
  direction: number
  origin?: { x: number; y: number }
  scrollY?: number
}

type PageProps = { children: ReactNode; transition: PageTransition }

const expandMs = 420
const collapseMs = 360

const pages = {
  enter: ({ direction }: PageTransition) => ({ opacity: 0.35, x: direction * 18 }),
  current: { opacity: 1, x: 0 },
  leave: ({ direction, origin, scrollY }: PageTransition) =>
    origin
      ? { opacity: [1, 1, 0], y: -scrollY, transition: {
          opacity: { duration: expandMs / 1000, times: [0, 0.86, 1] },
          y: { duration: 0 },
        } }
      : { opacity: 0, x: direction * -10, transition: { duration: 0.12 } },
}

export const SitePage = forwardRef<HTMLElement, PageProps>(function SitePage(
  { children, transition }, ref,
) {
  const main = useRef<HTMLElement>(null)
  const rim = useRef<SVGCircleElement>(null)
  useImperativeHandle(ref, () => main.current, [])
  const [present, remove] = usePresence()
  const reduced = useReducedMotion()
  const navigation = usePresenceData() as PageTransition
  const offset = present ? 0 : navigation?.scrollY ?? 0
  const point = transition.origin
  const running = useRef<{ page: Animation; ring: Animation }>(null)

  useLayoutEffect(() => {
    const el = main.current
    const ring = rim.current
    const previous = running.current
    if (reduced || !el.animate || (present && !point)) {
      previous?.page.cancel()
      previous?.ring.cancel()
      if (!present) remove()
      return
    }

    // Keep the radius independent of late-loading content below the fold.
    const width = el.clientWidth
    const height = window.innerHeight - el.parentElement.getBoundingClientRect().top
    const x = point?.x ?? width / 2
    const y = point?.y ?? height / 2
    const origin = x + 'px ' + (y + offset) + 'px'
    const radius = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 6
    const frame = (scale: number, size: number) => ({
      transform: 'scale(' + scale + ')',
      clipPath: 'circle(' + size + 'px at ' + origin + ')',
    })
    let from = present ? 0 : radius
    const to = present ? radius : 0
    let scale = present ? 0.88 : 1
    // A quick reversal should continue from the frame currently on screen.
    if (previous?.page.playState === 'running') {
      const style = getComputedStyle(el)
      const match = style.clipPath.match(/^circle\(([\d.]+)px/)
      if (match) from = Number(match[1])
      scale = new DOMMatrix(style.transform).a
    }
    previous?.page.cancel()
    previous?.ring.cancel()
    el.style.transformOrigin = origin
    const timing: KeyframeAnimationOptions = {
      duration: present ? expandMs : collapseMs,
      easing: present ? 'cubic-bezier(.28,.18,.24,1)' : 'cubic-bezier(.46,.05,.46,1)',
      fill: present ? 'backwards' : 'both',
    }
    const animation = el.animate([frame(scale, from), frame(present ? 1 : 0.88, to)], timing)
    // Keep the blur constant and fade the glass layer, never the detail text.
    const glass = el.parentElement.querySelector('.route-glass')
    const frost = glass?.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.24 },
        { opacity: 1, offset: 0.58 },
        { opacity: 0 },
      ],
      { duration: timing.duration, easing: 'linear' },
    )
    // The outline and clip share one timeline, including interrupted transitions.
    const outline = ring.animate([from, to].map(size => ({
      transform: `translate(${x}px, ${y + offset}px) scale(${size / 100})`,
      visibility: 'visible',
    })), timing)
    running.current = { page: animation, ring: outline }
    animation.onfinish = () => {
      if (!present) remove()
    }
    return () => {
      animation.onfinish = null
      frost?.cancel()
    }
  }, [present, reduced, offset, point, remove])

  return (
    <main
      ref={main}
      className="main site-page"
      aria-hidden={present ? undefined : true}
      inert={!present}
      style={present ? undefined : { translate: '0 -' + offset + 'px' }}
    >
      {children}
      <svg className="site-rim" aria-hidden="true">
        <circle ref={rim} r="100" vectorEffect="non-scaling-stroke" />
      </svg>
    </main>
  )
})

export const RoutePage = forwardRef<HTMLElement, PageProps>(function RoutePage(
  { children, transition }, ref,
) {
  const present = useIsPresent()
  const reduced = useReducedMotion()
  return (
    <motion.main
      ref={ref}
      className="main"
      custom={transition}
      aria-hidden={present ? undefined : true}
      inert={!present}
      style={{ pointerEvents: present ? undefined : 'none' }}
      variants={pages}
      initial={reduced ? false : 'enter'}
      animate="current"
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : 'leave'}
      transition={{ duration: reduced ? 0 : 0.23, ease: [0.2, 0.75, 0.25, 1] }}
    >
      {children}
    </motion.main>
  )
})
