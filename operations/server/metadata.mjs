import { parse } from 'parse5'
import sharp from 'sharp'
import decodeIco from 'decode-ico'
import { address, fetchPublic, Problem } from '../../server/net.mjs'

function absolute(value, base) {
  try {
    if (value?.trim()) return address(new URL(value, base).href)
  } catch {}
}

export function extract(html, url) {
  const root = parse(html).childNodes.find(n => n.tagName === 'html')
  const head = root.childNodes.find(n => n.tagName === 'head')
  const tags = head.childNodes.map(node => ({
    tag: node.tagName,
    text: node.childNodes?.[0]?.value,
    ...Object.fromEntries((node.attrs || []).map(a => [a.name, a.value])),
  }))
  const base = absolute(tags.find(t => t.tag === 'base')?.href, url) || url
  const meta = new Map()
  const icons = []
  for (const t of tags) {
    if (t.tag === 'meta' && t.content?.trim())
      meta.set((t.property || t.name || '').toLowerCase(), t.content.trim())
    if (t.tag !== 'link') continue
    const rel = (t.rel || '').toLowerCase().split(/\s+/)
    const apple = rel.some(r => r === 'apple-touch-icon' || r === 'apple-touch-icon-precomposed')
    if (!apple && !rel.includes('icon')) continue
    const href = absolute(t.href, base)
    if (!href) continue
    const svg = t.type === 'image/svg+xml' || /\.svg($|\?)/i.test(href)
    const size = Math.max(...(t.sizes || '').split(/\s+/).map(v => parseInt(v) || 0))
    icons.push({ href, rank: svg ? 1024 : size || (apple ? 180 : 32) })
  }
  const clean = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n)
  const name = meta.get('og:site_name') || meta.get('application-name') ||
    meta.get('og:title') || tags.find(t => t.tag === 'title')?.text || meta.get('twitter:title')
  const description = meta.get('description') || meta.get('og:description') || meta.get('twitter:description')
  const fallback = new URL('/favicon.ico', url).href
  const ranked = icons.sort((a,b) => b.rank - a.rank).map(i => i.href)
  return { name: clean(name, 80), description: clean(description, 350),
    icons: [...new Set([...Array.from(new Set(ranked)).slice(0, 3), fallback])] }
}

async function thumbnail(bytes, manual = false) {
  const options = { limitInputPixels: 16777216 }
  let image
  if (!manual && bytes.readUInt32LE(0) === 65536) {
    if (bytes.readUInt16LE(4) > 24) throw new Error('图标帧过多')
    const frame = decodeIco(bytes).sort((a,b) => b.width - a.width)[0]
    image = frame.type === 'png' ? sharp(frame.data, options) :
      sharp(frame.data, { raw: { width: frame.width, height: frame.height, channels: 4 } })
  } else {
    image = sharp(bytes, options)
    const { format } = await image.metadata()
    if (!['png', 'jpeg', 'webp'].includes(format) && (manual || !['svg','gif','avif'].includes(format)))
      throw new Error('不支持的图片格式')
  }
  const data = await image.rotate().resize(128, 128, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90 }).timeout({ seconds: 2 }).toBuffer()
  return 'data:image/webp;base64,' + data.toString('base64')
}

export async function uploadedLogo(value) {
  if (value === '') return ''
  if (typeof value === 'string' && value.length < 930000 &&
      /^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(value)) {
    const bytes = Buffer.from(value.split(',')[1], 'base64')
    if (bytes.length <= 680 * 1024) {
      try { return await thumbnail(bytes, true) } catch {}
    }
  }
  throw new Problem('请选择 680 KB 以内的有效 PNG、JPEG 或 WebP 图片')
}

export async function metadata(input, request = fetchPublic) {
  const url = address(String(input || '').trim())
  let page
  try {
    page = await request(url, 256 * 1024, 8000)
  } catch (e) {
    if (e instanceof Problem) throw e
    throw new Problem(e.code === 'PROBE_RESTRICTED' ? '域名未解析到公网地址' : '暂时无法访问该网站')
  }
  if (page.type && !/text\/html|application\/xhtml\+xml/i.test(page.type))
    throw new Problem('该链接没有返回网页')
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(page.type + ' ' + page.body.subarray(0, 2048).toString())?.[1]
  let html
  try { html = new TextDecoder(charset).decode(page.body) } catch { html = page.body.toString() }
  const { name, description, icons } = extract(html, page.url)
  let icon = ''
  const deadline = Date.now() + 5000
  for (const href of icons) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    try {
      const { body } = await request(href, 524289, Math.min(remaining, 2500))
      if (body.length > 524288) continue
      icon = await thumbnail(body)
      break
    } catch { /* Try the next candidate without losing text fields. */ }
  }
  return { name, description, icon }
}
