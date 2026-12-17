import { branding } from '../shared/branding.mjs'
import { lottery } from './lottery.mjs'
import { ratingLevel } from '../shared/ratings.mjs'
import { listingDay, defaultDailyListingLimit, defaultContributionLevels, contributionLevel, listedSitesByUser } from '../shared/listing.mjs'
import { defaultAdSeconds } from '../shared/ads.mjs'
import { all, get, uid, now, put, siteFields, sql } from './db.mjs'
import { Problem, address } from './net.mjs'
import { publicUser, hash } from './auth.mjs'
export const short = (v, n = 150) =>
  String(v ?? '')
    .trim()
    .slice(0, n)
export const fields = ['name', 'url', 'category', 'description']
export const pair = (user, site) => user + '~' + site
export const published = (s) => s.visibility === 'published'
export async function ownership(u, site) {
  return u && (await get('owner', pair(u.id, site)))?.verified
}
export async function visible(u, s) {
  if (!s) return false
  if (published(s) || u?.role === 'admin') return true
  if (!u) return false
  const f = await get('follow', pair(u.id, s.id))
  return !!(
    s.submitter === u.id ||
    (f && !f.removed) ||
    (await ownership(u, s.id))
  )
}
export function siteView(s) {
  const {
    id,
    name,
    url,
    link,
    added,
    category,
    description,
    status,
    checked,
    last,
    visibility,
    job,
    lease,
    icon,
  } = s
  return {
    id,
    name,
    url,
    link: link || url,
    added,
    category,
    description,
    status,
    checked,
    last: last
      ? { code: last.code, ms: last.ms, cert: last.cert, reason: last.reason }
      : null,
    visibility,
    busy: !!(job || lease > now()),
    icon,
  }
}
export function publicContact(config) {
  return {
    webmasterEmail: config.webmasterEmail ?? '',
    webmasterWechat: config.webmasterWechat ?? '',
    webmasterWechatQr: config.webmasterWechatQr ?? '',
  }
}
export async function siteVisits() {
  const views = await sql("SELECT site, COUNT(*) AS visits FROM traffic WHERE kind = 'pv' AND path = '/sites/' || site GROUP BY site")
  return new Map(views.map((row) => [row.site, Number(row.visits)]))
}
export async function contributions(user) {
  const [applications, users, config] = await Promise.all([
    all('application'), all('user'), get('config', 'platform'),
  ])
  const levels = config.contributionLevels ?? defaultContributionLevels
  const counts = listedSitesByUser(applications)
  const sorted = users.filter(u => !u.disabled && counts.has(u.id))
    .map(u => {
      const count = counts.get(u.id).size
      const level = u.contributionLevelOverride ?? contributionLevel(count, levels)
      return { id: u.id, name: u.name, count, level }
    })
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
  let rank = 0, mine = null
  const rows = []
  for (const [i, { id, name, count, level }] of sorted.entries()) {
    if (count !== sorted[i - 1]?.count) rank = i + 1
    const self = id === user?.id
    if (self) mine = { rank, count }
    if (i < 50) rows.push({ rank, count, name, self, level })
  }
  return { rows, mine, levels, myOverride: user?.contributionLevelOverride ?? null }
}

