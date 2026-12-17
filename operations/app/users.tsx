import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, KeyRound, LockKeyhole, Search, SearchX, ShieldCheck, UserRound, Users } from 'lucide-react'
import { Choice } from '../../shared/controls'
import { contributionLevel, frameNames, listedSitesByUser } from '../../shared/listing.mjs'
import './users.css'

type Account = {
  id: string
  name: string
  email: string
  role: string
  rawIP: boolean
  disabled?: boolean
  contributionLevelOverride?: number | null
}

const pageSize = 20
const statuses = ['全部', '正常', '已停用']
const roles = [
  { value: '', label: '全部角色' },
  { value: 'admin', label: '管理员' },
  { value: 'user', label: '普通用户' },
]

type ListingApplication = { submitter: string, visibility: string, site?: string }

export default function UserManagement({ users, applications, levels, ctx }: {
  levels: number[]
  users: Account[]
  applications: ListingApplication[]
  ctx: {
  user: Account
  run: (task: () => Promise<void>) => void
  action: (command: string, body: Account | { id: string, level: number | null }, success: string) => Promise<void>
} }) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('全部')
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState('')
  const listedSites = useMemo(() => listedSitesByUser(applications), [applications])
  const keyword = query.trim().toLowerCase()
  const matches = users.filter(user =>
    (!role || user.role === role) &&
    (!keyword || [user.name, user.email].some(value => value?.toLowerCase().includes(keyword)))
  )
  const disabled = matches.filter(user => user.disabled).length
  const counts = [matches.length, matches.length - disabled, disabled]
  const filtered = matches.filter(user => status === '全部' || !!user.disabled === (status === '已停用'))
  const pages = Math.ceil(filtered.length / pageSize)
  const current = Math.min(page, pages || 1)
  const start = (current - 1) * pageSize

  function setLevel(id: string, value: string) {
    const level = value === 'auto' ? null : Number(value)
    setBusy(id)
    ctx.run(async () => {
      try {
        await ctx.action('admin/user-level', { id, level },
          level === null ? '已恢复自动定级' : '贡献等级已固定为 Lv.' + level)
      } finally {
        setBusy('')
      }
    })
  }

  function change(user: Account, field: 'rawIP' | 'disabled', verb: string) {
    if (!window.confirm(`确定要对「${user.name}」（${user.email}）执行“${verb}”操作吗？`)) return
    setBusy(user.id)
    ctx.run(async () => {
      try {
        await ctx.action('admin/user', { ...user, [field]: !user[field] },
          field === 'rawIP' ? '明细权限已更新' : '账号状态已更新')
      } finally {
        setBusy('')
      }
    })
  }

  return (
    <section className="panel accounts">
      <div className="section-head">
        <h2><Users size={22} />用户管理</h2>
        <div className="account-tools">
          <label className="site-search">
            <Search size={16} />
            <input type="search" placeholder="搜索用户名或邮箱" aria-label="搜索用户名或邮箱"
              value={query} onChange={e => { setQuery(e.target.value); setPage(1) }} />
          </label>
          <Choice label="按角色筛选" options={roles} value={role}
            onChange={value => { setRole(value); setPage(1) }} />
        </div>
      </div>
      <div className="account-filters" role="group" aria-label="账号状态">
        {statuses.map((label, index) => (
          <button key={label} aria-pressed={status === label}
            onClick={() => { setStatus(label); setPage(1) }}>
            {label}<span>{counts[index]}</span>
          </button>
        ))}
      </div>
      <div className="account-grid account-head" aria-hidden="true">
        <span>用户信息</span><span>角色</span><span>账号状态</span>
        <span>累计收录</span><span>贡献等级</span><span>IP 明细权限</span><span>操作</span>
      </div>
      {filtered.slice(start, start + pageSize).map(user => {
        const count = listedSites.get(user.id)?.size ?? 0
        const automatic = contributionLevel(count, levels)
        const level = user.contributionLevelOverride ?? automatic
        const self = user.id === ctx.user.id
        const admin = user.role === 'admin'
        const permission = user.rawIP ? '收回 IP 权限' : '授予 IP 权限'
        const toggle = user.disabled ? '启用' : '停用'
        return (
          <article key={user.id} className="account-grid account-row">
            <div className="account-identity">
              <span className="account-avatar" data-frame={level} data-admin={admin} aria-hidden="true">
                {Array.from(user.name || user.email)[0]?.toUpperCase()}
              </span>
              <div>
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </div>
            </div>
            <span className="account-role" data-admin={admin}>
              {admin ? <ShieldCheck size={16} /> : <UserRound size={16} />}
              {admin ? '管理员' : '普通用户'}
            </span>
            <span className="account-status" data-off={!!user.disabled}>
              {user.disabled ? '已停用' : '正常'}
            </span>
            <div className="account-listed" title="该用户提交并审核通过的网站总数">
              <span>累计收录</span><strong>{count}</strong> 个
            </div>
            <label className="account-level">
              <span>贡献等级</span>
              <select aria-label={user.name + ' 的贡献等级'} disabled={!!busy}
                value={user.contributionLevelOverride ?? 'auto'}
                onChange={event => setLevel(user.id, event.target.value)}>
                <option value="auto">自动 · Lv.{automatic}</option>
                <option value="0">Lv.0 无边框</option>
                {frameNames.map((name, i) => <option key={i} value={i + 1}>Lv.{i + 1} {name}</option>)}
              </select>
            </label>
            <div className="account-ip">
              {admin ? <><KeyRound size={14} /><span>IP 明细</span>{user.rawIP ? '已授权' : '未授权'}</> : '—'}
            </div>
            <div className="account-actions">
              {self ? <span><LockKeyhole size={14} />当前账号</span> : <>
                {admin && ctx.user.rawIP && (
                  <button className="btn" disabled={!!busy} onClick={() => change(user, 'rawIP', permission)}>
                    {permission}
                  </button>
                )}
                <button className="btn" disabled={!!busy} data-enable={!!user.disabled}
                  onClick={() => change(user, 'disabled', toggle)}>{toggle}</button>
              </>}
            </div>
          </article>
        )
      })}
      {!filtered.length && (
        <div className="account-empty" role="status">
          <SearchX size={30} />没有符合条件的用户
          <button className="btn" onClick={() => {
            setQuery(''); setRole(''); setStatus('全部'); setPage(1)
          }}>清除筛选</button>
        </div>
      )}
      {pages > 1 && (
        <div className="row account-pages">
          <button className="btn" aria-label="上一页" disabled={current === 1}
            onClick={() => setPage(current - 1)}><ChevronLeft /></button>
          {current} / {pages}
          <button className="btn" aria-label="下一页" disabled={current === pages}
            onClick={() => setPage(current + 1)}><ChevronRight /></button>
        </div>
      )}
    </section>
  )
}
