import { all, get, put, tx, sql, uid, now } from './db.mjs'
import { probe } from './net.mjs'
export async function queue(site, manual = true) {
  if (site.job || site.lease > now()) return
  site.job = true
  site.manual = manual
  await put('site', site.id, site)
}
export async function workOne(inspect = probe) {
  const job = await tx(async () => {
    const sites = await all('site')
    const active = new Set(
      (await all('follow')).filter((f) => !f.removed).map((f) => f.site),
    )
    const eligible = sites.filter(
      (s) =>
        (s.job || s.visibility === 'published' || active.has(s.id)) &&
        !(s.lease > now()) &&
        (s.job || s.nextCheck <= now()),
    )
    const s = eligible.sort(
      (a, b) => Number(!!b.job) - Number(!!a.job) || a.nextCheck - b.nextCheck,
    )[0]
    if (!s) return null
    s.lease = now() + 30000
    s.token = uid()
    await put('site', s.id, s)
    return s
  })
  if (!job) return false
  const result = await inspect(job.url)
  await tx(async () => {
    const s = await get('site', job.id)
    if (!s || s.token !== job.token) return
    const c = await get('config', 'platform'),
      prior = s.status
    s.failures = result.ok || result.restricted ? 0 : (s.failures || 0) + 1
    s.status = result.restricted
      ? 'restricted'
      : result.ok
        ? 'healthy'
        : s.failures >= c.failures
          ? 'error'
          : s.status
    s.checked = now()
    s.last = result
    s.nextCheck = now() + c.interval * 60000
    const check = {
      site: s.id,
      ts: s.checked,
      ...result,
      manual: !!s.manual,
      status: s.status,
      transition: prior !== s.status,
    }
    await put('check', uid(), check)
    if (s.autoTitle && result.title) {
      s.name = result.title.slice(0, 80)
      s.autoTitle = false
    }
    if (result.icon && !s.iconSaved) s.icon = result.icon
    s.job = false
    s.lease = 0
    s.manual = false
    await put('site', s.id, s)
  })
  return true
}
export async function clean() {
  const c = await get('config', 'platform')
  await sql("UPDATE traffic SET ip='' WHERE ts<? AND ip<>''", [
    now() - c.retention * 86400000,
  ])
}
