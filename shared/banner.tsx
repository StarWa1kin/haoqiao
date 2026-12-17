'use client'

import type { MouseEventHandler, ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import {
  Braces,
  ChevronRight,
  Columns3,
  PenTool,
  Sparkles,
  Terminal,
} from 'lucide-react'

function Illustration({ index }: { index: number }) {
  const Icon = [PenTool, Terminal, Columns3][index]
  return (
    <div className="edition-illustration" aria-hidden="true">
      <div className="edition-glass rear" />
      <div className="edition-glass front">
        <div className="glass-toolbar">
          <i />
          <i />
          <i />
        </div>
        {index === 0 ? (
          <div className="glass-swatches">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : index === 1 ? (
          <div className="glass-code">
            <Braces size={30} />
            <div>
              <i />
              <i />
              <i />
            </div>
          </div>
        ) : (
          <div className="glass-board">
            <div />
            <div />
            <div />
          </div>
        )}
      </div>
      <div className="glass-tool">
        <Icon size={23} />
      </div>
    </div>
  )
}

export type Banner = {
  id?: string
  name?: string
  mode: 'image' | 'template'
  label: string
  title: string
  desc: string
  button: string
  kind: 'none' | 'category' | 'site' | 'url'
  target: string
  blank: boolean
  tone: number
  art: number
  image: string
  mobile: string
  overlay: boolean
  start: number
  end: number
  enabled?: boolean
  rank?: number
}

export function Slide({
  item,
  onOpen,
  children,
  mobile,
}: {
  item: Banner
  onOpen?: MouseEventHandler<HTMLButtonElement>
  children?: ReactNode
  mobile?: boolean
}) {
  const reduced = useReducedMotion()
  const photo = item.mode === 'image'
  const link = item.kind !== 'none'
  const targetX = useMotionValue(0),
    targetY = useMotionValue(0)
  const x = useSpring(targetX, { stiffness: 180, damping: 25 })
  const y = useSpring(targetY, { stiffness: 180, damping: 25 })
  function reset() {
    targetX.set(0)
    targetY.set(0)
  }
  return (
    <section
      className={
        'hero edition' +
        (photo ? (item.overlay ? ' photo' : ' photo plain') : '')
      }
      data-edition={item.tone}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse') return
        const rect = e.currentTarget.getBoundingClientRect()
        targetX.set(((e.clientX - rect.left) / rect.width - 0.5) * 22)
        targetY.set(((e.clientY - rect.top) / rect.height - 0.5) * 14)
      }}
      onPointerLeave={reset}
    >
      {photo && item.image && (
        <picture>
          {item.mobile && (
            <source
              media={
                mobile === undefined
                  ? '(max-width: 760px)'
                  : mobile
                    ? 'all'
                    : 'not all'
              }
              srcSet={item.mobile}
            />
          )}
          <img
            className="edition-cover"
            src={item.image}
            alt={item.overlay ? '' : item.title || '推荐图片'}
          />
        </picture>
      )}
      {(!photo || item.overlay) && (
        <div className="hero-content">
          {item.label && (
            <div className="hero-label">
              <Sparkles size={15} />
              {item.label}
            </div>
          )}
          <motion.div
            key={item.id}
            initial={reduced ? false : { opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: reduced ? 0 : 0.24 }}
          >
            <h2>{item.title}</h2>
            {item.desc && <p>{item.desc}</p>}
          </motion.div>
          {link && (
            <span className="hero-action">
              {item.button || '立即查看'}
              <ChevronRight size={15} />
            </span>
          )}
        </div>
      )}
      {!photo && (
        <motion.div
          className="edition-art"
          aria-hidden="true"
          style={{ x: reduced ? 0 : x, y: reduced ? 0 : y }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={item.id}
              initial={{
                opacity: 0,
                y: reduced ? 0 : 12,
                rotate: reduced ? 0 : 4,
              }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, y: reduced ? 0 : -6 }}
              transition={{ duration: reduced ? 0 : 0.22 }}
            >
              {item.image ? (
                <img src={item.image} alt="" />
              ) : (
                <Illustration index={item.art} />
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
      {link && onOpen && (
        <button
          type="button"
          className="edition-hit"
          aria-label={item.title || item.button || '查看推荐'}
          onClick={onOpen}
        />
      )}
      {children}
    </section>
  )
}
