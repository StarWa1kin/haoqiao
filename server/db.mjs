import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import { seeds } from './seeds.mjs'

export const uid = () => randomUUID()
export const now = () => Date.now()
const scope = new AsyncLocalStorage()
const pgUrl = process.env.DATABASE_URL
let pool, sqlite, ready
let pending = Promise.resolve()
export const dataDir = process.env.DATA_DIR || '.local'
export async function init() {
  return (ready ||= initialize())
}
async function initialize() {
  if (pgUrl) {
    const { Pool } = (await import('pg')).default
    pool = new Pool({ connectionString: pgUrl })
    pool.on('error', (error) =>
      console.error('PostgreSQL 连接中断', error.code),
    )
  } else {
    mkdirSync(dataDir, { recursive: true })
    const { DatabaseSync } = await import('node:sqlite')
    sqlite = new DatabaseSync(path.resolve(dataDir, 'portal.sqlite'))
    sqlite.exec('PRAGMA busy_timeout=10000; PRAGMA journal_mode=WAL')
  }
  await tx(async () => {
    await sql(
      'CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind,id))',
    )
    await sql(
      'CREATE TABLE IF NOT EXISTS traffic (id TEXT PRIMARY KEY, ts BIGINT NOT NULL, kind TEXT NOT NULL, path TEXT NOT NULL, site TEXT NOT NULL, source TEXT NOT NULL, visitor TEXT NOT NULL, ipkey TEXT NOT NULL, ip TEXT NOT NULL, placement TEXT NOT NULL, creative TEXT NOT NULL)',
    )
    await sql('CREATE INDEX IF NOT EXISTS traffic_time ON traffic(kind,ts)')
    if (await get('config', 'platform')) return seedBanners()
    await put('config', 'platform', {
      theme: 'apple',
      retention: 30,
      interval: 15,
      failures: 2,
      categories: ['设计创意', '开发工具', '效率办公', '学习资源'],
    })
    await put('secret', 'analytics', { key: uid() + uid() })
    for (const site of seeds) {
      await put('site', site.id, site)
      await put('revision', uid(), {
        entity: 'site',
        target: site.id,
        seq: 1,
        ts: site.added,
        actor: '站序编辑部',
        fields: siteFields(site),
      })
    }
    await seedBanners()
  })
}

async function seedBanners() {
  if (await get('config', 'bannerSeed')) return
  const { categories } = await get('config', 'platform')
  const sites = await all('site')
  const presets = new Map([
    [
      '设计创意',
      [0, '设计灵感收藏夹', '探索设计师的灵感来源、创作工具与作品社区。'],
    ],
    [
      '开发工具',
      [1, '开发者的工具箱', '收集代码协作、项目部署和实用开发工具。'],
    ],
    ['效率办公', [2, '效率工作清单', '发现团队协作、项目管理和个人笔记工具。']],
  ])
  const active = categories.filter((c) =>
    sites.some((s) => s.visibility === 'published' && s.category === c),
  )
  for (const [rank, target] of active.slice(0, 3).entries()) {
    const [art, title, desc] = presets.get(target) || [
      rank,
      target,
      '浏览这个分类下已收录的公开站点。',
    ]
    const id = uid()
    const fields = {
      name: title,
      mode: 'template',
      label: '编辑精选',
      title,
      desc,
      button: '浏览专题',
      kind: 'category',
      target,
      blank: false,
      art,
      tone: art,
      image: '',
      mobile: '',
      overlay: true,
      start: 0,
      end: 0,
    }
    await put('banner', id, { id, rank, enabled: true, ...fields })
    await put('revision', uid(), {
      entity: 'banner',
      target: id,
      seq: 1,
      ts: now(),
      actor: '站序编辑部',
      fields,
    })
  }
  await put('config', 'bannerSeed', { done: true })
}
export function siteFields(s) {
  return {
    name: s.name,
    url: s.url,
    category: s.category,
    description: s.description,
    icon: s.iconSaved ? s.icon : '',
  }
}
export async function sql(query, params = []) {
  if (pool) {
    let n = 0
    const db = scope.getStore() || pool
    return (
      await db.query(
        query.replaceAll('?', () => '$' + ++n),
        params,
      )
    ).rows
  }
  // Queue non-transactional work behind any writer on this SQLite connection.
  if (!scope.getStore()) await pending
  const stmt = sqlite.prepare(query)
  return stmt.columns().length ? stmt.all(...params) : (stmt.run(...params), [])
}
export async function tx(fn) {
  if (scope.getStore()) return fn()
  if (pool) {
    const c = await pool.connect()
    try {
      await c.query('BEGIN')
      await c.query('SELECT pg_advisory_xact_lock(845217)')
      const r = await scope.run(c, fn)
      await c.query('COMMIT')
      return r
    } catch (e) {
      await c.query('ROLLBACK')
      throw e
    } finally {
      c.release()
    }
  }
  const run = pending.then(() =>
    scope.run(true, async () => {
      sqlite.exec('BEGIN IMMEDIATE')
      try {
        const result = await fn()
        sqlite.exec('COMMIT')
        return result
      } catch (e) {
        sqlite.exec('ROLLBACK')
        throw e
      }
    }),
  )
  pending = run.catch(() => {})
  return run
}
export async function get(kind, id) {
  const [row] = await sql('SELECT data FROM records WHERE kind=? AND id=?', [
    kind,
    id,
  ])
  return row ? JSON.parse(row.data) : null
}
export async function all(kind) {
  return (await sql('SELECT id,data FROM records WHERE kind=?', [kind])).map(
    (r) => ({ ...JSON.parse(r.data), id: r.id }),
  )
}
export async function put(kind, id, data) {
  await sql(
    'INSERT INTO records(kind,id,data) VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data',
    [kind, id, JSON.stringify(data)],
  )
}
export async function del(kind, id) {
  await sql('DELETE FROM records WHERE kind=? AND id=?', [kind, id])
}
