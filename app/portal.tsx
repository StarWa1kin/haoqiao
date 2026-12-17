'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Compass,
  Bookmark,
  FolderGit2,
  Gift,
  Trophy,
  Settings2,
  Search,
  Menu,
  LogIn,
  LogOut,
  Upload,
  Mail,
  MessageSquarePlus,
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
  ArrowRight,
  Info,
} from 'lucide-react'
import {
  api,
  Card,
  Form,
  Modal,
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
import AuthDialog, { checkNickname, nicknameField } from './auth'
import PortalModal from './portal-modal'
import NoticePopup from './notices'
import Contributions from './contributions'
import { contributionLevel, frameNames, listedSitesByUser } from '../shared/listing.mjs'
import Lottery from './lottery'
import Detail from './detail'
import { defaultMode } from '../shared/themes.mjs'
import Winter from '../shared/winter'

function matchesSite(site, term: string) {
  return [site.name, site.url, site.description, site.category].some((value) =>
    value.toLowerCase().includes(term.toLowerCase()),
  )
}

function moveSearch(field: HTMLLabelElement, trigger: HTMLButtonElement, current?: DOMRect) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const panel = field.closest<HTMLElement>('.directory-search')!
  const from = field.getBoundingClientRect()
  const to = trigger.getBoundingClientRect()
  if (!to.width) return

  const frame = (rect: DOMRect) => ({
    transform: `translate(${rect.left - from.left}px, ${rect.top - from.top}px)`,
    maxWidth: `${rect.width}px`,
    height: `${rect.height}px`,
  })
  panel.dataset.travel = current ? 'out' : 'in'
  return field.animate(current ? [frame(current), frame(to)] : [frame(to), frame(from)], {
    duration: current ? 260 : 440,
    easing: current ? 'cubic-bezier(.35,0,.25,1)' : 'cubic-bezier(.35,.05,.18,1)',
    fill: 'both',
  })
}

