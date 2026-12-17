'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { RatingFace } from './rating-face'

type Burst = { x: number; y: number; hype: boolean; id: number }

function VoteBurst({ x, y, hype }: Burst) {
  const colors = hype
    ? ['#ff4521', '#ffae00', '#ff7094', '#ffda32']
    : ['#6554ff', '#47d5ff', '#bd69ff', '#78acff']
  const offset = Math.max(78 - x, Math.min(0, window.innerWidth - x - 78))
  return (
    <span aria-hidden="true" className="vote-burst" data-vote={hype ? 'hype' : 'flop'}
      style={{ left: x, top: y, color: colors[0] }}>
      {Array.from({ length: 24 }, (_, i) => {
        const angle = i * Math.PI / 12
        const radius = 62 + (i * 37) % 67
        return (
          <i key={i} style={{
            '--dx': Math.cos(angle) * radius + 'px',
            '--dy': Math.sin(angle) * radius + (hype ? -42 : 32) + 'px',
            '--spin': i * 41 + 'deg',
            color: colors[i % 4],
            animationDelay: (i % 5) * 23 + 'ms',
          } as CSSProperties} />
        )
      })}
      <b style={{ left: offset, top: y < 120 ? 66 : -66 }}>
        <RatingFace hype={hype} />
        {hype ? '夯！' : '拉！'}
      </b>
    </span>
  )
}

// Keep the feedback at viewport coordinates so a click remains visible even
// when its button closes a dialog or immediately navigates to another page.
export default function InteractionFeedback() {
  const [burst, setBurst] = useState<Burst | null>(null)
  useEffect(() => {
    if (!burst) return
    const timer = window.setTimeout(() => setBurst(null), 1000)
    return () => window.clearTimeout(timer)
  }, [burst])
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pulses = new Set<HTMLElement>()
    let forwardedControl: HTMLElement | null = null

    function feedback(event: MouseEvent | Event) {
      const target = event.target
      if (!(target instanceof Element)) return
      const click = event instanceof MouseEvent ? event : null
      const control = target.closest<HTMLElement>(
        'button, a[href], input, select, textarea, summary, label, [role="button"]',
      )
      if (control?.matches(':disabled, [aria-disabled="true"]')) return
      if (click?.detail === 0 && target === forwardedControl) return
      if (control instanceof HTMLLabelElement) {
        forwardedControl = control.control
        queueMicrotask(() => {
          forwardedControl = null
        })
      }

      const rect = (control || target).getBoundingClientRect()
      const vote = control?.dataset.vote
      if (vote && !reduced.matches) {
        setBurst({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          hype: vote === 'hype',
          id: event.timeStamp,
        })
        return
      }
      const pointer = click && click.detail > 0
      const x = pointer ? click.clientX : rect.left + rect.width / 2
      const y = pointer ? click.clientY : rect.top + rect.height / 2
      const pulse = document.createElement('span')
      pulse.className = 'activation-pulse'
      pulse.setAttribute('aria-hidden', 'true')
      pulse.inert = true
      pulse.style.left = x + 'px'
      pulse.style.top = y + 'px'
      document.body.append(pulse)
      pulses.add(pulse)
      const remove = () => {
        pulse.remove()
        pulses.delete(pulse)
      }
      const frames = reduced.matches
        ? [{ opacity: 0.5 }, { opacity: 0 }]
        : [
            { opacity: 0.9, scale: '0.34' },
            { opacity: 0, scale: '1.28' },
          ]
      const animation = pulse.animate(frames, {
        duration: reduced.matches ? 100 : 270,
        easing: 'cubic-bezier(.22,.7,.28,1)',
      })
      animation.onfinish = remove
      animation.oncancel = remove
    }
    function choice(event: Event) {
      if (
        event.target instanceof HTMLSelectElement ||
        (event.target instanceof HTMLInputElement &&
          event.target.type === 'file')
      ) {
        feedback(event)
      }
    }
    document.addEventListener('click', feedback, true)
    document.addEventListener('auxclick', middleClick, true)
    document.addEventListener('change', choice, true)
    function middleClick(event: MouseEvent) {
      if (
        event.button === 1 &&
        event.target instanceof Element &&
        event.target.closest('a[href]')
      )
        feedback(event)
    }
    return () => {
      document.removeEventListener('click', feedback, true)
      document.removeEventListener('auxclick', middleClick, true)
      document.removeEventListener('change', choice, true)
      pulses.forEach((pulse) => pulse.remove())
    }
  }, [])
  return burst && <VoteBurst key={burst.id} {...burst} />
}
