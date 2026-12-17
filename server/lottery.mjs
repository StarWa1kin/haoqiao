import { randomInt } from 'node:crypto'
import { get, put, uid, now } from './db.mjs'
import { Problem } from './net.mjs'

export async function lottery() {
  return { enabled: false, prizes: [], previewEnabled: true, ...await get('config', 'lottery') }
}

export async function saveLottery({ enabled, prizes, previewEnabled }) {
  const current = await lottery()
  if (previewEnabled === undefined) previewEnabled = current.previewEnabled
  if (typeof previewEnabled !== 'boolean') throw new Problem('动画预览开关值无效')
  if (typeof enabled !== 'boolean' || !Array.isArray(prizes) ||
      prizes.length > 30 || (enabled && !prizes.length))
    throw new Problem('开启盲盒需配置 1 至 30 项奖品')
  const names = new Set()
  let total = 0
  const rows = prizes.map(row => {
    const name = typeof row?.name === 'string' && row.name.trim()
    if (!name || name.length > 60 || names.has(name))
      throw new Problem('奖品名称须为 1 至 60 个字符且不能重复')
    names.add(name)
    const points = row.points
    if (!Number.isInteger(points) || points < 1 || (total += points) > 10000)
      throw new Problem('每项概率至少 0.01%，合计不能超过 100%')
    return { name, points }
  })
  // Changing the preview alone must not invalidate a draw already on screen.
  const unchanged = current.enabled === enabled && JSON.stringify(current.prizes) === JSON.stringify(rows)
  const version = unchanged && current.version ? current.version : uid()
  await put('config', 'lottery', { enabled, previewEnabled, prizes: rows, version })
}

// The caller holds the shared write transaction throughout the draw.
export async function draw(user, { id, version }) {
  const entry = typeof id === 'string' && await get('application', id)
  if (!entry || entry.submitter !== user.id || entry.visibility !== 'published')
    throw new Problem('没有可用的抽奖机会')
  if (entry.draw) throw new Problem('这次机会已使用，请刷新查看记录')
  const pool = await lottery()
  if (!pool.enabled || pool.version !== version)
    throw new Problem('奖池已更新，请刷新后重试')
  let roll = randomInt(10000)
  const prize = pool.prizes.find(item => (roll -= item.points) < 0)
  const result = { prize: prize?.name ?? null, time: now() }
  await put('application', id, { ...entry, draw: result })
  return result
}