function SearchDialog({ sites, initial, close, openSite, submit, trigger }) {
  const [draft, setDraft] = useState(initial)
  const reduceMotion = useReducedMotion()
  const field = useRef<HTMLLabelElement>(null)
  const flight = useRef<Animation | undefined>(undefined)
  const closing = useRef(false)
  // React Aria hides the surface until it is ready. Start only on reveal.
  function enter(panel: HTMLElement) {
    const node = field.current
    if (!node || closing.current) return
    panel.dataset.ready = 'true'
    node.control?.focus({ preventScroll: true })
    const animation = moveSearch(node, trigger.current)
    flight.current = animation
    if (animation) animation.onfinish = () => {
      animation.cancel()
      delete panel.dataset.travel
    }
  }
  useEffect(() => () => flight.current?.cancel(), [])
  function leave(done: () => void) {
    if (closing.current) return
    closing.current = true
    const node = field.current
    if (!node) return done()
    const current = node.getBoundingClientRect()
    flight.current?.cancel()
    const animation = moveSearch(node, trigger.current, current)
    if (!animation) return done()
    flight.current = animation
    animation.onfinish = done
  }
  const term = draft.trim()
  const results = term
    ? sites.filter((site) => matchesSite(site, term))
    : [...sites].sort((a, b) => b.visits - a.visits)
  const visibleResults = results.slice(0, 6)
  return (
    <Modal title="搜索目录" className="directory-search" onEnter={enter} close={() => leave(close)} heading={
      <label ref={field} className="search">
        <Search size={19} />
        <input
          aria-label="搜索目录"
          placeholder="搜索站点、工具…"
          value={draft}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              leave(() => submit(term))
            }
          }}
        />
      </label>
    }>
      <div className="search-summary" role="status">
        {term ? results.length ? `找到 ${results.length} 个站点` : '未找到匹配的站点，试试其他关键词' : '热门站点'}
      </div>
      <div className="search-results" style={{ height: `calc(var(--result-height) * ${visibleResults.length})` }}>
        <AnimatePresence initial={false} mode="popLayout">
          {visibleResults.map((site) => (
            <motion.button
              key={site.id}
              layout="position"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, pointerEvents: 'auto' }}
              exit={{ opacity: 0, y: -4, pointerEvents: 'none' }}
              transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
              onClick={() => leave(() => openSite(site.id))}
            >
              <Logo s={site} />
              <span>{site.name}<small>{domain(site.url)}</small></span>
              <ChevronRight size={16} />
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      <button className="search-submit" onClick={() => leave(() => submit(term))}>
        {term ? '查看全部搜索结果' : '浏览全部站点'} <kbd>Enter</kbd>
      </button>
    </Modal>
  )
}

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
    [drag, Drag] = useState('')
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const afterLogin = useRef<null | (() => Promise<any>)>(null),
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
    board = path === '/contributions',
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
        if (!document.querySelector('[role="dialog"], dialog[open]')) {
          M(false)
          MD({ kind: 'search' })
        }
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
  function form(title, fields, save, button = '保存', tip = '') {
    MD({ kind: 'form', title, fields, button, save, tip })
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
            placeholder: '请输入网站名称',
          },
          { key: 'url', label: '站点网址', placeholder: 'https://example.com', required: true },
          { key: 'category', label: '站点分类', type: 'select', options: data.config.categories },
          { key: 'description', label: '站点简介', type: 'textarea', required: true,
            placeholder: '用几句话介绍网站的主要功能和适用人群' },
        ],
        (v) => action('submit', v, '申请已提交，可在「我的提交」查看审核进度'),
        '提交申请',
        `每人每天可提交 ${limit} 次，驳回也计入次数。额度在北京时间零点重置。`,
      )
    })
  }
  function editFollow(s) {
    const f = data.follows.find((x) => x.site === s.id)
    form(
      '整理关注',
      [
        { key: 'note', label: '私人备注', initial: f.note, placeholder: '写下关注这个网站的原因（选填）' },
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
  function suggest() {
    M(false)
    guard(() => form(
      '提交建议',
      [{
        key: 'content', label: '意见或建议', type: 'textarea', required: true,
        maxLength: 1000, placeholder: '你遇到了什么问题，或希望我们改进哪些地方？',
      }],
      async (values) => {
        await api('suggestion', values)
        notify('建议已提交，感谢你的反馈！')
      },
      '提交建议',
      '最多 1000 字。管理员可查看你的昵称、邮箱和建议内容。',
    ))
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
    rate: u ? rate : null,
    epoch,
    openAuth,
    close: () => MD(null),
  }
  const Page = siteId ? SitePage : RoutePage
  const tickets = data.applications.filter(a => a.visibility === 'published' && !a.draw)
  const count = listedSitesByUser(data.applications).get(u?.id)?.size ?? 0
  const level = u?.contributionLevelOverride ?? contributionLevel(count, data.config.contributionLevels)
  const known = board || dir || work || owned || lottery || settings || !!siteId
  const name = board ? '贡献榜' : lottery ? '抽盲盒' : dir
    ? '发现广场'
    : work
      ? '我的关注'
      : owned
        ? '我的提交'
        : settings
          ? '个人资料'
          : siteId
            ? '站点详情'
            : '页面不存在'
  const publicSites = data.sites.filter((s) => s.visibility === 'published')
  const shown = publicSites
    .filter(
      (s) =>
        (cat === '全部' || s.category === cat) &&
        matchesSite(s, query),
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
  function category(c, term = '') {
    C(c)
    Q(term)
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
  const protectedPage = work || owned || settings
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
            {menu(Trophy, '贡献榜', '/contributions')}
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
            <button type="button" className="nav-item" onClick={suggest}>
              <MessageSquarePlus size={18} />
              提交建议
            </button>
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
            <button className="search" aria-label="搜索目录" aria-haspopup="dialog"
              ref={searchTrigger} aria-expanded={modal?.kind === 'search'}
              onClick={() => MD({ kind: 'search' })}>
              <Search size={17} />
              <span>{dir && query || '搜索站点、工具…'}</span>
              <kbd>Ctrl K</kbd>
            </button>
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
                data-frame={level}
                aria-label={u.name + ' · 个人资料'}
                title={`${u.name} · Lv.${level} · 累计收录 ${count} 个 · 个人资料`}
                onClick={() => nav('/settings')}
              >
                {Array.from(String(u.name))[0]}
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
              <div className={settings ? "page-head profile-heading" : "page-head"}>
                <div>
                  <h1>{name}</h1>
                  {!settings && <p>
                    {board ? '按累计审核通过的网站数排名，同一网站只计一次。' : lottery ? '每通过一条收录申请，即可获得一次开盒机会。' : dir
                      ? siteSlogan
                      : work
                        ? '整理关注清单，追踪站点的最新状态。'
                        : owned
                          ? '查看收录进度，管理已验证的站点。'
                          : ''}
                  </p>}
                </div>
                {(dir || work || owned || board) && (
                  <button
                    className={'btn ' + (work ? 'primary' : 'secondary')}
                    onClick={applyForListing}
                  >
                    <Upload />
                    申请收录
                  </button>
                )}
              </div>
              {board && <Contributions key={u?.id || 'guest'} user={u} login={() => openAuth()} />}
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
                  <div className="section-head directory-heading" ref={catRef}>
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
                          onRate={ctx.rate}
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
                          [{ key: 'name', label: '分组名称', required: true, placeholder: '例如：常用工具' }],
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
              {settings && u && (
                <section className="panel profile" aria-label="账号信息">
                  <div className="profile-identity">
                    <span className="avatar" data-frame={level} aria-hidden>
                      {Array.from(String(u.name))[0]}
                    </span>
                    <div className="profile-name">
                      <h2>{u.name}</h2>
                      <span className="profile-title">
                        <Trophy size={15} aria-hidden />
                        Lv.{level} · {frameNames[level - 1] ?? '新成员'}
                      </span>
                    </div>
                    <button className="btn secondary" onClick={() =>
                      form('修改昵称', [{ ...nicknameField, initial: u.name }], (v) => {
                        checkNickname(v.name)
                        return action('nickname', v, '昵称已修改')
                      })
                    }><SquarePen />修改昵称</button>
                  </div>
                  <div className="profile-line">
                    <span><Mail />登录邮箱</span>
                    <span>{u.email}</span>
                  </div>
                  <div className="profile-line">
                    <span><Library />累计收录</span>
                    <strong>{count} 个网站</strong>
                    <button onClick={() => nav('/contributions')}>
                      查看贡献榜<ChevronRight />
                    </button>
                  </div>
                  <div className="profile-footer">
                    <button className="btn" onClick={() => run(async () => {
                      await action('logout', {})
                      nav('/')
                    })}><LogOut />退出登录</button>
                  </div>
                </section>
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
        {modal?.kind === 'search' ? (
          <SearchDialog sites={publicSites} initial={dir ? query : ''}
            trigger={searchTrigger}
            close={() => MD(null)}
            openSite={(id) => nav('/sites/' + id)}
            submit={(term) => {
              MD(null)
              category('全部', term)
            }}
          />
        ) : modal?.kind === 'auth' ? (
          <AuthDialog
            name={siteName}
            logo={siteLogo}
            close={() => MD(null)}
            save={async (mode, values) => {
              await api(mode, values)
              await refresh()
              MD(null)
              const fn = afterLogin.current
              afterLogin.current = null
              if (fn) await fn()
            }}
          />
        ) : modal && (
          <PortalModal
            key={modal.kind + String(modal.title)}
            name={siteName}
            logo={siteLogo}
            title={modal.title}
            close={() => MD(null)}
          >
            {modal.tip && <p className="form-tip"><Info size={17} aria-hidden />{modal.tip}</p>}
            {modal.kind === 'form' ? (
              <Form
                fields={modal.fields}
                button={<>{modal.button}<ArrowRight size={18} aria-hidden /></>}
                save={async (v) => {
                  const result = await modal.save(v)
                  if (result !== false) MD(null)
                }}
              />
            ) : (
              <div className="portal-content">{modal.node}</div>
            )}
          </PortalModal>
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
