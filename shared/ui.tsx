'use client'

import { useState, useId, type ReactNode, type InputHTMLAttributes } from 'react'
import { ModalOverlay, Modal as Surface, Dialog } from 'react-aria-components'
import { Choice, DateControl, ArtworkInput, Stepper } from './controls'
import { X } from 'lucide-react'

export async function api(path: string, body?: any) {
  const r = await fetch(
    '/api/' + path,
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Site-Index': '1' },
          body: JSON.stringify(body),
          keepalive: path === 'track',
        },
  )
  const d = await r.json()
  if (!r.ok) throw new Error(d.error || '请求失败')
  return d
}
export const date = (v: number) =>
  v
    ? new Date(Number(v)).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : '尚未检测'
export const domain = (u: string) => {
  try {
    return new URL(u).hostname
  } catch {
    return u
  }
}
export const statusText = {
  healthy: '运行正常',
  pending: '待检测',
  error: '访问异常',
  restricted: '检测受限',
}
export const visText = {
  published: '已上架',
  private: '私有',
  pending: '待审核',
  offline: '已下架',
  rejected: '已驳回',
}
export function Status({ s }) {
  return (
    <span className={'status ' + s.status}>
      <i />
      {statusText[s.status] || '待检测'}
    </span>
  )
}
export function Modal({ title, close, children, heading = null as ReactNode, className = '',
  onEnter = undefined as ((element: HTMLElement) => void) | undefined }) {
  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) close()
      }}
      className="sx-overlay"
    >
      <Surface className={`modal sx-surface ${className}`} onEnter={onEnter}>
        <Dialog aria-label={title} className="sx-dialog">
          <div className="section-head">
            {heading ?? <h2>{title}</h2>}
            <button className="icon-btn" aria-label="关闭" onClick={close}>
              <X />
            </button>
          </div>
          {children}
        </Dialog>
      </Surface>
    </ModalOverlay>
  )
}
export type Field = {
  renderInput?: (props: InputHTMLAttributes<HTMLInputElement>) => ReactNode
  key: string
  label: string
  type?: string
  initial?: any
  options?: any[]
  required?: boolean
  maxLength?: number
  placeholder?: string
  min?: any
  max?: any
  hint?: string | ((values: Record<string, string>) => string)
}
export function Form({
  fields,
  save,
  button = '保存',
  children = null,
}: {
  fields: Field[]
  save: (v: any) => Promise<any>
  button?: ReactNode
  children?: any
}) {
  const prefix = useId()
  const [v, set] = useState<any>(() =>
    Object.fromEntries(
      fields.map((f) => [
        f.key,
        f.initial ??
          (f.type === 'select'
            ? (f.options?.[0]?.value ?? f.options?.[0])
            : ''),
      ]),
    ),
  )
  const [err, E] = useState(''),
    [busy, B] = useState(false)
  return (
    <form
      className="stack"
      onInvalidCapture={(e) => {
        e.preventDefault()
        const field = e.target as HTMLInputElement
        E(field.validationMessage || '请检查必填项和输入格式')
        field.focus()
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        B(true)
        E('')
        try {
          await save(v)
        } catch (x: any) {
          E(x.message)
        } finally {
          B(false)
        }
      }}
    >
      {fields.map((f) => {
        const id = prefix + '-' + f.key
        const update = (value: string) =>
          set((prev) => ({ ...prev, [f.key]: value }))
        const control = {
          label: f.label,
          id,
          value: v[f.key],
          onChange: update,
          required: f.required,
        }
        const plain = ![
          'select',
          'date',
          'datetime-local',
          'number',
          'file',
        ].includes(f.type)
        return (
          <div className="field" key={f.key}>
            {plain || f.type === 'file' ? (
              <label htmlFor={id} className="field-label">
                {f.label}
              </label>
            ) : (
              <span className="field-label">{f.label}</span>
            )}
            {f.type === 'select' ? (
              <Choice {...control} options={f.options || []} />
            ) : f.type === 'file' ? (
              <>
                <ArtworkInput key={!f.required && !v[f.key] ? 'empty' : 'upload'} {...control} onError={E} />
                {!f.required && v[f.key] && (
                  <button type="button" className="btn" onClick={() => {
                    update('')
                    E('')
                  }}>
                    移除图片
                  </button>
                )}
              </>
            ) : f.type === 'date' || f.type === 'datetime-local' ? (
              <DateControl
                {...control}
                withTime={f.type === 'datetime-local'}
              />
            ) : f.type === 'number' ? (
              <Stepper {...control} min={f.min} max={f.max} />
            ) : f.type === 'textarea' ? (
              <textarea
                placeholder={f.placeholder}
                maxLength={f.maxLength}
                className="sx-text"
                id={id}
                required={f.required}
                value={v[f.key]}
                onChange={(e) => update(e.target.value)}
              />
            ) : (
              (f.renderInput ?? ((props) => <input {...props} />))({
                className: 'sx-text',
                id,
                maxLength: f.maxLength,
                type: f.type || 'text',
                min: f.min,
                max: f.max,
                autoComplete: f.type === 'password' ? 'current-password' : undefined,
                required: f.required,
                placeholder: f.placeholder,
                value: v[f.key],
                onChange: (e) => update(e.target.value),
              })
            )}
            {f.hint && <small className="muted">{typeof f.hint === 'function' ? f.hint(v) : f.hint}</small>}
          </div>
        )
      })}
      {children}
      {err && (
        <p role="alert" className="error">
          {err}
        </p>
      )}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? '提交中…' : button}
      </button>
    </form>
  )
}
export const localTime = (v = Date.now()) =>
  new Date(v - new Date(v).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
