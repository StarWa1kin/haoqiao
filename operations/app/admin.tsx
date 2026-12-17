'use client'
import { brandFields } from '../../shared/branding.mjs'
import { defaultAdSeconds, maxAdSeconds } from '../../shared/ads.mjs'
import { ExternalLink, Library, Inbox, Tags, GalleryHorizontal, Activity, Megaphone, ChartColumn, Users, Settings } from 'lucide-react'
import UserManagement from './users'
import Banners from './banners'
import Notices from './notices'
import { Bell, Gift, MessageSquarePlus } from 'lucide-react'
import Lottery from './lottery'
import SiteEditor from './site-editor'
import { Choice } from '../../shared/controls'
import { SlidersHorizontal, ChevronDown, ChevronRight, ArrowUp, ArrowDown, Trash2, Search, Menu } from 'lucide-react'
import { useState, useEffect } from 'react'
import { Plus, History, Pencil, RefreshCw, Settings2 } from 'lucide-react'
import {
  type Field,
  api,
  date,
  Form,
  Modal,
  visText,
  localTime,
  Status,
} from '../../shared/ui'
import { themeNames } from '../../shared/themes.mjs'
import { frameNames, defaultContributionLevels, maxDailyListingLimit } from '../../shared/listing.mjs'
const navigation = {
  站点管理: Library,
  收录申请: Inbox,
  盲盒管理: Gift,
  'Banner 管理': GalleryHorizontal,
  公告通知: Bell,
  巡检: Activity,
  广告管理: Megaphone,
  统计: ChartColumn,
  用户管理: Users,
  意见建议: MessageSquarePlus,
  设置: Settings,
}
const adTabs = { 首页广告: 'home', 底部广告: 'detail' }
const settingFields: Record<string, Field[]> = {
  外观设置: [
    ...brandFields.map((field) => ({ ...field, required: true })),
    {
      key: 'siteLogo',
      label: '网站 Logo',
      type: 'file',
      hint: '建议使用正方形图片。移除并保存后恢复默认图标。',
    },
    {
      key: 'theme',
      label: '平台主题',
      type: 'select',
      options: Object.keys(themeNames).map((value) => ({
        value,
        label: themeNames[value],
      })),
    },
  ],
  站长联系方式: [
    {
      key: 'webmasterEmail',
      label: '邮箱',
      type: 'email',
      placeholder: 'name@example.com',
    },
    {
      key: 'webmasterWechat',
      label: '微信号',
      placeholder: '请输入微信号',
    },
    {
      key: 'webmasterWechatQr',
      label: '微信二维码',
      type: 'file',
      hint: '微信号和二维码可单独设置。保存后仅公开已填写的项目。',
    },
  ],
  锐评设置: [
    {
      key: 'hypeThreshold', label: '夯爆了 · 累计夯票数', type: 'number', min: 1, required: true,
      hint: '每位登录用户每天可对每个站点投一次夯或拉，北京时间零点恢复投票资格。票数持续累计。',
    },
    {
      key: 'flopThreshold', label: '拉完了 · 累计拉票数', type: 'number', min: 1, required: true,
      hint: '达到阈值即切换卡片样式。两项均达标时取票数较多的一方，平票或均未达标时显示 NPC。',
    },
  ],
  收录设置: [
    {
      key: 'dailyListingLimit',
      label: '每人每日收录申请次数上限',
      type: 'number',
      min: 0,
      max: maxDailyListingLimit,
      required: true,
      hint: '仅登录用户可申请。成功提交即计次，驳回不返还。北京时间每天零点重置，设为 0 暂停申请。',
    },
  ],
  贡献等级: frameNames.map((name, i) => ({
    key: 'level' + i, label: `Lv.${i + 1} · ${name}边框（累计收录数）`,
    type: 'number', min: 1, required: true,
    hint: i === 0 ? '按审核通过的网站去重累计。门槛须逐级递增，保存后已有用户也会按新规则定级。' : undefined,
  })),
  巡检设置: [
    {
      key: 'interval',
      label: '巡检间隔（分钟）',
      type: 'number',
      min: 1,
      max: 1440,
    },
    {
      key: 'failures',
      label: '连续失败告警阈值',
      type: 'number',
      min: 1,
      max: 10,
    },
  ],
  数据保留: [
    {
      key: 'retention',
      label: '原始 IP 保留天数',
      type: 'number',
      min: 1,
      max: 365,
    },
  ],
}
const submenus = {
  广告管理: Object.keys(adTabs),
  设置: Object.keys(settingFields),
}
const slot = { home: '首页赞助轮播', detail: '首页及详情页底部' }
const labels = {
  mode: '展示类型',
  title: '标题',
  desc: '副标题',
  button: '按钮',
  label: '角标',
  kind: '跳转类型',
  target: '目标',
  blank: '新窗口',
  art: '插画',
  tone: '渐变',
  mobile: '移动图片',
  overlay: '叠加文案',
  name: '名称',
  url: '链接',
  category: '分类',
  description: '简介',
  icon: '站点 Logo',
  image: '素材',
  link: '目标链接',
  placement: '位置',
  start: '开始',
  end: '结束',
}
function Revisions({ entity, target, ctx, onClose }) {
  const [list, L] = useState<any[]>([]),
    [left, A] = useState(0),
    [right, B] = useState(0),
    [err, E] = useState(''),
    [confirm, C] = useState(false),
    [busy, Y] = useState(false)
  useEffect(() => {
    api('revisions?entity=' + entity + '&id=' + encodeURIComponent(target.id))
      .then((l) => {
        L(l)
        A(Math.min(1, l.length - 1))
        B(0)
      })
      .catch((e) => E(e.message))
  }, [entity, target.id])
  const a = list[left],
    b = list[right],
    keys = Object.keys(b?.fields || {})
  const value = (k, v) =>
    k === 'image' || k === 'mobile' || k === 'icon' ? (
      !v ? (
        '—'
      ) : (
        <img src={v} alt="历史素材" className="asset-preview" />
      )
    ) : k === 'start' || k === 'end' ? (
      v ? (
        date(v)
      ) : k === 'start' ? (
        '立即'
      ) : (
        '永久'
      )
    ) : (
      String(v ?? '—')
    )
  return (
    <Modal title={'版本历史 · ' + target.name} close={onClose}>
      <div className="stack">
        {err && <div className="error">{err}</div>}
        {!a || !b ? (
          <p>暂无可比较的版本。</p>
        ) : (
          <>
            <div className="form-grid">
              {[
                [left, A, '对照版本'],
                [right, B, '目标版本'],
              ].map(([v, set, label]: any) => (
                <div key={label} className="field">
                  <span className="field-label">{label}</span>
                  <Choice
                    label={label}
                    value={String(v)}
                    options={list.map((r, i) => ({
                      value: String(i),
                      label: '修订 ' + r.seq + ' · ' + date(r.ts),
                    }))}
                    onChange={(key) => {
                      set(Number(key))
                      C(false)
                    }}
                  />
                </div>
              ))}
            </div>
            <small className="muted">
              目标版本由 {b.actor} 保存
              {b.restored ? '，恢复自修订 ' + b.restored : ''}
            </small>
            <table>
              <thead>
                <tr>
                  <th>字段</th>
                  <th>修订 {a.seq}</th>
                  <th>修订 {b.seq}</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((k) => (
                  <tr
                    key={k}
                    className={a.fields[k] !== b.fields[k] ? 'different' : ''}
                  >
                    <th>{labels[k] || k}</th>
                    <td>{value(k, a.fields[k])}</td>
                    <td>{value(k, b.fields[k])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {confirm && (
              <p className="notice">
                将把当前版本的
                {keys
                  .filter((k) => list[0].fields[k] !== b.fields[k])
                  .map((k) => labels[k])
                  .join('、') || '相同字段'}
                恢复至修订 {b.seq}。历史修订与上下架状态会保留。
              </p>
            )}
            <button
              className="primary"
              disabled={right === 0 || busy}
              onClick={async () => {
                if (!confirm) {
                  C(true)
                  return
                }
                Y(true)
                try {
                  await ctx.action(
                    'admin/restore',
                    {
                      id: target.id,
                      entity,
                      revision: b.id,
                      expectedSeq: list[0].seq,
                    },
                    '已生成恢复修订',
                  )
                  onClose()
                } catch (e: any) {
                  E(e.message)
                } finally {
                  Y(false)
                }
              }}
            >
              {confirm ? '确认恢复并生成新修订' : '恢复目标版本'}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
function Categories({ ctx, info, category, setCategory, showSites }) {
  const names: string[] = info.config.categories
  async function save(categories: string[], rename?: string) {
    await ctx.action(
      'admin/categories',
      { categories, expected: names, rename },
      '站点分类已更新',
    )
    if (rename && category === rename)
      setCategory(categories[names.indexOf(rename)].trim())
    else if (!categories.includes(category)) setCategory('')
  }
  function edit(name?: string) {
    ctx.form(
      name ? '重命名分类' : '新增分类',
      [
        {
          key: 'name',
          label: '分类名称',
          required: true,
          initial: name,
          hint: name ? '改名后，关联站点的分类将同步更新。' : '最多 30 个字符',
        },
      ],
      ({ name: value }) =>
        save(
          name ? names.map((n) => (n === name ? value : n)) : [...names, value],
          name,
        ),
    )
  }
  function move(i: number, offset: number) {
    const next = [...names]
    next.splice(i + offset, 0, ...next.splice(i, 1))
    ctx.run(() => save(next))
  }
  return (
    <div>
      <div className="section-head">
        <div className="category-summary">
          <strong>共 {names.length} 个分类</strong>
          <small className="block muted">门户按此顺序展示。首页精选展示前 3 个有公开站点的分类。</small>
        </div>
        <button
          className="primary"
          disabled={names.length >= 40}
          onClick={() => edit()}
        >
          <Plus />
          新增分类
        </button>
      </div>
      <div className="category-columns site-labels" aria-hidden="true">
        <span>排序</span><span>分类名称</span><span>关联站点</span><span>操作</span>
      </div>
      {names.map((name, i) => {
        const count = info.sites.filter((s) => s.category === name).length
        return (
          <div className="list-row category-columns" key={name}>
            <span className="category-rank">{String(i + 1).padStart(2, '0')}</span>
            <strong>{name}</strong>
            <button className="category-sites" onClick={() => showSites(name)}
              aria-label={`查看「${name}」的 ${count} 个站点`}>
              {count} 个站点 <ChevronRight size={14} />
            </button>
            <div className="row category-actions">
              <button className="btn" title="上移" aria-label={`上移${name}`} disabled={!i} onClick={() => move(i, -1)}>
                <ArrowUp />
              </button>
              <button
                className="btn"
                disabled={i === names.length - 1}
                title="下移" aria-label={`下移${name}`}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </button>
              <button className="btn" onClick={() => edit(name)}>
                <Pencil />重命名
              </button>
              <button
                className="btn"
                disabled={!!count || names.length === 1}
                title={
                  count
                    ? '请先调整关联站点的分类'
                    : names.length === 1
                      ? '至少保留一个分类'
                      : undefined
                }
                onClick={() => {
                  if (window.confirm('确定删除分类“' + name + '”吗？'))
                    ctx.run(() => save(names.filter((n) => n !== name)))
                }}
              >
                <Trash2 />删除
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Admin({ ctx }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [editor, editSite] = useState<any>(undefined)
  const [query, setQuery] = useState('')
  const [manageCategories, setManageCategories] = useState(false)
  const [checked, setChecked] = useState(() => new Set<string>())
  const [batchBusy, setBatchBusy] = useState(false)
  const [category, setCategory] = useState('')
  const [expanded, setExpanded] = useState({ 广告管理: true, 设置: false })
  const [tab, T] = useState('站点管理'),
    [info, I] = useState<any>(null),
    [err, E] = useState(''),
    [status, S] = useState('all'),
    [rev, R] = useState<any>(null)
  useEffect(() => {
    let ok = true
    api('admin')
      .then((v) => {
        if (ok) I(v)
      })
      .catch((e) => {
        if (ok) E(e.message)
      })
    return () => {
      ok = false
    }
  }, [ctx.epoch])
  useEffect(() => {
    setChecked(new Set())
  }, [query, category, status, tab, manageCategories, info])
  if (err) return <div className="error">{err}</div>
  if (!info) return <div className="panel">读取后台数据…</div>
  const { run, action, form } = ctx,
    c = info.config
  const selectedCategory = c.categories.includes(category) ? category : ''
  const keyword = query.trim().toLowerCase()
  const filteredSites = info.sites.filter(
    (s) => (!selectedCategory || s.category === selectedCategory) &&
      (status === 'all' || s.visibility === status) &&
      (!keyword || [s.name, s.url].some(value => value?.toLowerCase().includes(keyword))),
  )
  const selected = filteredSites.filter(s => checked.has(s.id))
  const count = selected.length
  const allChecked = count > 0 && count === filteredSites.length
  async function batchUpdate(change: { category: string } | { visibility: string } | 'delete') {
    setBatchBusy(true)
    try {
      const ids = selected.map(s => s.id)
      if (change === 'delete')
        await action('admin/site-delete', { ids }, `已删除 ${count} 个站点`)
      else
        await action('admin/site-batch', { ids, ...change }, `已更新 ${count} 个站点`)
      setChecked(new Set())
    } finally {
      setBatchBusy(false)
    }
  }
  function batchDelete() {
    const names = selected.slice(0, 5).map(s => s.name).join('、')
    if (window.confirm(`确定删除选中的 ${count} 个站点吗？\n${names}${count > 5 ? '…' : ''}\n删除后详情页和用户关注入口将失效，此操作无法撤销。`))
      run(() => batchUpdate('delete'))
  }
  function batchReview(visibility: string) {
    const label = visibility === 'published' ? '上架' : '下架'
    if (window.confirm(`确定${label}选中的 ${count} 个站点吗？`))
      run(() => batchUpdate({ visibility }))
  }
  function selectTab(name: string) {
    T(name)
    setMenuOpen(false)
  }
  const placement = adTabs[tab]
  const ads = info.ads.filter((ad) => ad.placement === placement)
  function moveAd(index: number, step: number) {
    run(() => action('admin/ad-order', {
      placement, step, id: ads[index].id, neighbor: ads[index + step].id,
    }, '广告排序已保存'))
  }
  function editAd(ad) {
    form(
      ad ? '编辑广告' : '新建广告',
      [
        { key: 'name', label: '广告名称', initial: ad?.name, required: true },
        {
          key: 'placement',
          type: 'select',
          label: '广告位',
          options: Object.entries(slot).map(([value, label]) => ({
            value,
            label,
          })),
          initial: ad?.placement ?? placement,
        },
        { key: 'description', label: '广告简介（仅底部卡片展示，选填，最多 160 字）', type: 'textarea', initial: ad?.description, maxLength: 160 },
        { key: 'link', label: '目标链接', initial: ad?.link, required: true },
        {
          key: 'image',
          label: '广告素材',
          hint: ({ placement }) => placement === 'home'
            ? '建议宽高比 3:2（1200 × 800 像素）。图片会居中裁切，请避开左上角赞助标识和右下角轮播按钮。'
            : '建议宽高比 3:1（900 × 300 像素）。图片将等比缩放，完整展示。',
          type: 'file',
          initial: ad?.image,
          required: true,
        },
        {
          key: 'from',
          label: '开始时间',
          type: 'datetime-local',
          initial: localTime(ad?.start),
          required: true,
        },
        {
          key: 'to',
          label: '结束时间',
          type: 'datetime-local',
          initial: localTime(ad?.end || Date.now() + 7 * 86400000),
          required: true,
        },
      ],
      (v) =>
        action(
          'admin/ad-save',
          {
            ...v,
            id: ad?.id,
            start: new Date(v.from).getTime(),
            end: new Date(v.to).getTime(),
          },
          '广告配置已保存',
        ),
    )
  }
  return (
    <div className="admin-layout">
      <button className="menu-toggle btn" aria-expanded={menuOpen} aria-controls="admin-nav"
        onClick={() => setMenuOpen(!menuOpen)}>
        <Menu />{tab}<ChevronDown />
      </button>
      <nav id="admin-nav" className="admin-nav" aria-label="运营导航" data-open={menuOpen}>
        {Object.entries(navigation).map(([name, Icon]) => (
          <div key={name}>
            {name === '站点管理' && <div className="nav-label">内容管理</div>}
            {name === '巡检' && <div className="nav-label">运营管理</div>}
            {name === '用户管理' && <div className="nav-label">系统管理</div>}
            {submenus[name] ? (
              <div className="nav-group">
                <button
                  aria-expanded={expanded[name]}
                  onClick={() => setExpanded((prev) => ({ ...prev, [name]: !prev[name] }))}
                >
                  <Icon size={17} />{name}<ChevronDown size={15} />
                </button>
                {expanded[name] && submenus[name].map((child) => (
                  <button key={child} aria-current={tab === child} onClick={() => selectTab(child)}>
                    {child}
                  </button>
                ))}
              </div>
            ) : (
              <button aria-current={tab === name} onClick={() => selectTab(name)}>
                <Icon size={17} />{name}
                {name === '收录申请' && (
                  <small>{info.applications.filter((a) => a.visibility === 'pending').length}</small>
                )}
              </button>
            )}
          </div>
        ))}
      </nav>
      <div className="admin-pane" key={tab}>
        {tab === '收录申请' && <Applications info={info} ctx={ctx} />}
        {tab === '盲盒管理' && <Lottery info={info} ctx={ctx} reload={async () => I(await api('admin'))} />}
        {tab === 'Banner 管理' && <Banners info={info} ctx={ctx} history={R} />}
        {tab === '公告通知' && <Notices info={info} ctx={ctx} />}
        {tab === '站点管理' && (
          <section className="panel">
            <div className="section-head">
              <h2>站点管理</h2>
              <div className="tabs site-views">
                <button aria-pressed={!manageCategories} className={!manageCategories ? 'active' : ''}
                  onClick={() => setManageCategories(false)}>
                  <Library size={16} />站点列表
                </button>
                <button aria-pressed={manageCategories} className={manageCategories ? 'active' : ''}
                  onClick={() => setManageCategories(true)}>
                  <Tags size={16} />站点分类
                </button>
              </div>
            </div>
            {manageCategories ? (
              <Categories ctx={ctx} info={info} category={selectedCategory}
                setCategory={setCategory} showSites={(name: string) => {
                  setCategory(name)
                  setQuery('')
                  S('all')
                  setManageCategories(false)
                }} />
            ) : (
              <div>
                <div className="section-head site-toolbar">
                  <div className="row site-filters">
                    <label className="site-search">
                      <Search size={16} />
                      <input type="search" aria-label="搜索站点" placeholder="搜索站点名称或网址"
                        value={query} onChange={(event) => setQuery(event.target.value)} />
                    </label>
                    <Choice
                      label="按站点分类筛选"
                      value={selectedCategory}
                      onChange={setCategory}
                      options={[{ value: '', label: '全部分类' }, ...c.categories]}
                    />
                    <Choice
                      label="按站点状态筛选"
                      value={status}
                      onChange={S}
                      options={[
                        'all',
                        'pending',
                        'published',
                        'offline',
                        'rejected',
                      ].map((value) => ({
                        value,
                        label: visText[value] || '所有站点',
                      }))}
                    />
                  </div>
                  <span className="muted" role="status">共 {filteredSites.length} 个站点</span>
                  <button className="primary" onClick={() => editSite(null)}>
                    <Plus />
                    添加站点
                  </button>
                </div>
                <div className="site-columns site-labels">
                  <input type="checkbox" aria-label="全选当前筛选结果" checked={allChecked}
                    ref={el => { if (el) el.indeterminate = count > 0 && !allChecked }}
                    disabled={batchBusy || !filteredSites.length}
                    onChange={() => setChecked(allChecked ? new Set() : new Set(filteredSites.map(s => s.id)))} />
                  {count ? (
                    <div className="row batch-actions">
                      <span role="status">已选 {count} 个站点</span>
                      <button className="btn" disabled={batchBusy} onClick={() =>
                        form(`批量修改分类（${count} 个站点）`, [{
                          key: 'category', label: '目标分类', type: 'select', required: true,
                          options: c.categories, initial: selected[0].category,
                        }], ({ category }) => batchUpdate({ category }))
                      }>修改分类</button>
                      {selected.every(s => s.visibility === 'offline') &&
                        <button className="btn" disabled={batchBusy} onClick={() => batchReview('published')}>批量上架</button>}
                      {selected.every(s => s.visibility === 'published') &&
                        <button className="btn" disabled={batchBusy} onClick={() => batchReview('offline')}>批量下架</button>}
                      <button className="btn batch-delete" disabled={batchBusy} onClick={batchDelete}>
                        <Trash2 />批量删除
                      </button>
                      <button className="btn" disabled={batchBusy} onClick={() => setChecked(new Set())}>取消选择</button>
                    </div>
                  ) : (
                    <><span>全选</span><span>分类</span><span title="站点详情页累计浏览量（PV）">访问次数</span><span>状态</span><span>操作</span></>
                  )}
                </div>
                {filteredSites.map((s) => (
                  <div className="list-row site-columns" key={s.id} data-selected={checked.has(s.id)}>
                    <input type="checkbox" aria-label={`选择站点 ${s.name}`} checked={checked.has(s.id)}
                      disabled={batchBusy} onChange={() => setChecked(previous => {
                        const next = new Set(previous)
                        if (next.has(s.id)) next.delete(s.id)
                        else next.add(s.id)
                        return next
                      })} />
                    <div className="site-identity">
                      <span className="site-letter" aria-hidden="true">{s.iconSaved && s.icon
                        ? <img src={s.icon} alt="" /> : Array.from(String(s.name))[0]}</span>
                      <div>
                        <strong>{s.name}</strong>
                        <small className="block muted">{s.url}</small>
                      </div>
                    </div>
                    <span className="site-category">{s.category}</span>
                    <span className="site-visits" title="站点详情页累计浏览量（PV）">
                      <span>访问次数 </span>{s.visits?.toLocaleString('zh-CN') ?? '—'}
                    </span>
                    <span className={'status ' + s.visibility}><i />{visText[s.visibility]}</span>
                    <div className="row site-actions">
                      <button className="btn" onClick={() => editSite(s)}>
                        <Pencil />
                        编辑
                      </button>
                      <button
                        className="btn"
                        onClick={() => R({ entity: 'site', target: s })}
                      >
                        <History />
                        历史
                      </button>
                      {['published', 'offline', 'rejected']
                        .filter(
                          (v) =>
                            v !== s.visibility &&
                            (v === 'published' ||
                              (v === 'offline' && s.visibility === 'published') ||
                              (v === 'rejected' && s.visibility === 'pending')),
                        )
                        .map((v) => (
                          <button
                            key={v}
                            className="btn"
                            onClick={() =>
                              run(() =>
                                action(
                                  'admin/review',
                                  { id: s.id, visibility: v },
                                  '状态已更新',
                                ),
                              )
                            }
                          >
                            {v === 'published'
                              ? '上架'
                              : v === 'offline'
                                ? '下架'
                                : '驳回'}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
                {!filteredSites.length && <p className="muted">当前筛选条件下暂无站点。</p>}
              </div>
            )}
          </section>
        )}
        {tab === '巡检' && (
          <section className="panel">
            <h2>巡检</h2>
            {!info.sites.length && <p className="muted">暂无可巡检的站点。</p>}
            {info.sites.map((s) => (
              <div className="list-row" key={s.id}>
                <div>
                  <strong>{s.name}</strong>　<Status s={s} />
                  <small className="block muted">
                    {date(s.checked)} ·{' '}
                    {s.job || s.lease > Date.now()
                      ? '任务排队或执行中'
                      : s.last?.reason || '等待下次巡检'}
                  </small>
                </div>
                <button
                  className="btn"
                  onClick={() =>
                    run(() =>
                      action('admin/check', { site: s.id }, '任务已提交'),
                    )
                  }
                >
                  <RefreshCw />
                  复查
                </button>
              </div>
            ))}
          </section>
        )}
        {placement && (
          <section className="panel">
            <div className="section-head">
              <h2>{tab}</h2>
              <button className="primary" onClick={() => editAd(null)}>
                <Plus />
                新建广告
              </button>
            </div>
            {placement === 'home' ? (
              <>
                <p className="muted">
                  首页按列表顺序轮播排期内已上架的前 5 条广告。建议上传 3:2 横图（1200 × 800 像素）。
                </p>
                <form className="row ad-interval" key={c.adSeconds}
                  onSubmit={(event) => {
                    event.preventDefault()
                    const seconds = Number(new FormData(event.currentTarget).get('seconds'))
                    run(() => action('admin/ad-interval', { seconds }, '轮播间隔已保存'))
                  }}
                >
                  <label htmlFor="ad-seconds">自动切换间隔</label>
                  <input id="ad-seconds" name="seconds" type="number" required
                    min={1} max={maxAdSeconds} defaultValue={c.adSeconds ?? defaultAdSeconds} />
                  秒
                  <button className="btn" type="submit">保存间隔</button>
                </form>
              </>
            ) : (
              <p className="muted">首页目录和站点详情页底部按列表顺序展示所有已上架且在排期内的广告，宽屏每行 4 张。</p>
            )}
            {!ads.length && (
              <p className="muted">
                暂无投放。上传素材并设置位置和排期后即可上架。
              </p>
            )}
            {ads.map((ad, index) => (
              <div className="list-row" key={ad.id}>
                <div>
                  <strong>{index + 1}. {ad.name}</strong>
                  <small className="block muted">
                    {slot[ad.placement]} · {ad.enabled ? '已启用' : '已下架'} ·{' '}
                    {date(ad.start)} 至 {date(ad.end)}
                  </small>
                </div>
                <div className="row">
                  <button className="btn" disabled={index === 0} onClick={() => moveAd(index, -1)}>上移</button>
                  <button className="btn" disabled={index === ads.length - 1} onClick={() => moveAd(index, 1)}>下移</button>
                  <button className="btn" onClick={() => editAd(ad)}>
                    编辑
                  </button>
                  <button
                    className="btn"
                    onClick={() => R({ entity: 'ad', target: ad })}
                  >
                    历史
                  </button>
                  <button
                    className="btn"
                    onClick={() =>
                      run(() =>
                        action(
                          'admin/ad-toggle',
                          { id: ad.id, enabled: !ad.enabled },
                          '投放状态已更新',
                        ),
                      )
                    }
                  >
                    {ad.enabled ? '下架' : '上架'}
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
        {tab === '意见建议' && <Suggestions />}
        {tab === '用户管理' && (
          <UserManagement levels={c.contributionLevels ?? defaultContributionLevels} users={info.users} applications={info.applications} ctx={ctx} />
        )}
        {settingFields[tab] && (
          <section className="panel settings-panel">
            <h2>{tab}</h2>
            <Form
              fields={settingFields[tab].map((field, i) => ({
                ...field,
                initial: tab === '贡献等级' ? (c.contributionLevels ?? defaultContributionLevels)[i] : c[field.key],
              }))}
              save={(v) => action('admin/settings', tab === '贡献等级'
                ? { contributionLevels: settingFields[tab].map(f => Number(v[f.key])) }
                : v, tab + '已保存')}
            />
          </section>
        )}
        {tab === '统计' && <Reports info={info} />}
      </div>
      {editor !== undefined && <SiteEditor site={editor} categories={c.categories}
        initialCategory={selectedCategory || c.categories[0]} action={action} close={() => editSite(undefined)} />}
      {rev && <Revisions {...rev} ctx={ctx} onClose={() => R(null)} />}
    </div>
  )
}
function Reports({ info }) {
  const [data, D] = useState<any>(null),
    [err, E] = useState('')
  async function load(v: any = {}) {
    const p = new URLSearchParams()
    for (const k of ['path', 'source', 'site', 'placement', 'creative'])
      if (v[k]) p.set(k, v[k])
    if (v.start)
      p.set('start', String(new Date(v.start + 'T00:00:00').getTime()))
    if (v.end) {
      const e = new Date(v.end + 'T00:00:00')
      e.setDate(e.getDate() + 1)
      p.set('end', String(e.getTime()))
    }
    D(await api('report?' + p.toString()))
  }
  useEffect(() => {
    load().catch((e) => E(e.message))
  }, [])
  return (
    <div className="stack reports">
      <h2>统计</h2>
      <details className="panel sx-disclosure">
        <summary>
          <SlidersHorizontal size={17} />
          筛选日期、页面、站点、来源与广告
          <ChevronDown size={16} />
        </summary>
        <Form
          button="应用筛选"
          fields={[
            { key: 'start', label: '开始日期', type: 'date' },
            { key: 'end', label: '结束日期', type: 'date' },
            { key: 'path', label: '页面路径' },
            { key: 'source', label: '来源域名' },
            {
              key: 'site',
              label: '收录站点',
              type: 'select',
              options: [
                { value: '', label: '全部站点' },
                ...info.sites.map((s) => ({ value: s.id, label: s.name })),
              ],
            },
            {
              key: 'placement',
              label: '位置',
              type: 'select',
              options: [
                { value: '', label: '全部位置' },
                { value: 'banner', label: '首页 Banner' },
                ...Object.entries(slot).map(([value, label]) => ({
                  value,
                  label,
                })),
              ],
            },
            {
              key: 'creative',
              label: '广告或 Banner',
              type: 'select',
              options: [
                { value: '', label: '全部素材' },
                ...info.banners.map((b) => ({
                  value: b.id,
                  label: 'Banner · ' + b.name,
                })),
                ...info.creatives.map((a) => ({ value: a.id, label: a.name })),
              ],
            },
          ]}
          save={load}
        />
      </details>
      {err && <p className="error">{err}</p>}
      {data && (
        <>
          <div className="metric-grid">
            {[
              ['浏览量 PV', data.summary.pv],
              ['访客数 UV', data.summary.uv],
              ['独立 IP', data.summary.ips],
            ].map(([k, v]) => (
              <div className="metric" key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <section className="panel">
            <h2>页面浏览量</h2>
            {data.pages.map((p) => (
              <div key={p.path} className="list-row">
                <span>{p.path}</span>
                <strong>{p.views}</strong>
              </div>
            ))}
            {!data.pages.length && <p>暂无记录</p>}
          </section>
          <section className="panel tablewrap">
            <h2>Banner 效果</h2>
            <table>
              <thead>
                <tr>
                  {['Banner', '展示', '点击', '点击率'].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.bannerStats.map((row) => (
                  <tr key={row.creative}>
                    <td>
                      {info.banners.find((b) => b.id === row.creative)?.name ||
                        '已删除 · ' + row.creative.slice(-6)}
                    </td>
                    <td>{row.impressions}</td>
                    <td>{row.clicks}</td>
                    <td>
                      {Number(row.impressions)
                        ? ((100 * row.clicks) / row.impressions).toFixed(2) +
                          '%'
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.bannerStats.length && <p className="muted">暂无记录</p>}
          </section>
          <section className="panel tablewrap">
            <h2>广告效果</h2>
            <table>
              <thead>
                <tr>
                  {['广告', '位置', '展示', '点击', '点击率'].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.adStats.map((a) => (
                  <tr key={a.creative + a.placement}>
                    <td>
                      {info.creatives.find((x) => x.id === a.creative)?.name ||
                        a.creative}
                    </td>
                    <td>{slot[a.placement]}</td>
                    <td>{a.impressions}</td>
                    <td>{a.clicks}</td>
                    <td>
                      {Number(a.impressions)
                        ? (
                            (100 * Number(a.clicks)) /
                            Number(a.impressions)
                          ).toFixed(1) + '%'
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel tablewrap">
            <h2>最近访问明细</h2>
            <table>
              <thead>
                <tr>
                  <th>时间</th>
                  <th>页面</th>
                  <th>来源</th>
                  {info.users && data.rows.some((r) => 'ip' in r) && (
                    <th>IP</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={i}>
                    <td>{date(Number(r.ts))}</td>
                    <td>{r.path}</td>
                    <td>{r.source}</td>
                    {'ip' in r && <td>{r.ip || '已清理'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  )
}

function Suggestions() {
  const [rows, setRows] = useState<Array<{
    id: string, submitter: string, name?: string, email?: string, added: number, content: string
  }> | null>(null)
  const [error, setError] = useState('')
  const [revision, reload] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    setRows(null)
    api('suggestions')
      .then(data => { if (active) setRows(data) })
      .catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [revision])

  return (
    <section className="panel suggestions">
      <div className="section-head">
        <h2>
          <MessageSquarePlus size={21} aria-hidden />意见建议
          {rows && <span>{rows.length}</span>}
        </h2>
        <button className="btn" onClick={() => reload(n => n + 1)} disabled={!rows && !error}>
          <RefreshCw size={16} />刷新
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!error && !rows && <p role="status">正在加载建议…</p>}
      {rows?.length === 0 && <div className="application-empty muted"><Inbox size={30} />暂无意见建议</div>}
      {!!rows?.length && (
        <div className="suggestion-grid site-labels" aria-hidden="true">
          <span>提交人</span><span>建议内容</span><span>提交时间</span>
        </div>
      )}
      {rows?.map(s => (
        <article className="suggestion-grid suggestion-row" key={s.id}>
          <div className="account-identity">
            <span className="account-avatar" aria-hidden>{Array.from(s.name || '?')[0].toUpperCase()}</span>
            <div><strong>{s.name || s.submitter}</strong><small>{s.email}</small></div>
          </div>
          <div className="suggestion-content">{s.content}</div>
          <time dateTime={new Date(s.added).toISOString()}>
            {new Date(s.added).toLocaleString('zh-CN', { hour12: false })}
          </time>
        </article>
      ))}
    </section>
  )
}

function Applications({ info, ctx }) {
  const [filter, setFilter] = useState('all')
  const applications = info.applications
  const visible = applications.filter((a) => filter === 'all' || a.visibility === filter)
  const emails = new Map<string, string>(info.users.map((user) => [user.id, user.email]))

  function review(id: string, visibility: 'published' | 'rejected') {
    ctx.run(() => ctx.action(
      'admin/application-review',
      { id, visibility },
      visibility === 'published' ? '已通过并上架' : '已驳回申请',
    ))
  }

  return (
    <section className="panel applications">
      <div className="section-head">
        <h2>收录申请</h2>
        <div className="tabs application-filters" role="group" aria-label="按审核状态筛选">
          {['all', 'pending', 'published', 'rejected'].map((key) => (
            <button key={key} aria-pressed={filter === key}
              className={filter === key ? 'active' : ''} onClick={() => setFilter(key)}>
              {key === 'all' ? '全部' : visText[key]}
              <span>{key === 'all' ? applications.length : applications.filter((a) => a.visibility === key).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="application-grid site-labels" aria-hidden="true">
        <span>申请站点</span><span>站点简介</span><span>申请人 / 提交时间</span><span>审核状态</span>
      </div>
      {!visible.length && (
        <div className="application-empty muted">
          <Inbox size={30} />
          {filter === 'all' ? '暂无收录申请' : '暂无' + visText[filter] + '的申请'}
        </div>
      )}
      {visible.map((a) => (
        <article className="list-row application-grid" key={a.id}>
          <div className="site-identity">
            <span className="site-letter" aria-hidden="true">{Array.from(String(a.name))[0]}</span>
            <div>
              <div className="application-name">
                <strong>{a.name}</strong><span>{a.category}</span>
              </div>
              <a href={a.url} target="_blank" rel="noopener noreferrer">
                {a.url} <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </div>
          <p>{a.description || '暂无简介'}</p>
          <div className="application-author">
            {emails.get(a.submitter) || '未知申请人'}
            <small className="block muted">{date(a.added)}</small>
          </div>
          <span className={'status ' + a.visibility}><i />{visText[a.visibility]}</span>
          {a.visibility === 'pending' && (
            <div className="row application-actions">
              <button className="btn" onClick={() => review(a.id, 'rejected')}>驳回</button>
              <button className="primary" onClick={() => review(a.id, 'published')}>通过并上架</button>
            </div>
          )}
        </article>
      ))}
    </section>
  )
}
