'use client'

import { useEffect, useRef, useState } from 'react'
import { Bold, Italic, Underline, List, ListOrdered, Link, Unlink, Plus, Heading3, Pilcrow } from 'lucide-react'
import { Modal, localTime } from '../../shared/ui'

const tools = [
  ['正文', 'formatBlock', Pilcrow, 'p'],
  ['小标题', 'formatBlock', Heading3, 'h3'],
  ['加粗', 'bold', Bold],
  ['斜体', 'italic', Italic],
  ['下划线', 'underline', Underline],
  ['项目列表', 'insertUnorderedList', List],
  ['编号列表', 'insertOrderedList', ListOrdered],
  ['添加链接', 'createLink', Link],
  ['取消链接', 'unlink', Unlink],
] as const

function Editor({ item, ctx, close }) {
  const editor = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { editor.current.innerHTML = item.body || '' }, [item])

  function format(command: string, value?: string) {
    editor.current.focus()
    if (command === 'createLink') {
      if (window.getSelection()?.isCollapsed) return setError('请先选中要添加链接的文字')
      value = window.prompt('输入链接地址', 'https://')?.trim()
      if (!value) return
      if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return setError('请输入完整的 HTTP 或 HTTPS 地址')
    }
    setError('')
    document.execCommand(command, false, value)
  }

  return (
    <Modal title={item.id ? '编辑公告' : '新建公告'} close={close}>
      <form className="stack" onSubmit={async event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setBusy(true)
        try {
          await ctx.action('admin/notice-save', {
            id: item.id, title: data.get('title'), body: editor.current.innerHTML,
            start: Date.parse(String(data.get('start'))), end: Date.parse(String(data.get('end'))),
            enabled: data.has('enabled'),
          }, '公告已保存')
          close()
        } catch (e) {
          setError(e.message)
          setBusy(false)
        }
      }}>
        <label className="field">公告标题
          <input name="title" required maxLength={100} defaultValue={item.title} />
        </label>
        <div className="row">
          {['start', 'end'].map(key => (
            <label className="field" key={key} style={{ flex: '1 1 200px' }}>
              {key === 'start' ? '开始时间' : '结束时间'}
              <input type="datetime-local" name={key} required defaultValue={localTime(item[key])} />
            </label>
          ))}
        </div>
        <div className="field">
          公告正文
          <div className="row" role="group" aria-label="文字格式">
            {tools.map(([label, command, Icon, value]) => (
              <button type="button" key={label} className="icon-btn" title={label} aria-label={label}
                onMouseDown={e => e.preventDefault()} onClick={() => format(command, value)}>
                <Icon size={17} />
              </button>
            ))}
          </div>
          <div className="notice-editor notice-body" ref={editor} role="textbox" aria-label="公告正文"
            aria-multiline contentEditable onDrop={e => e.preventDefault()}
            onPaste={e => {
              e.preventDefault()
              document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
            }} />
        </div>
        {error && <div role="alert" style={{ color: 'var(--danger)' }}>{error}</div>}
        <div className="section-head">
          <label><input type="checkbox" name="enabled" defaultChecked={item.enabled} /> 在有效期内展示</label>
          <button className="primary" disabled={busy}>保存公告</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Notices({ info, ctx }) {
  const [item, edit] = useState(null)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <section className="panel">
      <div className="section-head">
        <h2>公告通知</h2>
        <button className="primary" onClick={() => edit({ start: Date.now(), end: Date.now() + 86400000, enabled: true })}>
          <Plus />新建公告
        </button>
      </div>
      {!info.notices.length && <p className="muted">暂无公告</p>}
      {info.notices.map(n => (
        <div className="section-head notice-row" key={n.id}>
          <div>
            <strong>{n.title}</strong>
            <div className="muted">
              {!n.enabled ? '已停用' : now < n.start ? '待展示' : now >= n.end ? '已过期' : '展示中'}
              {' · '}{localTime(n.start).replace('T', ' ')} 至 {localTime(n.end).replace('T', ' ')}
            </div>
          </div>
          <div className="row">
            <button className="btn" onClick={() => edit(n)}>编辑</button>
            <button className="btn" onClick={() => ctx.run(() =>
              ctx.action('admin/notice-toggle', { id: n.id, enabled: !n.enabled }, '公告状态已更新')
            )}>{n.enabled ? '停用' : '启用'}</button>
            <button className="btn danger" onClick={() => {
              if (confirm('确定删除公告「' + n.title + '」？'))
                ctx.run(() => ctx.action('admin/notice-delete', { id: n.id }, '公告已删除'))
            }}>删除</button>
          </div>
        </div>
      ))}
      {item && <Editor item={item} ctx={ctx} close={() => edit(null)} />}
    </section>
  )
}
