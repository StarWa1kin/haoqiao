'use client'
import { brandFields } from '../../shared/branding.mjs'
import { defaultAdSeconds, maxAdSeconds } from '../../shared/ads.mjs'
import { Library, Inbox, Tags, GalleryHorizontal, Activity, Megaphone, ChartColumn, Users, Settings } from 'lucide-react'
import Banners from './banners'
import { Choice } from '../../shared/controls'
import { SlidersHorizontal, ChevronDown } from 'lucide-react'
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
const navigation = {
  站点管理: Library,
  收录申请: Inbox,
  'Banner 管理': GalleryHorizontal,
  巡检: Activity,
  广告管理: Megaphone,
  统计: ChartColumn,
  用户: Users,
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
    k === 'image' || k === 'mobile' ? (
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
        <span className="muted">共 {names.length} 个分类</span>
        <button
          className="primary"
          disabled={names.length >= 40}
          onClick={() => edit()}
        >
          <Plus />
          新增分类
        </button>
      </div>
      <p className="muted">
        门户按此顺序展示分类。首页精选展示前 3 个有公开站点的分类。
      </p>
      {names.map((name, i) => {
        const count = info.sites.filter((s) => s.category === name).length
        return (
          <div className="list-row" key={name}>
            <div>
              <strong>{name}</strong>
              <button className="category-sites" onClick={() => showSites(name)}>
                查看站点（{count}）
              </button>
            </div>
            <div className="row">
              <button className="btn" disabled={!i} onClick={() => move(i, -1)}>
                上移
              </button>
              <button
                className="btn"
                disabled={i === names.length - 1}
                onClick={() => move(i, 1)}
              >
                下移
              </button>
              <button className="btn" onClick={() => edit(name)}>
                重命名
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
                删除
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Admin({ ctx }) {
  const [manageCategories, setManageCategories] = useState(false)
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
  if (err) return <div className="error">{err}</div>
  if (!info) return <div className="panel">读取后台数据…</div>
  const { run, action, form } = ctx,
    c = info.config
  const selectedCategory = c.categories.includes(category) ? category : ''
  const filteredSites = info.sites.filter(
    (s) => (!selectedCategory || s.category === selectedCategory) &&
      (status === 'all' || s.visibility === status),
  )
  function editSite(s) {
    form(
      s ? '编辑站点资料' : '新增公开站点',
      [
        { key: 'name', label: '站点名称', required: true, initial: s?.name },
        {
          key: 'url',
          label: '访问链接',
          required: true,
          initial: s?.link || s?.url,
        },
        {
          key: 'category',
          label: '分类',
          type: 'select',
          options: c.categories,
          initial: s?.category ?? (selectedCategory || c.categories[0]),
        },
        {
          key: 'description',
          label: '站点简介',
          type: 'textarea',
          initial: s?.description,
        },
      ],
      (v) =>
        action(
          s ? 'admin/site-edit' : 'admin/site-create',
          { id: s?.id, ...v },
          '已保存站点资料',
        ),
    )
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
      <nav className="admin-nav" aria-label="运营导航">
        {Object.entries(navigation).map(([name, Icon]) =>
          submenus[name] ? (
            <div key={name} className="nav-group">
              <button
                aria-expanded={expanded[name]}
                onClick={() => setExpanded((prev) => ({ ...prev, [name]: !prev[name] }))}
              >
                <Icon size={17} />{name}<ChevronDown size={15} />
              </button>
              {expanded[name] && submenus[name].map((child) => (
                <button key={child} aria-current={tab === child} onClick={() => T(child)}>
                  {child}
                </button>
              ))}
            </div>
          ) : (
            <button key={name} aria-current={tab === name} onClick={() => T(name)}>
              <Icon size={17} />{name}
              {name === '收录申请' && (
                <small>{info.applications.filter((a) => a.visibility === 'pending').length}</small>
              )}
            </button>
          ),
        )}
      </nav>
      <div className="admin-pane" key={tab}>
        {tab === '收录申请' && (
          <section className="panel">
            <h2>收录申请</h2>
            {!info.applications.length && (
              <p className="muted">暂无收录申请。</p>
            )}
            {info.applications.map((a) => (
              <div className="list-row" key={a.id}>
                <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <strong>{a.name}</strong>
                  <small className="block muted">
                    {a.category} · {a.url}
                  </small>
                  <p>{a.description}</p>
                  <small className="muted">
                    {info.users.find((user) => user.id === a.submitter)?.email}{' '}
                    · {visText[a.visibility]}
                  </small>
                </div>
                {a.visibility === 'pending' && (
                  <div className="row">
                    {['published', 'rejected'].map((visibility) => (
                      <button
                        key={visibility}
                        className={
                          visibility === 'published' ? 'primary' : 'btn'
                        }
                        onClick={() =>
                          run(() =>
                            action(
                              'admin/application-review',
                              { id: a.id, visibility },
                              visibility === 'published'
                                ? '已通过并上架'
                                : '已驳回申请',
                            ),
                          )
                        }
                      >
                        {visibility === 'published' ? '通过并上架' : '驳回'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
        {tab === 'Banner 管理' && <Banners info={info} ctx={ctx} history={R} />}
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
                  S('all')
                  setManageCategories(false)
                }} />
            ) : (
              <div>
                <div className="section-head">
                  <div className="row">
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
                    <span className="muted">共 {filteredSites.length} 个站点</span>
                  </div>
                  <button className="primary" onClick={() => editSite(null)}>
                    <Plus />
                    添加站点
                  </button>
                </div>
                {filteredSites.map((s) => (
                  <div className="list-row" key={s.id}>
                    <div>
                      <strong>{s.name}</strong>
                      <small className="block muted">
                        {s.category} · {s.url} · {visText[s.visibility]}
                      </small>
                    </div>
                    <div className="row">
                      <button className="btn" onClick={() => editSite(s)}>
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
        {tab === '用户' && (
          <section className="panel">
            {info.users.map((v) => (
              <div className="list-row" key={v.id}>
                <div>
                  <strong>{v.name}</strong>
                  <small className="block muted">
                    {v.email} · {v.role} · {v.disabled ? '已停用' : '正常'}
                  </small>
                </div>
                <div className="row">
                  {v.role === 'admin' &&
                    ctx.user.rawIP &&
                    v.id !== ctx.user.id && (
                      <button
                        className="btn"
                        onClick={() =>
                          run(() =>
                            action(
                              'admin/user',
                              { ...v, rawIP: !v.rawIP },
                              '明细权限已更新',
                            ),
                          )
                        }
                      >
                        {v.rawIP ? '收回 IP 权限' : '授予 IP 权限'}
                      </button>
                    )}
                  <button
                    className="btn"
                    disabled={v.id === ctx.user.id}
                    onClick={() =>
                      run(() =>
                        action(
                          'admin/user',
                          { ...v, disabled: !v.disabled },
                          '账号状态已更新',
                        ),
                      )
                    }
                  >
                    {v.disabled ? '启用' : '停用'}
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
        {settingFields[tab] && (
          <section className="panel">
            <h2>{tab}</h2>
            <Form
              fields={settingFields[tab].map((field) => ({
                ...field,
                initial: c[field.key],
              }))}
              save={(v) => action('admin/settings', v, tab + '已保存')}
            />
          </section>
        )}
        {tab === '统计' && <Reports info={info} />}
      </div>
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
    <div className="stack">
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
