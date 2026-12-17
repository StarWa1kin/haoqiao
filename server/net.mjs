import { lookup, getServers, Resolver } from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import ipaddr from 'ipaddr.js'
export class Problem extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function address(raw, originOnly = false) {
  let u
  try {
    u = new URL(
      String(raw).includes('://') ? String(raw) : 'https://' + String(raw),
    )
  } catch {
    throw new Problem('请输入有效网址')
  }
  if (
    !['http:', 'https:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    !u.hostname.includes('.') ||
    u.hostname.endsWith('.local') ||
    u.hostname.endsWith('.localhost')
  )
    throw new Problem('请使用公开的 HTTP 或 HTTPS 域名')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (ipaddr.isValid(host) && !isPublic(host))
    throw new Problem('请使用公网地址')
  return originOnly ? u.origin : u.href
}
function isPublic(ip) {
  try {
    return ipaddr.process(ip).range() === 'unicast'
  } catch {
    return false
  }
}
const virtual = (ip) => /^198\.(18|19)\./.test(ip)
async function once(url, deadline, limit = 49152, metadata = false) {
  const u = new URL(address(url)),
    hostname = u.hostname
  let records = await lookup(hostname, { all: true })
  if (metadata && records.length && records.every(r => virtual(r.address))) {
    const servers = getServers().filter(ip => !virtual(ip))
    if (servers.length) {
      const resolver = new Resolver({ timeout: 1500, tries: 1 })
      resolver.setServers(servers)
      const ips = await resolver.resolve4(hostname).catch(() => [])
      records = ips.map(address => ({ address, family: 4 }))
    }
  }
  if (!records.length || records.some((r) => !isPublic(r.address)))
    throw Object.assign(new Error('检测节点的 DNS 返回了受限地址'), {
      code: 'PROBE_RESTRICTED',
    })
  const target = records.find((r) => r.family === 4) || records[0]
  return new Promise((resolve, reject) => {
    const remaining = deadline - Date.now()
    if (remaining <= 0) return reject(new Error('检测超时'))
    const req = (u.protocol === 'https:' ? https : http).get(
      u,
      {
        agent: false,
        autoSelectFamily: false,
        lookup: (_h, _o, cb) => cb(null, target.address, target.family),
        headers: {
          'user-agent': 'SiteIndex-Monitor/1.0',
          'accept-encoding': 'identity',
        },
      },
      (res) => {
        const cert = res.socket.getPeerCertificate?.()
        const parts = []
        let bytes = 0
        const done = () => {
          const body = Buffer.concat(parts)
          if (metadata) return resolve({
            body, url: u.href, code: res.statusCode,
            location: res.headers.location, type: res.headers['content-type'] || '',
          })
          const html = body.toString('utf8')
          const title = (html.match(/<title[^>]*>([^<]{1,300})<\/title>/i) ||
            [])[1]?.trim()
          resolve({
            code: res.statusCode,
            location: res.headers.location,
            cert: cert?.valid_to || '',
            title,
            icon: new URL('/favicon.ico', u).href,
          })
        }
        res.on('data', (chunk) => {
          const room = limit - bytes
          if (room > 0) parts.push(chunk.subarray(0, room))
          bytes += chunk.length
          if (bytes >= limit) {
            done()
            res.destroy()
          }
        })
        res.on('end', done)
        res.on('error', reject)
        res.on('aborted', () => reject(new Error('连接中断')))
      },
    )
    const timer = setTimeout(
      () => req.destroy(new Error('检测超时')),
      remaining,
    )
    req.once('close', () => clearTimeout(timer))
    req.on('error', reject)
  })
}
export async function fetchPublic(url, limit, timeout) {
  const deadline = Date.now() + timeout
  let timer
  async function follow() {
    for (let i = 0; i < 5; i++) {
      const result = await once(url, deadline, limit, true)
      if ([301, 302, 303, 307, 308].includes(result.code) && result.location) {
        url = new URL(result.location, result.url).href
        continue
      }
      if (result.code < 200 || result.code >= 300)
        throw new Problem('网站返回 HTTP ' + result.code)
      return result
    }
    throw new Problem('重定向次数过多')
  }
  try {
    return await Promise.race([follow(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Problem('抓取超时')), timeout)
    })])
  } finally {
    clearTimeout(timer)
  }
}
export async function probe(url) {
  const start = Date.now(),
    deadline = start + 10000
  let timer
  try {
    const job = async () => {
      let next = url
      for (let i = 0; i < 5; i++) {
        const r = await once(next, deadline)
        if ([301, 302, 303, 307, 308].includes(r.code) && r.location) {
          next = new URL(r.location, next).href
          continue
        }
        return {
          ok: r.code >= 200 && r.code < 400,
          code: r.code,
          ms: Date.now() - start,
          cert: r.cert,
          title: r.title,
          icon: r.icon,
          reason: r.code >= 400 ? 'HTTP ' + r.code : '',
        }
      }
      throw new Error('重定向次数过多')
    }
    return await Promise.race([
      job(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('检测超时')), 10000)
      }),
    ])
  } catch (e) {
    return {
      ok: false,
      restricted: e.code === 'PROBE_RESTRICTED',
      code: 0,
      ms: Date.now() - start,
      reason: String(e.message).slice(0, 160),
      cert: '',
    }
  } finally {
    clearTimeout(timer)
  }
}
