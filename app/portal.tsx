'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Compass,
  Bookmark,
  FolderGit2,
  Gift,
  Settings2,
  Search,
  Menu,
  LogIn,
  LogOut,
  Upload,
  Mail,
  Layers,
  Code2,
  BookOpen,
  ChevronRight,
  Grid2X2,
  SlidersHorizontal,
  Monitor,
  Sun,
  Moon,
  Sparkles,
  LayoutGrid,
  Activity,
  FolderPlus,
  Pin,
  GripVertical,
  SquarePen,
  ExternalLink,
  Library,
  UserRound,
  ArrowUpDown,
} from 'lucide-react'
import {
  api,
  Card,
  Modal,
  Form,
  SponsorList,
  track,
  catIcons,
  Logo,
  date,
  Status,
  visText,
  domain,
} from './ui'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from 'motion/react'
import Featured, { Sponsors } from './featured'
import { Choice } from '../shared/controls'
import { RoutePage, SitePage, type PageTransition } from './route-page'
import NoticePopup from './notices'
import Lottery from './lottery'
import Detail from './detail'
import { defaultMode } from '../shared/themes.mjs'
import Winter from '../shared/winter'

export default function Portal({ initial, initialPath }) {
  const [data, D] = useState(initial),
    [path, P] = useState(initialPath),
    [query, Q] = useState(''),
    [cat, C] = useState('全部'),
    [sort, O] = useState('visits')
  const [mobile, M] = useState(false),
    [noticeDismissed, dismissNotice] = useState(false),
    [modal, MD] = useState<any>(null),
    [toast, T] = useState<any>(null),
    [epoch, R] = useState(0),
    [pageView, V] = useState({ path: '', id: '' }),
    [guestMode, setGuestMode] = useState('')
  const [filter, F] = useState('全部'),
    [group, G] = useState(''),
    [selected, Sel] = useState(''),
    [drag, Drag] = useState(''),
    [loginMode, L] = useState('login')
  const search = useRef<HTMLInputElement>(null),
    afterLogin = useRef<null | (() => Promise<any>)>(null),
    timer = useRef<any>(null),
    catRef = useRef<HTMLDivElement>(null),
    lastPath = useRef('')
  const view = pageView.path === path ? pageView.id : ''
  const historyPosition = useRef(0)
  const [transition, setTransition] = useState<PageTransition>({ direction: 1 })
  const u = data.user,
    dir = ['/', '/directory'].includes(path),
    work = path === '/work',
    owned = path === '/owned',
    lottery = path === '/lottery',
    settings = path === '/settings',
    siteId = path.startsWith('/sites/') ? decodeURIComponent(path.slice(7)) : ''
  const notify = (text, undo = null) => {
    T({ text, undo })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => T(null), undo ? 7000 : 3500)
  }
  async function refresh() {
    const fresh = await api('state')
    D(fresh)
    C((current) => fresh.config.categories.includes(current) ? current : '全部')
    R((x) => x + 1)
    return fresh
  }
  function nav(to, event?: React.MouseEvent<HTMLElement>) {
    if (to !== window.location.pathname) {
      const next: PageTransition = { direction: 1, scrollY: window.scrollY }
      const main = event?.currentTarget.closest('main')
      if (main && event.detail > 0 && to.startsWith('/sites/')) {
        // The next main starts at the same document position after scrolling to the top.
        const rect = main.getBoundingClientRect()
        next.origin = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top - window.scrollY,
        }
      }
      historyPosition.current += 1
      window.history.pushState(
        { siteIndexPosition: historyPosition.current },
        '',
        to,
      )
      setTransition(next)
      P(to)
    }
    M(false)
    MD(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  useEffect(() => {
    historyPosition.current = window.history.state?.siteIndexPosition ?? 0
    window.history.replaceState(
      { ...window.history.state, siteIndexPosition: historyPosition.current },
      '',
    )
    const requested = new URLSearchParams(window.location.search).get('category')
    if (dir && data.config.categories.includes(requested)) category(requested)
    const pop = (event: PopStateEvent) => {
      const next = event.state?.siteIndexPosition ?? 0
      setTransition({
        direction: next < historyPosition.current ? -1 : 1,
        scrollY: window.scrollY,
      })
      historyPosition.current = next
      P(location.pathname)
      M(false)
      MD(null)
    }
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        search.current?.focus()
      }
      if (e.key === 'Escape') M(false)
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('keydown', key)
      clearTimeout(timer.current)
    }
  }, [])
  useEffect(() => {
    let request = 0
    const syncAppearance = async () => {
      const id = ++request
      try {
        const appearance = await api('appearance')
        if (id === request) {
          D((prev) => ({ ...prev, config: { ...prev.config, ...appearance } }))
        }
      } catch {
        // Keep the current branding if the connection is unavailable.
      }
    }
    window.addEventListener('focus', syncAppearance)
    return () => {
      request++
      window.removeEventListener('focus', syncAppearance)
    }
  }, [])
  const mode = (u ? u.mode : guestMode) || defaultMode(data.config.theme)
  const nextMode = mode === 'dark' ? 'light' : 'dark'
  const modeLabel = nextMode === 'light' ? '切换到明亮模式' : '切换到暗黑模式'
  useEffect(() => {
    try {
      const saved = localStorage.getItem('portal-mode')
      if (saved === 'light' || saved === 'dark') setGuestMode(saved)
    } catch {}
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = data.config.theme
    document.documentElement.dataset.mode = mode
  }, [mode, data.config.theme])
  useEffect(() => {
    if (lastPath.current === path) return
    lastPath.current = path
    const id = crypto.randomUUID()
    V({ path, id })
    if (dir || siteId) track({ kind: 'pv', path, site: siteId, event: id })
  }, [path])
  function openAuth(after = null) {
    afterLogin.current = after
    L('login')
    MD({ kind: 'auth' })
  }
  function guard(fn) {
    if (!u) {
      openAuth(fn)
      return
    }
    return fn()
  }
  async function action(cmd, body, msg = '') {
    await api(cmd, body)
    await refresh()
    if (msg) notify(msg)
  }
  function run(fn) {
    Promise.resolve()
      .then(fn)
      .catch((e) => notify(e.message))
  }
  function form(title, fields, save, button = '保存') {
    MD({ kind: 'form', title, fields, button, save })
  }
  function dialog(title, node) {
    MD({ kind: 'node', title, node })
  }
  useEffect(() => {
    if (!u) return
    const delay = 86400000 - ((Date.now() + 8 * 3600000) % 86400000)
    const timer = setTimeout(() => run(refresh), delay + 500)
    return () => clearTimeout(timer)
  }, [data.user])
  function rate(site, choice) {
    run(() => guard(() => action('rate', { site, choice }, '锐评成功，明天还能再评')))
  }
  function toggle(s) {
    const f = data.follows.find((x) => x.site === s.id)
    return guard(async () => {
      await api(f ? 'unfollow' : 'follow', { site: s.id })
      await refresh()
      notify(
        f ? '已取消关注' : '已加入我的关注',
        f
          ? async () => {
              await action('follow', { site: s.id }, '已恢复关注')
            }
          : null,
      )
    })
  }
  function applyForListing() {
    guard(() => {
      const limit = data.config.dailyListingLimit
      if (limit === 0) return notify('平台已暂停收录申请')
      form(
        '申请收录',
        [
          {
            key: 'name', label: '站点名称', required: true,
            hint: `每人每天最多提交 ${limit} 次，北京时间零点重置。驳回的申请也计入次数。`,
          },
          { key: 'url', label: '站点网址', placeholder: 'https://example.com', required: true },
          { key: 'category', label: '站点分类', type: 'select', options: data.config.categories },
          { key: 'description', label: '站点简介', type: 'textarea', required: true },
        ],
        (v) => action('submit', v, '申请已提交，可在「我的提交」查看审核进度'),
        '提交申请',
      )
    })
  }
  function editFollow(s) {
    const f = data.follows.find((x) => x.site === s.id)
    form(
      '整理关注',
      [
        { key: 'note', label: '私人备注', initial: f.note },
        {
          key: 'group',
          label: '分组',
          type: 'select',
          initial: f.group,
          options: [{ value: '', label: '未分组' }, ...data.groups],
        },
        {
          key: 'pinned',
          label: '置顶',
          type: 'select',
          initial: f.pinned ? 'yes' : 'no',
          options: [
            { value: 'no', label: '普通排序' },
            { value: 'yes', label: '置顶' },
          ],
        },
      ],
      async (v) =>
        action(
          'follow-edit',
          { ...v, site: s.id, pinned: v.pinned === 'yes' },
          '关注设置已保存',
        ),
    )
  }
  async function contactWebmaster() {
    M(false)
    const pending = {
      kind: 'contact',
      title: '联系站长',
      node: <p role="status">正在加载联系方式…</p>,
    }
    MD(pending)
    let contact
    try {
      contact = await api('contact')
    } catch {
      MD((current) => current === pending
        ? { ...pending, node: <p role="alert">联系方式加载失败，请稍后重新打开。</p> }
        : current)
      return
    }
    const { webmasterEmail: email, webmasterWechat: wechat, webmasterWechatQr: qr } = contact
    MD((current) => current === pending ? {
      ...pending,
      node: email || wechat || qr ? (
        <div className="stack" style={{ overflowWrap: 'anywhere' }}>
          {email && (
            <section className="field">
              <strong>邮箱</strong>
              <a href={`mailto:${email.replaceAll('%', '%25')}`}>{email}</a>
            </section>
          )}
          {(wechat || qr) && (
            <section className="field">
              <strong>微信</strong>
              {wechat && <span style={{ userSelect: 'all' }}>{wechat}</span>}
              {qr && <img src={qr} alt="站长微信二维码" style={{ width: 220, maxWidth: '100%', height: 'auto' }} />}
            </section>
          )}
        </div>
      ) : (
        <p>站长暂未公开联系方式。</p>
      ),
    } : current)
  }
  const ctx = {
    data,
    refresh,
    action,
    run,
    form,
    dialog,
    notify,
    nav,
    guard,
    toggle,
    rate,
    epoch,
    openAuth,
    close: () => MD(null),
  }
  const Page = siteId ? SitePage : RoutePage
  const tickets = data.applications.filter(a => a.visibility === 'published' && !a.draw)
  const known = dir || work || owned || lottery || settings || !!siteId
  const name = lottery ? '抽盲盒' : dir
    ? '发现广场'
    : work
      ? '我的关注'
      : owned
        ? '我的提交'
        : settings
          ? '外观设置'
          : siteId
            ? '站点详情'
            : '页面不存在'
  const publicSites = data.sites.filter((s) => s.visibility === 'published')
  const shown = publicSites
    .filter(
      (s) =>
        (cat === '全部' || s.category === cat) &&
        [s.name, s.url, s.description, s.category].some((t) =>
          t.toLowerCase().includes(query.toLowerCase()),
        ),
    )
    .sort((a, b) => {
      if (sort === 'az') return a.name.localeCompare(b.name)
      if (sort === 'visits' && a.visits !== b.visits) return b.visits - a.visits
      return b.added - a.added
    })
  const mine = data.follows
    .map((f) => ({ f, s: data.sites.find((s) => s.id === f.site) }))
    .filter((x) => x.s)
    .sort(
      (a, b) =>
        Number(b.f.pinned) - Number(a.f.pinned) || a.f.order - b.f.order,
    )
  const filtered = mine.filter(
    ({ f, s }) =>
      (filter !== '只看异常' || s.status === 'error') &&
      (!group || f.group === group),
  )
  function category(c) {
    C(c)
    Q('')
    if (!dir) nav('/')
    M(false)
    setTimeout(
      () =>
        catRef.current?.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'instant'
            : 'smooth',
          block: 'start',
        }),
      60,
    )
  }
  function changeMode(value: 'light' | 'dark') {
    if (u) return run(() => action('mode', { mode: value }))
    setGuestMode(value)
    try {
      localStorage.setItem('portal-mode', value)
    } catch {}
  }
  const menu = (Icon, label, to) => (
    <button
      className={
        'nav-item ' + (path === to || (to === '/' && dir) ? 'active' : '')
      }
      key={to}
      onClick={() => nav(to)}
    >
      <Icon size={18} />
      {label}
    </button>
  )
  const needLogin = (
    <div className="empty">
      <Bookmark size={28} />
      <h3>登录后使用{name}</h3>
      <p>通过账号保存关注站点和个人设置。</p>
      <button className="primary" onClick={() => openAuth()}>
        登录或注册
      </button>
    </div>
  )
  const { siteName, siteEnglishName, siteLogo, siteDomain, siteSlogan, siteTitle } = data.config
  const protectedPage = work || owned
  const reduceMotion = useReducedMotion()
  return (
    <MotionConfig reducedMotion="user">
      <title>{siteTitle}</title>
      {dir && <link rel="canonical" href={'https://' + siteDomain + '/'} />}
      <link rel="icon" href={siteLogo || '/icon.png'} />
      <Winter theme={data.config.theme} />
      <div className="shell">
        {mobile && (
          <button
            className="sidebar-scrim"
            aria-label="关闭导航"
            onClick={() => M(false)}
          />
        )}
        <aside className={'sidebar ' + (mobile ? 'open' : '')}>
          <a
            href="/"
            className="brand"
            onClick={(e) => {
              e.preventDefault()
              nav('/')
            }}
          >
            <img src={siteLogo || '/icon.png'} alt="" />
            <div>
              <div className="brand-name" title={siteName}>{siteName}</div>
              <small title={siteEnglishName}>{siteEnglishName}</small>
            </div>
          </a>
          <nav aria-label="主导航">
            <span className="nav-label">导航</span>
            {menu(Compass, '发现广场', '/')}
            {menu(Bookmark, '我的关注', '/work')}
            {menu(FolderGit2, '我的提交', '/owned')}
            {menu(Gift, '抽盲盒', '/lottery')}
            <span className="nav-label">站点分类</span>
            {data.config.categories.map((c, i) => {
              const Icon = Object.hasOwn(catIcons, c) ? catIcons[c] : Layers
              return (
                <button
                  key={c}
                  className={'nav-item ' + (dir && cat === c ? 'active' : '')}
                  onClick={() => category(c)}
                >
                  <Icon size={17} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c}>{c}</span>
                  <small className="nav-count">
                    {publicSites.filter((s) => s.category === c).length}
                  </small>
                </button>
              )
            })}
          </nav>
          <div className="sidebar-bottom">
            <div className="rail-divider" />
            <button
              type="button"
              className="nav-item"
              onClick={contactWebmaster}
            >
              <Mail size={18} />
              联系站长
            </button>
          </div>
        </aside>
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label="打开导航"
            onClick={() => M(true)}
          >
            <Menu />
          </button>
          <span className="breadcrumb">
            <LayoutGrid size={16} /> <span title={siteName}>{siteName}</span> <ChevronRight size={14} />
            <strong>{name}</strong>
          </span>
          <div className="top-tools">
            <label className="search">
              <Search size={17} />
              <input
                ref={search}
                aria-label="搜索目录"
                placeholder="搜索站点、工具…"
                value={query}
                onChange={(e) => {
                  Q(e.target.value)
                  if (!dir) {
                    C('全部')
                    nav('/')
                  }
                }}
              />
              <kbd>Ctrl K</kbd>
            </label>
            <button
              className="icon-btn theme-shortcut"
              aria-label={modeLabel}
              title={modeLabel}
              onClick={() => changeMode(nextMode)}
            >
              {nextMode === 'light' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {u ? (
              <button
                className="avatar"
                title={u.name + ' · 账号设置'}
                onClick={() => nav('/settings')}
              >
                {u.name.slice(0, 1)}
              </button>
            ) : (
              <button className="btn secondary" onClick={() => openAuth()}>
                <LogIn size={15} />
                登录
              </button>
            )}
          </div>
        </header>
        <div className="route-stage">
          <div className="route-glass" aria-hidden="true" />
          <AnimatePresence initial={false} custom={transition} mode="popLayout">
            <Page key={path} transition={transition}>
              <div className="page-head">
                <div>
                  <h1>{name}</h1>
                  <p>
                    {lottery ? '每通过一条收录申请，即可获得一次开盒机会。' : dir
                      ? siteSlogan
                      : work
                        ? '整理关注清单，追踪站点的最新状态。'
                        : owned
                          ? '查看收录进度，管理已验证的站点。'
                          : settings
                            ? '选择工作台和公开目录的显示风格。'
                            : ''}
                  </p>
                </div>
                {(dir || work || owned) && (
                  <button
                    className={'btn ' + (work ? 'primary' : 'secondary')}
                    onClick={applyForListing}
                  >
                    <Upload />
                    申请收录
                  </button>
                )}
              </div>
              {lottery && <Lottery key={u?.id || 'guest'} data={data} tickets={tickets}
                login={() => openAuth()} submit={applyForListing} refresh={refresh} run={run}
                onDraw={(id, draw) => D(prev => ({ ...prev, applications: prev.applications.map(
                  a => a.id === id ? { ...a, draw } : a,
                ) }))} />}
              {dir && (
                <>
                  <div className="home-showcase">
                    <Featured initial={data.banners} version={data.bannerVersion} delay={data.bannerDelay} view={view} path={path} onBrowse={category} nav={nav} />
                    <Sponsors
                      seconds={data.config.adSeconds}
                      items={data.ads.filter((a) => a.placement === 'home')}
                      path={path}
                      view={view}
                    />
                  </div>
                  <div className="section-head" ref={catRef}>
                    <div className="row">
                      <Library size={20} />
                      <h2>站点目录</h2>
                      <span className="count">{shown.length}</span>
                    </div>
                    <div className="sort">
                      <ArrowUpDown size={15} />
                      <Choice
                        label="站点排序"
                        value={sort}
                        onChange={O}
                        options={[
                          { value: 'visits', label: '访问次数' },
                          { value: 'recent', label: '最近收录' },
                          { value: 'az', label: '名称排序' },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="chips">
                    {['全部', ...data.config.categories].map((c) => (
                      <button
                        key={c}
                        className={
                          'chip directory-chip ' + (cat === c ? 'active' : '')
                        }
                        aria-pressed={cat === c}
                        onClick={() => C(c)}
                      >
                        {cat === c && (
                          <motion.span
                            aria-hidden
                            className="chip-fill"
                            layoutId="directory-category"
                            transition={{
                              duration: reduceMotion ? 0 : 0.2,
                              ease: 'easeOut',
                            }}
                          />
                        )}
                        <span>{c === '全部' ? '全部站点' : c}</span>
                      </button>
                    ))}
                  </div>
                  <div className="cards">
                    <AnimatePresence initial={false}>
                      {shown.map((s) => (
                        <Card
                          key={s.id}
                          s={s}
                          follow={data.follows.some((f) => f.site === s.id)}
                          onRate={rate}
                          onFollow={() => run(() => toggle(s))}
                          onOpen={(event) => nav('/sites/' + s.id, event)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                  {!shown.length && (
                    <div className="empty">
                      未找到匹配的站点。
                      <button
                        className="btn"
                        onClick={() => {
                          Q('')
                          C('全部')
                        }}
                      >
                        清除筛选
                      </button>
                    </div>
                  )}
                </>
              )}
              {protectedPage && !u ? needLogin : null}
              {work && u && (
                <>
                  <div className="metric-grid">
                    {[
                      ['已关注', mine.length],
                      [
                        '运行异常',
                        mine.filter((x) => x.s.status === 'error').length,
                      ],
                      ['我的分组', data.groups.length],
                      [
                        '最近检测',
                        date(Math.max(0, ...mine.map((x) => x.s.checked || 0))),
                      ],
                    ].map(([k, v]) => (
                      <div className="metric" key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="section-head">
                    <div className="row">
                      {['全部', '只看异常'].map((n) => (
                        <button
                          key={n}
                          className={'chip ' + (filter === n ? 'active' : '')}
                          onClick={() => F(n)}
                        >
                          {n}
                        </button>
                      ))}
                      <Choice
                        label="按分组筛选"
                        value={group}
                        onChange={G}
                        options={[
                          { value: '', label: '所有分组' },
                          ...data.groups,
                        ]}
                      />
                    </div>
                    <button
                      className="btn"
                      onClick={() =>
                        form(
                          '新建分组',
                          [{ key: 'name', label: '分组名称', required: true }],
                          (v) => action('group', v, '分组已创建'),
                        )
                      }
                    >
                      <FolderPlus />
                      新建分组
                    </button>
                  </div>
                  {filtered.length ? (
                    <div className="work-grid">
                      <div className="panel work-list">
                        {filtered.map(({ f, s }) => (
                          <div
                            key={s.id}
                            className={
                              'work-row ' + (selected === s.id ? 'active' : '')
                            }
                            draggable
                            onDragStart={() => Drag(s.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              const a = mine.map((x) => x.s.id)
                              if (!drag || drag === s.id) return
                              const from = mine.find((x) => x.s.id === drag)
                              if (
                                from.f.group !== f.group ||
                                from.f.pinned !== f.pinned
                              ) {
                                notify('请在相同分组和置顶状态内排序')
                                return
                              }
                              a.splice(a.indexOf(drag), 1)
                              a.splice(a.indexOf(s.id), 0, drag)
                              run(() => action('follow-order', { ids: a }))
                              Drag('')
                            }}
                          >
                            <GripVertical size={15} />
                            <button
                              className="plain grow"
                              onClick={() => Sel(s.id)}
                            >
                              <strong>
                                {f.pinned && <Pin size={12} />}{' '}
                                {f.note || s.name}
                              </strong>
                              <small>
                                {domain(s.url)} · {f.group || '未分组'}
                              </small>
                              <Status s={s} />
                            </button>
                            <button
                              className="icon-btn"
                              aria-label={'整理 ' + s.name}
                              onClick={() => editFollow(s)}
                            >
                              <SquarePen />
                            </button>
                          </div>
                        ))}
                      </div>
                      <Detail
                        key={
                          filtered.find((x) => x.s.id === selected)?.s.id ||
                          filtered[0].s.id
                        }
                        id={
                          filtered.find((x) => x.s.id === selected)?.s.id ||
                          filtered[0].s.id
                        }
                        ctx={ctx}
                        compact
                      />
                    </div>
                  ) : (
                    <div className="empty">
                      <h3>
                        {mine.length
                          ? filter === '只看异常' && !group
                            ? mine.every((x) => x.s.status === 'healthy')
                              ? '所有关注站点运行正常'
                              : '当前没有已判定的异常站点'
                            : '当前分组没有匹配的站点'
                          : '还没有关注站点'}
                      </h3>
                      <button
                        className="btn"
                        onClick={
                          mine.length
                            ? () => {
                                F('全部')
                                G('')
                              }
                            : () => nav('/')
                        }
                      >
                        {mine.length ? '显示全部' : '浏览站点目录'}
                      </button>
                    </div>
                  )}
                </>
              )}
              {owned && u && (
                <div className="stack">
                  <section className="panel split">
                    <div><h2>可开盲盒 {tickets.length} 次</h2>
                      <small className="muted">每条收录申请审核通过后可抽一次</small></div>
                    <button className="primary" onClick={() => nav('/lottery')}><Gift/>抽盲盒</button>
                  </section>
                  {data.applications.length > 0 && (
                    <section className="panel">
                      <div className="split">
                        <h2>我的收录申请</h2>
                        <button className="btn" onClick={() => run(refresh)}>刷新进度</button>
                      </div>
                      {data.applications.map((a) => (
                        <div className="list-row" key={a.id}>
                          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            <strong>{a.name}</strong>
                            <small className="block muted">{a.url}</small>
                          </div>
                          {a.site && publicSites.some((s) => s.id === a.site) ? (
                            <button className="btn" onClick={(event) => nav('/sites/' + a.site, event)}>
                              已通过 · 查看站点
                            </button>
                          ) : (
                            <span>{a.site ? '已通过' : visText[a.visibility]}</span>
                          )}
                        </div>
                      ))}
                    </section>
                  )}
                  {data.owned.length ? (
                    data.sites
                      .filter((s) => data.owned.includes(s.id))
                      .map((s) => (
                        <button
                          key={s.id}
                          className="panel split"
                          onClick={(event) => nav('/sites/' + s.id, event)}
                        >
                          <span className="row">
                            <Logo s={s} />
                            {s.name}
                          </span>
                          <span>
                            发布版本 <ChevronRight size={14} />
                          </span>
                        </button>
                      ))
                  ) : (
                    <div className="empty">
                      <h3>尚未验证站点归属</h3>
                      <p>从站点详情发起 DNS 验证，完成后即可管理发布版本。</p>
                      <button className="btn" onClick={() => nav('/work')}>
                        选择关注站点
                      </button>
                    </div>
                  )}
                </div>
              )}
              {siteId && <Detail key={siteId} id={siteId} ctx={ctx} />}
              {(dir || siteId) && (
                <SponsorList
                  key={path}
                  contact={contactWebmaster}
                  items={data.ads.filter((a) => a.placement === 'detail')}
                  path={path}
                  site={siteId}
                  view={view}
                />
              )}
              {settings && (
                <div className="stack">
                  <section className="panel">
                    <h2>显示模式</h2>
                    <div className="theme-grid">
                      {(['light', 'dark'] as const).map((value) => (
                        <button
                          key={value}
                          className="theme-choice"
                          aria-pressed={mode === value}
                          onClick={() => changeMode(value)}
                        >
                          {value === 'light' ? <Sun size={20} /> : <Moon size={20} />}
                          {value === 'light' ? '明亮模式' : '暗黑模式'}
                        </button>
                      ))}
                    </div>
                  </section>
                  {u && (
                    <div className="panel split">
                      <span>
                        <strong>{u.name}</strong>
                        <br />
                        <small>{u.email}</small>
                      </span>
                      <button
                        className="btn"
                        onClick={() =>
                          run(async () => {
                            await action('logout', {})
                            nav('/')
                          })
                        }
                      >
                        <LogOut />
                        退出登录
                      </button>
                    </div>
                  )}
                </div>
              )}
              {!known && (
                <div className="empty">
                  页面不存在{' '}
                  <button className="btn" onClick={() => nav('/')}>
                    返回目录
                  </button>
                </div>
              )}
            </Page>
          </AnimatePresence>
        </div>
        {dir && !modal && !mobile && !noticeDismissed && (
          <NoticePopup close={() => dismissNotice(true)} />
        )}
        {modal && (
          <Modal
            key={modal.kind + String(modal.title)}
            title={
              modal.kind === 'auth'
                ? loginMode === 'login'
                  ? '登录' + siteName
                  : '创建账号'
                : modal.title
            }
            close={() => MD(null)}
          >
            {modal.kind === 'auth' ? (
              <>
                <div className="tabs">
                  {[
                    ['login', '登录'],
                    ['register', '注册'],
                  ].map(([k, n]) => (
                    <button
                      key={k}
                      className={loginMode === k ? 'active' : ''}
                      onClick={() => L(k)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <Form
                  key={loginMode}
                  fields={[
                    ...(loginMode === 'register'
                      ? [{ key: 'name', label: '昵称', required: true }]
                      : []),
                    {
                      key: 'email',
                      label: loginMode === 'login' ? '账号或邮箱' : '邮箱',
                      type: loginMode === 'login' ? 'text' : 'email',
                      required: true,
                    },
                    {
                      key: 'password',
                      label: '密码',
                      type: 'password',
                      required: true,
                      hint: loginMode === 'register' ? '至少 10 个字符' : '',
                    },
                  ]}
                  button={loginMode === 'login' ? '登录' : '注册并登录'}
                  save={async (v) => {
                    await api(loginMode, v)
                    await refresh()
                    MD(null)
                    const fn = afterLogin.current
                    afterLogin.current = null
                    if (fn) await fn()
                  }}
                />
              </>
            ) : modal.kind === 'form' ? (
              <Form
                fields={modal.fields}
                button={modal.button}
                save={async (v) => {
                  const result = await modal.save(v)
                  if (result !== false) MD(null)
                }}
              />
            ) : (
              modal.node
            )}
          </Modal>
        )}
        {toast && (
          <div className="toast" role="status">
            {toast.text}{' '}
            {toast.undo && (
              <button onClick={() => run(toast.undo)}>撤销</button>
            )}
          </div>
        )}
      </div>
    </MotionConfig>
  )
}
