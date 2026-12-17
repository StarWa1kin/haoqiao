'use client'

import { useEffect, useRef, useState } from 'react'
import { api, Modal } from '../../shared/ui'
import { ArtworkInput, Choice } from '../../shared/controls'

const fields = ['name', 'description', 'icon'] as const

export default function SiteEditor({ site, categories, initialCategory, action, close }) {
  const initialUrl = site?.link || site?.url || ''
  const [url, setUrl] = useState<string>(initialUrl)
  const [category, setCategory] = useState(site?.category ?? initialCategory)
  const [values, setValues] = useState({
    name: site?.name || '', description: site?.description || '',
    icon: site?.iconSaved ? site.icon : '',
  })
  const manual = useRef(new Set<string>())
  const [attempt, retry] = useState(0)
  const [message, report] = useState('输入网址后自动获取名称、Logo 和简介，可手动修改。')
  const [error, warn] = useState('')
  const [saving, save] = useState(false)
  const [loading, load] = useState(false)

  function edit(key: string, value: string) {
    manual.current.add(key)
    setValues(prev => ({ ...prev, [key]: value }))
  }

  useEffect(() => {
    if (!url.trim() || (url === initialUrl && !attempt)) return
    let active = true
    const timer = setTimeout(async () => {
      load(true)
      report('正在获取站点资料…')
      try {
        const data = await api('admin/site-preview', { url: url.trim() })
        if (!active) return
        const found = fields.filter(key => data[key] && !manual.current.has(key))
        setValues(prev => ({ ...prev, ...Object.fromEntries(found.map(key => [key, data[key]])) }))
        report(found.length ? '已填入' + found.length + '项资料，请核对后保存。' : '没有可自动填入的资料，可手动填写。')
      } catch (e: any) {
        if (active) report(e.message + '，可手动录入或重试。')
      } finally {
        if (active) load(false)
      }
    }, 650)
    return () => { active = false; clearTimeout(timer) }
  }, [url, attempt, initialUrl])

  return <Modal title={site ? '编辑站点资料' : '新增公开站点'} close={close}>
    <form className="stack site-editor" onSubmit={async e => {
      e.preventDefault()
      if (saving) return
      save(true)
      try {
        const body = { ...values, url: url.trim(), category, id: site?.id }
        if (site && !site.iconSaved && !values.icon && !manual.current.has('icon')) delete body.icon
        await action(site ? 'admin/site-edit' : 'admin/site-create', body, '已保存站点资料')
        close()
      } catch (err: any) { warn(err.message); save(false) }
    }}>
      <div className="field">
        <label className="field-label" htmlFor="site-url">访问链接</label>
        <div className="site-fetch">
          <input id="site-url" className="sx-text" required inputMode="url" placeholder="https://example.com"
            value={url} onChange={e => {
              setUrl(e.target.value)
              load(false)
              retry(0)
              report('输入网址后自动获取资料，保留已手动修改的内容。')
              if (!site) setValues(prev => ({
                name: manual.current.has('name') ? prev.name : '',
                description: manual.current.has('description') ? prev.description : '',
                icon: manual.current.has('icon') ? prev.icon : '',
              }))
            }} />
          <button type="button" className="btn" disabled={loading || !url.trim()} onClick={() => retry(n => n + 1)}>
            {loading ? '获取中…' : '重新抓取'}
          </button>
        </div>
        <small className="muted" role="status">{message}</small>
      </div>
      <label className="field"><span className="field-label">站点名称</span>
        <input className="sx-text" required maxLength={80} value={values.name} onChange={e => edit('name', e.target.value)} />
      </label>
      <div className="field">
        <span className="field-label">站点 Logo</span>
        <ArtworkInput label="站点 Logo" value={values.icon} onChange={value => edit('icon', value)} onError={warn} />
        {values.icon && <button type="button" className="btn" onClick={() => edit('icon', '')}>移除 Logo</button>}
      </div>
      <div className="field"><span className="field-label">分类</span>
        <Choice label="分类" options={categories} value={category} onChange={setCategory} />
      </div>
      <label className="field"><span className="field-label">站点简介</span>
        <textarea className="sx-text" rows={3} maxLength={350} value={values.description} onChange={e => edit('description', e.target.value)} />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="primary" disabled={saving}>{saving ? '保存中…' : '保存'}</button>
    </form>
  </Modal>
}
