const localPart = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/i
const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function emailError(value) {
  const email = typeof value === 'string' ? value.trim() : ''
  const invalid = '请输入有效邮箱，例如 name@example.com'
  if (!email || email.length > 180) return invalid

  const [local, domain, extra] = email.split('@')
  if (!domain || extra !== undefined || local.length > 64 || !localPart.test(local))
    return invalid
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..'))
    return invalid

  const labels = domain.split('.')
  if (!labels.every(label => domainLabel.test(label))) return invalid
  if (labels.length < 2 || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1)))
    return invalid
  return ''
}
