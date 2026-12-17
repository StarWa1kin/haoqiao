'use client'
import { motion, useReducedMotion } from 'motion/react'
import { useState, useEffect } from 'react'
import {
  RefreshCw,
  ExternalLink,
  Bookmark,
  ShieldCheck,
  GitBranch,
  RotateCcw,
  Activity,
  Clock3,
  Globe,
  Check,
} from 'lucide-react'
import { Rating, api, domain, date, Logo, Status, localTime, visText } from './ui'

function Description({ text }: { text: string }) {
  const chars = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(text), part => part.segment)
    : Array.from(text)
  const groups: string[] = []
  for (let i = 0; i < chars.length;) {
    // Alternate pairs and triples without leaving a single character at the end.
    const remaining = chars.length - i
    const size = remaining <= 3 ? remaining : remaining === 4 ? 2 : 2 + groups.length % 2
    groups.push(chars.slice(i, i + size).join(''))
    i += size
  }
  const interval = Math.min(75, 1400 / groups.length)
  return groups.map((group, index) => (
    <span key={index} style={{ animationDelay: `${index * interval}ms` }}>
      {group}
    </span>
  ))
}

export default function Detail({ id, ctx, compact = false }) {
  const reduced = useReducedMotion()
  const { data, epoch, form, action, refresh, run, notify, guard } = ctx
  const [detail, D] = useState<any>(null),
    [err, E] = useState(''),
    [selected, S] = useState(''),
    [tab, T] = useState('timeline'),
    [retry, R] = useState(0)
  useEffect(() => {
    let alive = true,
      timer: any = null
    async function load() {
      try {
        const next = await api('site?id=' + encodeURIComponent(id))
        if (!alive) return
        D(next)
        E('')
        if (
          next.site.busy ||
          (!next.site.checked && next.site.visibility === 'private')
        )
          timer = setTimeout(load, 1300)
        else if (timer) await refresh()
      } catch (e: any) {
        if (alive) E(e.message)
      }
    }
    load()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [id, epoch, retry])
  if (err)
    return (
      <div className="empty">
        <h3>{err}</h3>
        <button className="btn" onClick={() => R(retry + 1)}>
          重试
        </button>
      </div>
    )
  const s = detail?.site ?? data.sites.find((site) => site.id === id)
  if (!s)
    return (
      <div className="panel" aria-live="polite">
        正在读取站点…
      </div>
    )
  const follow = data.follows.some((f) => f.site === id),
    owned = detail?.owner
  const events = !detail
    ? []
    : tab === 'timeline'
      ? detail.timeline
      : detail.checks.map((c) => ({ ...c, type: 'check' }))
  const event = events.find((e) => e.id === selected) || events[0]
  const title = (e) =>
    e.type === 'release'
      ? '发布 ' + e.version
      : e.type === 'rollback'
        ? '回退到 ' + e.version
        : e.ok
          ? '检测通过'
          : e.restricted
            ? '检测受限'
            : e.code
              ? 'HTTP ' + e.code
              : '检测失败'
  const release = (type) =>
    form(
      type === 'release' ? '登记发布版本' : '登记已完成的回退',
      [
        {
          key: 'version',
          label: '版本标识',
          type: type === 'release' ? 'text' : 'select',
          options: detail.versions,
          required: true,
          placeholder: '例如 v1.2.0',
        },
        {
          key: 'time',
          label: '实际生效时间',
          type: 'datetime-local',
          required: true,
          initial: localTime(),
        },
        {
          key: 'note',
          label:
            type === 'release'
              ? '变更说明（仅已验证站长可见）'
              : '回退原因（仅已验证站长可见）',
          type: 'textarea',
          placeholder: type === 'release' ? '说明本次发布的主要变化' : '说明回退原因和影响范围',
          required: true,
        },
      ],
      (v) =>
        action(
          'release',
          {
            site: id,
            type,
            version: v.version,
            note: v.note,
            ts: new Date(v.time).getTime(),
          },
          '已加入发布历史',
        ),
    )
  async function claim() {
    const c = await api('claim', { site: id })
    ctx.dialog(
      '验证站点归属',
      <div className="stack">
        <p>在域名的 DNS 服务商处添加以下 TXT 记录，生效后点击验证。</p>
        <div className="notice">
          记录名 <code>{c.name}</code>
          <br />
          记录值 <code>{c.value}</code>
        </div>
        <button
          className="primary"
          onClick={() =>
            run(async () => {
              await action('verify-owner', { site: id }, '已验证归属')
              ctx.close()
            })
          }
        >
          验证 TXT 记录
        </button>
      </div>,
    )
  }
  return (
    <div className="stack">
      <section className="panel">
        <div className="split">
          <div className="row">
            <Logo s={s} large />
            <div>
              <h2>{s.name}</h2>
              <small className="muted">{domain(s.url)}</small>
            </div>
          </div>
          <span className="category-tag">{s.category}</span>
        </div>
        <Rating s={data.sites.find(site => site.id === id)} onRate={ctx.rate} />
        <p className="detail-description">
          {s.description && !reduced
            ? <Description key={id} text={s.description} />
            : s.description || '尚未填写介绍。'}
        </p>
        <div className="row">
          <a
            className="primary"
            href={detail ? s.link || s.url : undefined}
            aria-disabled={!detail}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} />
            访问原站
          </a>
          <button className="btn" disabled={!detail} onClick={() => run(() => ctx.toggle(s))}>
            <Bookmark fill={follow ? 'currentColor' : 'none'} />
            {follow ? '已关注' : '加入关注'}
          </button>
          {s.visibility !== 'published' && (
            <small>{visText[s.visibility]}</small>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="section-head">
          <div className="row">
            <Activity size={19} />
            <h2>站点巡检</h2>
          </div>
          <button
            className="btn"
            disabled={
              !detail || s.busy || (!follow && !owned && data.user?.role !== 'admin')
            }
            title={!follow && !owned ? '关注后可手动复查' : ''}
            onClick={() =>
              run(() => action('check', { site: id }, '已提交复查'))
            }
          >
            <RefreshCw size={14} />
            {s.busy ? '复查中…' : '立即复查'}
          </button>
        </div>
        <div className="metrics-inline">
          <div>
            <small>当前状态</small>
            <Status s={s} />
          </div>
          <div>
            <small>响应时间</small>
            <strong>{s.last?.ms != null ? s.last.ms + ' ms' : '—'}</strong>
          </div>
          <div>
            <small>最近检测</small>
            <strong>{date(s.checked)}</strong>
          </div>
        </div>
        {s.last?.cert && (
          <small className="muted">
            HTTPS 证书到期 {new Date(s.last.cert).toLocaleDateString('zh-CN')}
          </small>
        )}
      </section>
      {!detail && <div role="status">正在读取站点记录…</div>}
      <section className="panel" hidden={!detail}>
        <div className="tabs">
          <button
            className={tab === 'timeline' ? 'active' : ''}
            onClick={() => T('timeline')}
          >
            事件时间线
          </button>
          <button
            className={tab === 'checks' ? 'active' : ''}
            onClick={() => T('checks')}
          >
            检测明细
          </button>
        </div>
        {!events.length ? (
          <p className="muted">
            尚无{tab === 'checks' ? '检测记录' : '状态变化或发布事件'}。
          </p>
        ) : (
          <div className="event-grid">
            <div className="timeline">
              {events.map((e) => (
                <button
                  key={e.id}
                  className={event?.id === e.id ? 'active' : ''}
                  onClick={() => S(e.id)}
                >
                  <time>{date(e.ts)}</time>　{title(e)}
                </button>
              ))}
            </div>
            <motion.div
              key={event.id}
              className="event-info"
              initial={reduced ? false : { opacity: 0.4, x: 7 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
            >
              <small>{date(event.ts)}</small>
              <h3>{title(event)}</h3>
              <p>
                {event.type === 'check'
                  ? [
                      event.code ? 'HTTP ' + event.code : '未收到 HTTP 响应',
                      event.ms + ' ms',
                      event.reason,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : event.note || '站点发布记录'}
              </p>
              {event.type !== 'check' && (
                <small>
                  临近检测{' '}
                  {detail.checks
                    .slice()
                    .sort(
                      (a, b) =>
                        Math.abs(a.ts - event.ts) - Math.abs(b.ts - event.ts),
                    )
                    .slice(0, 2)
                    .map((c) => date(c.ts) + ' ' + (c.code || '失败'))
                    .join(' / ') || '暂无'}
                </small>
              )}
            </motion.div>
          </div>
        )}
      </section>
      <section className="panel" hidden={!detail}>
        <div className="section-head">
          <div className="row">
            <GitBranch size={19} />
            <h2>发布版本</h2>
          </div>
          {detail?.currentVersion && (
            <span className="pill">{detail.currentVersion}</span>
          )}
        </div>
        {owned ? (
          <div className="row">
            <button className="primary" onClick={() => release('release')}>
              登记发布
            </button>
            <button
              className="btn"
              disabled={!detail.versions.length}
              onClick={() => release('rollback')}
            >
              <RotateCcw />
              登记回退
            </button>
          </div>
        ) : (
          <button className="btn" onClick={() => run(() => guard(claim))}>
            <ShieldCheck />
            验证站点归属
          </button>
        )}
      </section>
    </div>
  )
}
