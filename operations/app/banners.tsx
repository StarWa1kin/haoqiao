'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from 'lucide-react'
import { Slide, type Banner } from '../../shared/banner'
import { ArtworkInput } from '../../shared/controls'
import { localTime, date } from '../../shared/ui'

const defaults: Banner = {
  name: '',
  title: '',
  desc: '',
  label: '编辑精选',
  button: '立即查看',
  kind: 'none',
  target: '',
  blank: false,
  mode: 'template',
  art: 0,
  tone: 0,
  image: '',
  mobile: '',
  overlay: true,
  start: 0,
  end: 0,
  enabled: false,
}
const kinds = {
  none: '无跳转',
  category: '站点分类',
  site: '站点详情',
  url: '自定义链接',
}

function Upload({ label, value, update, error, ratio }) {
  const [crop, setCrop] = useState(false)
  const [x, moveX] = useState(50)
  const [y, moveY] = useState(50)
  const [zoom, scale] = useState(1)
  const img = useRef<HTMLImageElement>(null)
  function apply() {
    const { naturalWidth: w, naturalHeight: h } = img.current
    if (!w || !h) return error('图片无法读取')
    const width = Math.min(w, h * ratio) / zoom
    const height = width / ratio
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(1920, Math.round(width))
    canvas.height = Math.round(canvas.width / ratio)
    canvas
      .getContext('2d')
      .drawImage(
        img.current,
        ((w - width) * x) / 100,
        ((h - height) * y) / 100,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height,
      )
    const result = canvas.toDataURL('image/webp', 0.88)
    if (result.length > 950000) return error('裁切后图片过大，请缩小选区')
    update(result)
    error('')
    setCrop(false)
  }
  return (
    <div className="field">
      <strong>{label}</strong>
      <ArtworkInput
        label={label}
        value={value}
        onChange={(v) => {
          update(v)
          setCrop(false)
        }}
        onError={error}
      />
      {value && (
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              scale(1)
              moveX(50)
              moveY(50)
              setCrop(!crop)
            }}
          >
            {crop ? '取消裁切' : '裁切'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              update('')
              setCrop(false)
            }}
          >
            移除图片
          </button>
        </div>
      )}
      {crop && (
        <div className="field">
          <div
            style={{ aspectRatio: ratio, overflow: 'hidden', maxWidth: 480 }}
          >
            <img
              ref={img}
              alt="裁切区域"
              src={value}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: x + '% ' + y + '%',
                transformOrigin: x + '% ' + y + '%',
                transform: 'scale(' + zoom + ')',
              }}
            />
          </div>
          <div className="row">
            <label>
              缩放{' '}
              <input
                type="range"
                min={1}
                max={4}
                step={0.05}
                value={zoom}
                onChange={(e) => scale(+e.target.value)}
              />
            </label>
            <label>
              水平{' '}
              <input
                type="range"
                value={x}
                onChange={(e) => moveX(+e.target.value)}
              />
            </label>
            <label>
              垂直{' '}
              <input
                type="range"
                value={y}
                onChange={(e) => moveY(+e.target.value)}
              />
            </label>
            <button type="button" className="btn" onClick={apply}>
              应用裁切
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Editor({ initial, sites, categories, close, save, preview }) {
  const [b, set] = useState<Banner>(initial)
  const [mobile, device] = useState(false)
  const [err, error] = useState('')
  const [busy, lock] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  function change(patch: Partial<Banner>) {
    set((old) => ({ ...old, ...patch }))
  }
  function input(
    key: string,
    label: string,
    maxLength: number,
    required = false,
  ) {
    return (
      <label className="field">
        {label}
        <input
          value={b[key]}
          required={required}
          maxLength={maxLength}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </label>
    )
  }
  const template = b.mode === 'template'
  return (
    <dialog
      className="banner-drawer"
      aria-label="Banner 配置"
      ref={dialog}
      onCancel={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          lock(true)
          try {
            await save(b)
            close()
          } catch (e) {
            error(e.message)
            lock(false)
          }
        }}
      >
        <div className="section-head">
          <h2>{preview ? '预览' : b.id ? '编辑' : '新建'} Banner</h2>
          <button
            type="button"
            aria-label="关闭"
            className="icon-btn"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="banner-preview">
          <div className="tabs">
            {['电脑端', '移动端'].map((name, i) => (
              <button
                key={name}
                type="button"
                className={mobile === !!i ? 'active' : ''}
                onClick={() => device(!!i)}
              >
                {name}
              </button>
            ))}
          </div>
          <div style={{ maxWidth: mobile ? 375 : '100%', margin: 'auto' }}>
            <Slide item={b} mobile={mobile} />
          </div>
        </div>
        {!preview && (
          <div className="stack">
            <div className="form-grid">
              {input('name', '内部名称', 80, true)}
              <label className="field">
                展示类型
                <select
                  value={b.mode}
                  onChange={(e) =>
                    change({
                      mode: e.target.value as Banner['mode'],
                      image: '',
                      mobile: '',
                      overlay: e.target.value === 'template',
                    })
                  }
                >
                  <option value="template">内置模板</option>
                  <option value="image">自定义图片</option>
                </select>
              </label>
            </div>
            {template ? (
              <div className="form-grid">
                <label className="field">
                  背景渐变
                  <select
                    value={b.tone}
                    onChange={(e) => change({ tone: +e.target.value })}
                  >
                    {['星夜紫', '深海蓝', '松石绿'].map((s, i) => (
                      <option key={i} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  内置插画
                  <select
                    disabled={!!b.image}
                    value={b.art}
                    onChange={(e) => change({ art: +e.target.value })}
                  >
                    {['设计画板', '代码终端', '效率看板'].map((s, i) => (
                      <option key={i} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <label>
                <input
                  type="checkbox"
                  checked={b.overlay}
                  onChange={(e) => change({ overlay: e.target.checked })}
                />{' '}
                叠加文案和按钮
              </label>
            )}
            <Upload
              key={b.mode}
              label={template ? '替换右侧插画（可选）' : '电脑端图片'}
              value={b.image}
              update={(image) => change({ image })}
              error={error}
              ratio={template ? 1.5 : 4}
            />
            {!template && (
              <Upload
                label="移动端图片（默认沿用电脑端）"
                value={b.mobile}
                update={(mobile) => change({ mobile })}
                error={error}
                ratio={1.6}
              />
            )}
            {b.overlay ? (
              <>
                <div className="form-grid">
                  {input('label', '角标', 24)}
                  {input('title', '主标题', 60, true)}
                </div>
                {input('desc', '副标题', 160)}
              </>
            ) : (
              input('title', '图片说明', 60)
            )}
            <div className="form-grid">
              <label className="field">
                跳转类型
                <select
                  value={b.kind}
                  onChange={(e) =>
                    change({
                      kind: e.target.value as Banner['kind'],
                      target: '',
                    })
                  }
                >
                  {Object.entries(kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {b.kind !== 'none' &&
                b.overlay &&
                input('button', '按钮文字', 20)}
              {b.kind === 'url' &&
                input('target', '目标链接（含 https://）', 2048, true)}
              {['category', 'site'].includes(b.kind) && (
                <label className="field">
                  跳转目标
                  <select
                    required
                    value={b.target}
                    onChange={(e) => change({ target: e.target.value })}
                  >
                    <option value="">请选择</option>
                    {b.kind === 'category'
                      ? categories.map((c) => <option key={c}>{c}</option>)
                      : sites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                  </select>
                </label>
              )}
            </div>
            {b.kind !== 'none' && (
              <label>
                <input
                  type="checkbox"
                  checked={b.blank}
                  onChange={(e) => change({ blank: e.target.checked })}
                />{' '}
                在新窗口打开
              </label>
            )}
            <div className="form-grid">
              {['start', 'end'].map((k) => (
                <label key={k} className="field">
                  {k === 'start'
                    ? '开始时间（留空立即）'
                    : '结束时间（留空永久）'}
                  <input
                    type="datetime-local"
                    value={b[k] ? localTime(b[k]) : ''}
                    onChange={(e) =>
                      change({
                        [k]: e.target.value
                          ? new Date(e.target.value).getTime()
                          : 0,
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="banner-footer row">
              {err && (
                <div role="alert" className="error">
                  {err}
                </div>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={b.enabled}
                  onChange={(e) => change({ enabled: e.target.checked })}
                />{' '}
                启用投放
              </label>
              <button className="primary" disabled={busy}>
                {busy
                  ? '保存中…'
                  : b.enabled
                    ? '保存并按排期上线'
                    : '保存为下架'}
              </button>
            </div>
          </div>
        )}
      </form>
    </dialog>
  )
}

export default function Banners({ info, ctx, history }) {
  const [query, search] = useState('')
  const [status, filter] = useState('')
  const [editor, edit] = useState<{ item: Banner; preview?: boolean }>(null)
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])
  const sites = info.sites.filter((s) => s.visibility === 'published')
  const rows: Banner[] = info.banners
  function state(b: Banner) {
    if (!b.enabled) return '已下架'
    if (b.end && b.end <= now) return '已过期'
    if (
      (b.kind === 'site' || b.kind === 'category') &&
      !sites.some((s) => (b.kind === 'site' ? s.id : s.category) === b.target)
    )
      return '目标不可用'
    return b.start > now ? '待上线' : '展示中'
  }
  const shown = rows.filter(
    (b) =>
      (!status || status === state(b)) &&
      (b.name + ' ' + b.title)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const act = (cmd, body) =>
    ctx.run(() => ctx.action('admin/banner-' + cmd, body, 'Banner 已更新'))
  function move(from: number, to: number) {
    if (from < 0 || from === to || to < 0 || to >= rows.length) return
    const ids = rows.map((b) => b.id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    act('order', { ids })
  }
  return (
    <section className="panel">
      <div className="section-head">
        <h2>首页 Banner</h2>
        <button className="primary" onClick={() => edit({ item: defaults })}>
          <Plus />
          新建 Banner
        </button>
      </div>
      <div className="row">
        <input
          aria-label="搜索 Banner"
          placeholder="搜索名称或标题"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="展示状态"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">全部状态</option>
          {['展示中', '待上线', '已过期', '已下架', '目标不可用'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <small className="muted">
          共 {shown.length} 条 · 拖动左侧手柄调整首页顺序
        </small>
      </div>
      {!shown.length && <p className="muted">暂无符合条件的 Banner</p>}
      {shown.map((b) => {
        const i = rows.indexOf(b),
          label = state(b)
        return (
          <div
            key={b.id}
            className="list-row banner-row"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              move(
                rows.findIndex(
                  (r) => r.id === e.dataTransfer.getData('text/plain'),
                ),
                i,
              )
            }}
          >
            <div className="row">
              <span
                draggable
                style={{ cursor: 'grab' }}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', b.id)}
              >
                <GripVertical size={17} />
                {i + 1}
              </span>
              <button
                aria-label="上移"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                aria-label="下移"
                disabled={i === rows.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={15} />
              </button>
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <strong>{b.name}</strong>
              <small className="block muted">
                {b.mode === 'template' ? '内置模板' : '自定义图片'} ·{' '}
                {b.kind === 'site'
                  ? info.sites.find((s) => s.id === b.target)?.name ||
                    '无效站点'
                  : b.target || '无跳转'}
              </small>
            </div>
            <div>
              <span
                className={
                  'status ' +
                  (label === '展示中'
                    ? 'healthy'
                    : label === '待上线'
                      ? 'restricted'
                      : '')
                }
              >
                <i />
                {label}
              </span>
              <small className="block muted">
                {b.start ? date(b.start) : '立即'} 至{' '}
                {b.end ? date(b.end) : '永久'}
              </small>
            </div>
            <div className="row">
              <button onClick={() => edit({ item: b, preview: true })}>
                预览
              </button>
              <button onClick={() => edit({ item: b })}>编辑</button>
              <button
                onClick={() =>
                  edit({
                    item: {
                      ...b,
                      id: undefined,
                      enabled: false,
                      name: (b.name + ' 副本').slice(0, 80),
                    },
                  })
                }
              >
                复制
              </button>
              <button
                onClick={() => act('toggle', { id: b.id, enabled: !b.enabled })}
              >
                {b.enabled ? '下架' : '上架'}
              </button>
              <button onClick={() => history({ entity: 'banner', target: b })}>
                历史
              </button>
              <button
                className="error"
                onClick={() => {
                  if (confirm('确定删除「' + b.name + '」？删除后无法恢复。'))
                    act('delete', { id: b.id })
                }}
              >
                删除
              </button>
            </div>
          </div>
        )
      })}
      {editor && (
        <Editor
          initial={editor.item}
          preview={editor.preview}
          sites={sites}
          categories={info.config.categories}
          close={() => edit(null)}
          save={(b) => ctx.action('admin/banner-save', b, 'Banner 已保存')}
        />
      )}
    </section>
  )
}
