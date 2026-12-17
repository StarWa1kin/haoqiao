import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { sql, now, get, all } from './db.mjs'
import { Problem } from './net.mjs'
import { liveAds, liveBanners, short } from './data.mjs'
export function remote(req) {
  const direct = req.socket.remoteAddress?.replace(/^::ffff:/, '') || ''
  const trusted = (process.env.TRUSTED_PROXY_IPS || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
  if (trusted.includes(direct)) {
    const address = String(req.headers['x-real-ip'] || '').trim()
    if (isIP(address)) return address
  }
  return direct
}
export async function record(req, body) {
  const kind = body.kind
  if (
    !['pv', 'impression', 'click'].includes(kind) ||
    !/^[-\w:.~]{8,200}$/.test(body.event || '') ||
    !/^[-\w]{8,90}$/.test(body.visitor || '')
  )
    throw new Problem('无效统计事件')
  const site = short(body.site, 80),
    path = short(body.path, 180)
  if (!(path === '/' || path === '/directory' || path.startsWith('/sites/')))
    return {}
  if (
    path.startsWith('/sites/') &&
    (path !== '/sites/' + site ||
      (await get('site', site))?.visibility !== 'published')
  )
    return {}
  let placement = '',
    creative = ''
  if (kind !== 'pv' && body.placement === 'banner') {
    if (site || path.startsWith('/sites/')) return {}
    const banner = await get('banner', short(body.creative, 80))
    if (
      !banner ||
      !liveBanners([banner], await all('site')).length ||
      (kind === 'click' && banner.kind === 'none')
    )
      return {}
    placement = 'banner'
    creative = banner.id
  } else if (kind !== 'pv') {
    const ad = liveAds(await all('ad')).find(
      (a) =>
        a.creative === body.creative &&
        (a.placement === 'detail' || (!site && !path.startsWith('/sites/'))),
    )
    if (!ad) return {}
    placement = ad.placement
    creative = ad.creative
  }
  let source = '直接访问'
  try {
    if (body.source) source = new URL(body.source).hostname
  } catch {}
  const ip = remote(req),
    key = (await get('secret', 'analytics')).key
  await sql(
    'INSERT INTO traffic(id,ts,kind,path,site,source,visitor,ipkey,ip,placement,creative) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
    [
      body.event,
      now(),
      kind,
      path,
      site,
      source,
      body.visitor,
      createHmac('sha256', key).update(ip).digest('hex'),
      ip,
      placement,
      creative,
    ],
  )
  return {}
}
export async function report(u, p) {
  const start = Number(p.get('start') || now() - 7 * 86400000),
    end = Number(p.get('end') || now() + 1)
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end)
    throw new Problem('日期范围无效')
  const conditions = ['ts>=?', 'ts<?'],
    args = [start, end]
  for (const key of ['site', 'source', 'path', 'placement', 'creative'])
    if (p.get(key)) {
      conditions.push(key + '=?')
      args.push(p.get(key))
    }
  const where = conditions.join(' AND ')
  const [summary] = await sql(
    "SELECT COUNT(*) AS pv, COUNT(DISTINCT visitor) AS uv, COUNT(DISTINCT ipkey) AS ips FROM traffic WHERE kind='pv' AND " +
      where,
    args,
  )
  const pages = await sql(
    "SELECT path,COUNT(*) AS views FROM traffic WHERE kind='pv' AND " +
      where +
      ' GROUP BY path ORDER BY views DESC LIMIT 50',
    args,
  )
  const adStats = await sql(
    "SELECT creative,placement,SUM(CASE WHEN kind='click' THEN 1 ELSE 0 END) AS clicks,SUM(CASE WHEN kind='impression' THEN 1 ELSE 0 END) AS impressions FROM traffic WHERE kind<>'pv' AND " +
      where +
      ' GROUP BY creative,placement',
    args,
  )
  const rows = await sql(
    'SELECT ts,path,source' +
      (u.rawIP ? ',ip' : '') +
      " FROM traffic WHERE kind='pv' AND " +
      where +
      ' ORDER BY ts DESC LIMIT 100',
    args,
  )
  return {
    summary,
    pages,
    rows,
    adStats: adStats.filter((a) => a.placement !== 'banner'),
    bannerStats: adStats.filter((a) => a.placement === 'banner'),
  }
}
