import { parseFragment } from 'parse5'
import { fail } from './http.mjs'

const formatting = new Set(['p', 'div', 'b', 'strong', 'i', 'em', 'u', 's', 'h3', 'ul', 'ol', 'li', 'blockquote'])
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function cleanBody(html) {
  if (typeof html !== 'string' || html.length > 50000) fail('公告正文过长或格式错误')
  let hasText = false
  function render(node, depth) {
    if (depth > 60) fail('正文格式过于复杂，请简化后重试')
    if (node.nodeName === '#text') {
      if (node.value.trim()) hasText = true
      return escape(node.value)
    }
    const tag = node.tagName
    if (['script', 'style', 'iframe', 'svg', 'math', 'template'].includes(tag)) return ''
    if (tag === 'br') return '<br>'
    const content = (node.childNodes || []).map(child => render(child, depth + 1)).join('')
    if (tag === 'a') {
      const href = node.attrs.find(attr => attr.name === 'href')?.value
      if (href && /^https?:\/\//i.test(href) && URL.canParse(href))
        return `<a href="${escape(new URL(href).href)}">${content}</a>`
    }
    return formatting.has(tag) ? `<${tag}>${content}</${tag}>` : content
  }
  const body = render(parseFragment(html), 0)
  if (!hasText) fail('请输入公告正文')
  if (body.length > 50000) fail('公告正文过长')
  return body
}

export function noticeFields({ title, body, start, end, enabled }) {
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 100)
    fail('公告标题需为 1 至 100 个字符')
  if (![start, end].every(t => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000) || end <= start)
    fail('请填写有效时间，结束时间须晚于开始时间')
  return { title: title.trim(), body: cleanBody(body), start, end, enabled: enabled === true }
}

export function noticeFeed(rows, now = Date.now()) {
  let next = now + 30000
  const notices = []
  for (const { id, title, body, start, end, enabled } of rows) {
    if (!enabled || end <= now) continue
    next = Math.min(next, start > now ? start : end)
    if (start <= now) notices.push({ id, title, body, start, end })
  }
  return { notices: notices.sort((a, b) => b.start - a.start), now, delay: next - now }
}
