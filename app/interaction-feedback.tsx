'use client'

import { useEffect } from 'react'

// Keep the feedback at viewport coordinates so a click remains visible even
// when its button closes a dialog or immediately navigates to another page.
export default function InteractionFeedback() {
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
  return null
}