export async function state(u) {
  const [sites, config, follows, owners, groups, ads, banners, visits, ratings, votes] =
    await Promise.all([
      all('site'),
      get('config', 'platform'),
      u ? all('follow') : [],
      u ? all('owner') : [],
      u ? get('groups', u.id) : null,
      all('ad'),
      all('banner'),
      siteVisits(),
      all('rating'),
      u ? all('vote:' + u.id) : [],
    ])
  const totals = new Map(ratings.map(r => [r.id, r]))
  const today = listingDay(now())
  const choices = new Map(votes.filter(v => v.day === today).map(v => [v.id, v.choice]))
  const existing = new Set(sites.map(s => s.id))
  const mine = follows.filter((f) => f.user === u?.id && !f.removed && existing.has(f.site)),
    mineOwners = owners.filter((v) => v.user === u?.id && v.verified && existing.has(v.site))
  const visibleIds = new Set([...mine, ...mineOwners].map((x) => x.site))
  return {
    user: publicUser(u),
    lottery: await lottery(),
    config: {
      theme: config.theme,
      ...branding(config),
      ...publicContact(config),
      categories: config.categories,
      dailyListingLimit: config.dailyListingLimit ?? defaultDailyListingLimit,
      contributionLevels: config.contributionLevels ?? defaultContributionLevels,
      adSeconds: config.adSeconds ?? defaultAdSeconds,
    },
    sites: sites
      .filter(
        (s) =>
          published(s) ||
          visibleIds.has(s.id) ||
          (u && s.submitter === u.id) ||
          u?.role === 'admin',
      )
      .sort((a, b) => b.added - a.added)
      .map((s) => {
        const { hype = 0, flop = 0 } = totals.get(s.id) ?? {}
        const rating = { hype, flop, level: ratingLevel({ hype, flop }, config), choice: choices.get(s.id) }
        return { ...siteView(s), visits: visits.get(s.id) ?? 0, rating }
      }),
    applications: u
      ? (await all('application'))
          .filter((a) => a.submitter === u.id)
          .sort((a, b) => b.added - a.added)
      : [],
    follows: mine,
    groups: groups?.names || [],
    owned: mineOwners.map((x) => x.site),
    ads: liveAds(ads),
    ...bannerFeed(banners, sites),
  }
}
export function compareAds(a, b) {
  return (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
    b.updated - a.updated || a.id.localeCompare(b.id)
}
export function liveAds(ads) {
  const result = []
  const time = now()
  for (const slot of ['home', 'detail']) {
    const active = ads
      .filter(
        (a) =>
          a.enabled &&
          a.placement === slot &&
          a.start <= time &&
          a.end > time,
      )
      .sort(compareAds)
      .slice(0, slot === 'home' ? 5 : undefined)
    for (const ad of active)
      result.push({
        id: ad.id,
        creative: creativeId(ad),
        name: ad.name,
        description: ad.description || "",
        image: ad.image,
        link: ad.link,
        placement: ad.placement,
      })
  }
  return result
}
export async function siteDetail(u, id) {
  const s = await get('site', id)
  if (!(await visible(u, s))) throw new Problem('站点未公开或不存在', 404)
  const owner = !!(await ownership(u, id))
  const checks = (await all('check'))
    .filter((c) => c.site === id)
    .sort((a, b) => b.ts - a.ts)
  const releases = (await all('release'))
    .filter((r) => r.site === id)
    .sort((a, b) => b.ts - a.ts || b.added - a.added)
  const timeline = [
    ...checks
      .filter((c) => c.transition || c.manual)
      .map((c) => ({ ...c, type: 'check' })),
    ...releases.map((r) => ({
      id: r.id,
      type: r.type,
      ts: r.ts,
      version: r.version,
      note: owner ? r.note : '',
      source: r.source,
    })),
  ].sort((a, b) => b.ts - a.ts)
  return {
    site: siteView(s),
    owner,
    checks: checks.slice(0, 50),
    timeline: timeline.slice(0, 100),
    currentVersion: releases[0]?.version || '',
    versions: owner ? [...new Set(releases.map((r) => r.version))] : [],
  }
}
export async function findOrAdd(url, u) {
  url = address(url, true)
  const s = (await all('site')).find((x) => x.url === url)
  if (s) return s
  const category = (await get('config', 'platform')).categories[0] || '其他'
  const site = {
    id: uid(),
    url,
    name: new URL(url).hostname,
    description: '',
    category,
    visibility: 'private',
    status: 'pending',
    checked: 0,
    failures: 0,
    added: now(),
    nextCheck: now(),
    autoTitle: true,
    submitter: u.id,
    job: true,
  }
  await put('site', site.id, site)
  return site
}
export async function addRevision(entity, target, fields, u, restored = null) {
  const revisions = (await all('revision')).filter(
    (r) => r.entity === entity && r.target === target,
  )
  const seq = Math.max(0, ...revisions.map((r) => r.seq)) + 1
  await put('revision', uid(), {
    entity,
    target,
    seq,
    fields,
    actor: u.name,
    actorId: u.id,
    ts: now(),
    restored,
  })
}
export function adFields(a) {
  return Object.fromEntries(
    ['name', 'image', 'link', 'placement', 'start', 'end'].map((k) => [
      k,
      a[k],
    ]),
  )
}
export function creativeId(a) {
  return a.id + '~' + hash(a.image).slice(0, 16)
}
export async function editSite(s, data, u, source) {
  const name = short(data.name, 80)
  if (!name) throw new Problem('请填写站名')
  const config = await get('config', 'platform')
  if (!config.categories.includes(data.category))
    throw new Problem('请选择已有分类')
  Object.assign(s, {
    name,
    category: data.category,
    description: short(data.description, 350),
    ...(data.icon !== undefined ? { icon: data.icon, iconSaved: true } : {}),
    link: address(data.url),
    autoTitle: false,
  })
  await put('site', s.id, s)
  await addRevision('site', s.id, { ...siteFields(s), url: s.link }, u, source)
}
export function adInput(data) {
  const name = short(data.name, 90),
    image = String(data.image || ''),
    start = Number(data.start),
    end = Number(data.end)
  if (
    !name ||
    !['home', 'detail'].includes(data.placement) ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start >= end
  )
    throw new Problem('请填写广告名称、位置和有效排期')
  if (
    !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image) ||
    image.length > 950000
  )
    throw new Problem('请上传小于 680 KB 的 PNG、JPEG 或 WebP 图片')
  return {
    name,
    description: short(data.description, 160),
    image,
    link: address(data.link),
    placement: data.placement,
    start,
    end,
  }
}

export function liveBanners(banners, sites, time = now()) {
  return banners
    .filter(
      (b) =>
        b.enabled &&
        b.start <= time &&
        (!b.end || time < b.end) &&
        ((b.kind !== 'site' && b.kind !== 'category') ||
          sites.some(
            (s) =>
              published(s) &&
              (b.kind === 'site' ? s.id : s.category) === b.target,
          )),
    )
    .sort((a, b) => a.rank - b.rank)
    .map(({ name, enabled, rank, ...banner }) => banner)
}

export function bannerFeed(rows, sites, previous = '') {
  const time = now()
  const banners = liveBanners(rows, sites, time)
  const version = hash(JSON.stringify(banners))
  let delay = 30000
  for (const b of rows) {
    if (!b.enabled) continue
    for (const boundary of [b.start, b.end])
      if (boundary > time) delay = Math.min(delay, boundary - time)
  }
  return {
    bannerVersion: version,
    bannerDelay: delay,
    banners: previous === version ? undefined : banners,
  }
}
