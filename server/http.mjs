import { current } from './auth.mjs'
import { now } from './db.mjs'
import { Problem } from './net.mjs'

export function fail(msg = '无效操作') {
  throw new Problem(msg)
}
const limiters = new Map()
export function throttle(key, limit, ms) {
  const t = now(),
    r = limiters.get(key)
  if (!r || r.until < t) {
    if (limiters.size > 8192)
      for (const [k, v] of limiters) if (v.until < t) limiters.delete(k)
    limiters.set(key, { until: t + ms, hits: 1 })
    return
  }
  if (++r.hits > limit) throw new Problem('请求频繁，请稍后再试', 429)
}
async function parse(req, limit = 1050000) {
  let size = 0
  const chunks = []
  for await (const c of req) {
    size += c.length
    if (size > limit) throw new Problem('提交内容过大', 413)
    chunks.push(c)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}')
  } catch {
    fail('请求内容无效')
  }
}

export function apiHandler(dispatch, cookie) {
  return async (req, res, url) => {
    try {
      let body
      if (req.method === 'POST') {
        const origin = req.headers.origin
        if (
          req.headers['x-site-index'] !== '1' ||
          (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host))
        )
          throw new Problem('来源校验失败', 403)
        body = await parse(req, url.pathname === '/api/admin/banner-save' ? 1950000 : undefined)
      } else if (req.method !== 'GET') {
        throw new Problem('请求方法无效', 405)
      }
      const user = await current(req, cookie)
      const result = await dispatch(url.pathname.slice(5), url.searchParams, user, req, res, body)
      send(res, 200, result ?? { ok: true })
    } catch (e) {
      if (!e.status) console.error('API error:', e.message)
      send(res, e.status || 500, { error: e.status ? e.message : '服务暂时不可用' })
    }
  }
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(body))
}
