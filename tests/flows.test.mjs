import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { listingDay, contributionLevel, listedSitesByUser } from '../shared/listing.mjs'

// DATABASE_URL in this test must point at a disposable database.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'siteindex-test-'))
const { noticeFeed } = await import('../server/notices.mjs')

test('notice window includes start and excludes end', () => {
  const rows = [{ id: 'a', enabled: true, start: 100, end: 200 }]
  assert.equal(noticeFeed(rows, 99).delay, 1)
  assert.equal(noticeFeed(rows, 99).notices.length, 0)
  assert.equal(noticeFeed(rows, 100).notices.length, 1)
  assert.equal(noticeFeed(rows, 199).delay, 1)
  assert.equal(noticeFeed(rows, 200).notices.length, 0)
})

test('contribution frames count distinct approved sites at inclusive thresholds', () => {
  const accepted = { site: 'site1', submitter: 'one', visibility: 'published' }
  const byUser = listedSitesByUser([
    accepted, { ...accepted, draw: {} }, { ...accepted, site: 'site2', visibility: 'pending' },
    { ...accepted, site: 'site3', visibility: 'rejected' }, { ...accepted, submitter: 'two' },
  ])
  assert.equal(byUser.get('one').size, 1)
  assert.equal(byUser.get('two').size, 1)
  assert.deepEqual([9,10,30,50,100,200,201].map(n => contributionLevel(n)), [0,1,2,3,4,5,5])
  assert.equal(contributionLevel(1, [1,2,3,4,5]), 1)
})

test('listing allowance resets at Beijing midnight', () => {
  const midnight = Date.parse('2026-12-18T00:00:00+08:00')
  assert.equal(listingDay(midnight - 1) + 1, listingDay(midnight))
  assert.equal(listingDay(midnight), listingDay(midnight + 86399999))
})

const { init, get, put, all, tx } = await import('../server/db.mjs')
const { userRecord } = await import('../server/auth.mjs')
const { handler } = await import('../server/api.mjs')
const { handler: operationsHandler } =
  await import('../operations/server/api.mjs')
const { workOne } = await import('../server/monitor.mjs')
test('directory, workspace, publishing, permissions and reporting', async (t) => {
  await init()
  async function listen(handle) {
    const server = createServer((req, res) =>
      handle(req, res, new URL(req.url, 'http://localhost')),
    )
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    t.after(() => new Promise((r) => server.close(r)))
    return 'http://127.0.0.1:' + server.address().port + '/api/'
  }
  const portal = await listen(handler)
  const operations = await listen(operationsHandler)
  const suffix = randomUUID(),
    password = randomUUID()
  function client(base = portal, session = { cookie: '' }) {
    return async (cmd, body, expect = 200) => {
      const response = await fetch(base + cmd, {
        method: body ? 'POST' : 'GET',
        headers: {
          cookie: session.cookie,
          'Content-Type': 'application/json',
          'X-Site-Index': '1',
        },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (response.headers.has('set-cookie'))
        session.cookie = response.headers.get('set-cookie').split(';')[0]
      const result = await response.json()
      if (Array.isArray(expect)) {
        assert.ok(expect.includes(response.status), cmd + ': ' + response.status)
        return response.status
      }
      assert.equal(
        response.status,
        expect,
        cmd + ': ' + JSON.stringify(result).slice(0, 180),
      )
      return result
    }
  }
  const a = client(),
    b = client(),
    operationsSession = { cookie: '' },
    root = client(operations, operationsSession),
    guest = client()
  await tx(() =>
    userRecord(
      'ops' + suffix + '@example.org',
      password,
      '测试管理员',
      'admin',
      true,
    ),
  )
  await root('login', { email: 'ops' + suffix + '@example.org', password })
  await t.test('manage, sanitize and schedule public notices', async () => {
    const now = Date.now()
    const draft = {
      title: '维护通知', enabled: true, start: now + 60000, end: now + 120000,
      body: '<p onclick="x"><b>维护</b><script>x</script><a href="javascript:x">时间</a><img src=x></p>',
    }
    const live = async () => (await guest('notices')).notices
    await client(operations)('admin/notice-save', draft, 401)
    await root('admin/notice-save', { ...draft, end: draft.start }, 400)
    await root('admin/notice-save', { ...draft, body: '<p><br></p>' }, 400)
    const { id } = await root('admin/notice-save', draft)
    assert.equal((await root('admin')).notices[0].id, id)
    assert.deepEqual(await live(), [])
    await root('admin/notice-save', { ...draft, id, start: now })
    assert.equal((await live())[0].body, '<p><b>维护</b>时间</p>')
    await root('admin/notice-toggle', { id, enabled: false })
    assert.deepEqual(await live(), [])
    await root('admin/notice-toggle', { id, enabled: true })
    assert.equal((await live())[0].id, id)
    await root('admin/notice-delete', { id })
    assert.deepEqual(await live(), [])
  })
  const ten = '一二三四五六七八九👩‍💻'
  const registration = {
    email: 'a' + suffix + '@example.org', name: '甲',
    password: 'Test1234', confirmPassword: 'Test1234',
  }
  await a('register', { ...registration, name: ten + '十' }, 400)
  await a('register', { ...registration, email: 'a..b@example.org' }, 400)
  await t.test('registration requires matching alphanumeric passwords of 8 to 200 characters', async () => {
    for (const invalid of ['Test123', 'Test123!', 'Test 123', 'Test_123', 'a'.repeat(201)]) {
      await a('register', { ...registration, password: invalid, confirmPassword: invalid }, 400)
    }
    await a('register', { ...registration, confirmPassword: undefined }, 400)
    await a('register', { ...registration, confirmPassword: 'test1234' }, 400)
  })
  const alice = await a('register', registration)
  await b('register', {
    ...registration,
    email: 'b' + suffix + '@example.org',
    name: '乙',
  })
  await t.test('suggestions require login and are only listed for administrators', async () => {
    const content = '希望增加快捷搜索'
    await guest('suggestion', { content }, 401)
    await a('suggestion', { content: '   ' }, 400)
    await a('suggestion', { content: '长'.repeat(1001) }, 400)
    const { id } = await a('suggestion', { content: ' ' + content + ' ', submitter: 'fake' })
    await a('suggestions', undefined, 404)
    await client(operations)('suggestions', undefined, 401)
    const row = (await root('suggestions')).find(s => s.id === id)
    assert.equal(row.content, content)
    assert.equal(row.submitter, alice.id)
    assert.equal(row.email, alice.email)
    assert.equal(row.name, '甲')
    assert.ok(row.added > 0)
    assert.ok(!JSON.stringify(await b('state')).includes(content))
  })
  await t.test('nickname changes are limited to the current user and ten characters', async () => {
    await guest('nickname', { name: '甲' }, 401)
    await a('nickname', { name: ' ' + ten + ' ', role: 'admin', id: (await b('state')).user.id })
    for (const name of ['  ', ten + '十', 123]) await a('nickname', { name }, 400)
    const { user } = await a('state')
    assert.equal(user.name, ten)
    assert.equal(user.role, 'user')
    assert.equal((await b('state')).user.name, '乙')
  })
  await t.test('daily site ratings and adjustable thresholds', async () => {
    const [first, second] = (await guest('state')).sites
    const site = first.id
    const read = async client => (await client('state')).sites.find(s => s.id === site).rating
    assert.equal(first.rating.level, 'NPC')
    await guest('rate', { site, choice: 'hype' }, 401)
    await a('rate', { site, choice: 'invalid' }, 400)
    await root('admin/settings', { flopThreshold: 0 }, 400)
    await root('admin/settings', { hypeThreshold: '1', flopThreshold: 1 })
    const results = await Promise.all([1, 2].map(() =>
      a('rate', { site, choice: 'hype' }, [200, 400])))
    assert.deepEqual(results.sort(), [200, 400])
    await a('rate', { site, choice: 'flop' }, 400)
    await a('rate', { site: second.id, choice: 'flop' })
    assert.deepEqual(await read(a), { level: '夯爆了', hype: 1, flop: 0, choice: 'hype' })
    assert.deepEqual(await read(guest), { level: '夯爆了', hype: 1, flop: 0 })
    await b('rate', { site, choice: 'flop' })
    await guest('rate', { site, choice: 'flop' }, 401)
    assert.deepEqual(await read(guest), { level: 'NPC', hype: 1, flop: 1 })
    assert.equal((await read(a)).level, 'NPC')
    await tx(() => put('vote:' + alice.id, site, { day: listingDay(Date.now()) - 1, choice: 'hype' }))
    await a('rate', { site, choice: 'flop' })
    assert.equal((await read(a)).level, '拉完了')
    await root('admin/settings', { hypeThreshold: 10, flopThreshold: 10 })
    assert.equal((await read(a)).level, 'NPC')
  })
  let id
  await t.test(
    'banner scheduling, ordering, tracking, revision and removal',
    async () => {
      const originals = (await root('admin')).banners
      assert.equal(originals.length, 3)
      const draft = {
        ...originals[0],
        id: undefined,
        name: 'test banner',
        kind: 'url',
        target: 'https://example.org/',
        start: Date.now() + 60000,
      }
      const live = async () => (await guest('banners')).banners
      const { bannerVersion } = await guest('state')
      assert.equal(
        (await guest('banners?version=' + bannerVersion)).banners,
        undefined,
      )
      await client(operations)('admin/banner-save', draft, 401)
      await root(
        'admin/banner-save',
        { ...draft, target: 'javascript:alert(1)' },
        400,
      )
      await root('admin/banner-save', { ...draft, end: 1 }, 400)
      await root(
        'admin/banner-save',
        { ...draft, mode: 'image', image: 'data:image/svg+xml;base64,YQ==' },
        400,
      )
      const { id } = await root('admin/banner-save', draft)
      assert.equal((await live()).length, 3)
      const active = { ...draft, id, start: 0, title: '第二版' }
      await root('admin/banner-save', active)
      const ids = [id, ...originals.map((b) => b.id)]
      await root('admin/banner-order', { ids: [id, id] }, 400)
      await root('admin/banner-order', { ids })
      assert.deepEqual(
        (await live()).map((b) => b.id),
        ids,
      )
      assert.equal((await live())[0].name, undefined)
      const event = {
        event: randomUUID(),
        kind: 'impression',
        visitor: randomUUID(),
        path: '/',
        placement: 'banner',
        creative: id,
      }
      await guest('track', event)
      await guest('track', event)
      await guest('track', { ...event, kind: 'click', event: randomUUID() })
      await root('admin/banner-toggle', { id, enabled: false })
      await guest('track', { ...event, event: randomUUID() })
      const report = await root('report?creative=' + id)
      assert.equal(+report.bannerStats[0].impressions, 1)
      assert.equal(+report.bannerStats[0].clicks, 1)
      assert.equal(report.adStats.length, 0)
      const revisions = await root('revisions?entity=banner&id=' + id)
      await root('admin/restore', {
        entity: 'banner',
        id,
        revision: revisions.at(-1).id,
      })
      const restored = (await root('admin')).banners[0]
      assert.equal(restored.start, draft.start)
      assert.equal(restored.enabled, false)
      await root('admin/banner-delete', { id })
      assert.equal((await root('admin')).banners.length, 3)
    },
  )
  await t.test('batch site changes validate the entire selection', async () => {
    const { sites, config } = await root('admin')
    const published = sites.filter(s => s.visibility === 'published')
    const original = published[0].category
    const ids = published.filter(s => s.category === original).slice(0, 2).map(s => s.id)
    assert.equal(ids.length, 2)
    const batch = (change, status = 200) => root('admin/site-batch', { ids, ...change }, status)
    const check = async (key, expected) => {
      for (const id of ids) assert.equal((await get('site', id))[key], expected)
    }
    const category = config.categories.find(name => name !== original)
    await batch({ category: '不存在的分类' }, 400)
    await batch({ category, ids: [...ids, 'missing'] }, 400)
    await batch({ category, visibility: 'offline' }, 400)
    await check('category', original)
    await batch({ category })
    await check('category', category)
    await batch({ category: original })
    await batch({ visibility: 'offline' })
    await check('visibility', 'offline')
    await batch({ visibility: 'published', ids: [...ids, published.find(s => !ids.includes(s.id)).id] }, 400)
    await check('visibility', 'offline')
    await batch({ visibility: 'published' })
    await check('visibility', 'published')
  })
  await t.test(
    'category ordering, rename and deletion propagate to the portal',
    async () => {
      const original = (await root('admin')).config.categories
      const save = (expected, categories, rename, status = 200) =>
        root('admin/categories', { expected, categories, rename }, status)
      const added = ['新分类', ...original]
      await save(original, added)
      await save(original, added, undefined, 409)
      await save(added, [...added, ' 新分类 '], undefined, 400)
      await save(added, [...added, '全部'], undefined, 400)
      const renamed = added.map((n) => (n === '设计创意' ? '视觉设计' : n))
      await save(added, renamed, '设计创意')
      const state = await guest('state')
      assert.deepEqual(state.config.categories, renamed)
      assert.ok(state.banners.some((b) => b.target === '视觉设计'))
      assert.equal(
        state.sites.find((s) => s.id === 'figma').category,
        '视觉设计',
      )
      await save(
        renamed,
        renamed.filter((n) => n !== '视觉设计'),
        undefined,
        400,
      )
      await save(renamed, added, '视觉设计')
      await save(added, original)
      assert.deepEqual((await guest('state')).config.categories, original)
    },
  )
  await t.test(
    'follows remain private, keep grouping on undo and persist display mode',
    async () => {
      await a('follow', { site: 'figma' })
      await b('follow', { site: 'figma' })
      await a('group', { name: '灵感' })
      await a('follow-edit', {
        site: 'figma',
        note: '设计资料',
        group: '灵感',
        pinned: true,
      })
      await a('unfollow', { site: 'figma' })
      assert.equal((await b('state')).follows[0].note, '')
      await a('follow', { site: 'figma' })
      assert.equal((await a('state')).follows[0].group, '灵感')
      await a('theme', { theme: 'cyber' }, 404)
      await a('mode', { mode: 'winter' }, 400)
      await a('mode', { mode: 'dark' })
      assert.equal((await a('state')).user.mode, 'dark')
    },
  )
  await t.test(
    'management endpoints and sessions belong to the operations app',
    async () => {
      await client(operations)('login', { email: alice.email, password: registration.password }, 403)
      await client(operations)('admin', undefined, 401)
      const portalSession = { cookie: '' }
      const portalAdmin = client(portal, portalSession)
      await portalAdmin('login', {
        email: 'ops' + suffix + '@example.org',
        password,
      })
      await portalAdmin('admin', undefined, 404)
      await portalAdmin('report', undefined, 404)
      await portalAdmin('admin/settings', { site: 'figma' }, 404)
      await client(operations, portalSession)('admin', undefined, 401)
      await client(operations, {
        cookie: portalSession.cookie.replace(
          'sx_session=',
          'sx_operations_session=',
        ),
      })('admin', undefined, 401)
      assert.equal(
        (await client(portal, operationsSession)('state')).user,
        null,
      )
    },
  )
  await t.test(
    'only operations can turn a listing application into a site',
    async () => {
      const fields = {
        url: 'https://' + suffix + '.example.org/docs',
        name: '样本站点',
        description: '测试记录',
        category: '设计创意',
      }
      await guest('submit', fields, 401)
      await a('inspect', fields, 404)
      await a('admin/site-create', fields, 404)
      await a('submit', { ...fields, category: '不存在' }, 400)
      const first = await a('submit', fields)
      await b('submit', { ...fields, url: fields.url + '/other' }, 400)
      assert.equal((await b('state')).applications.length, 0)
      assert.equal((await a('state')).applications[0].visibility, 'pending')
      assert.ok(
        !(await root('admin')).sites.some((s) => s.url.includes(suffix)),
      )
      await root('admin/application-review', {
        id: first.id,
        visibility: 'rejected',
      })
      assert.equal((await a('state')).applications[0].visibility, 'rejected')
      const request = await a('submit', fields)
      assert.deepEqual((await guest('contributions')).rows, [])
      const review = { id: request.id, visibility: 'published' }
      await a('admin/application-review', review, 404)
      id = (await root('admin/application-review', review)).id
      await root('admin/application-review', review, 400)
      const board = await guest('contributions')
      assert.equal(board.mine, null)
      assert.deepEqual(board.rows, [{ name: (await a('state')).user.name, count: 1, rank: 1, self: false, level: 0 }])
      assert.deepEqual((await a('contributions')).mine, { rank: 1, count: 1 })
      assert.equal(board.levels[0], 10)
      for (const contributionLevels of [[1], [1,1,3,4,5], [0,2,3,4,5], [1.5,2,3,4,5]]) {
        await root('admin/settings', { contributionLevels }, 400)
      }
      const levels = [1,2,3,4,5]
      await root('admin/settings', { contributionLevels: levels })
      assert.deepEqual((await a('state')).config.contributionLevels, levels)
      assert.deepEqual((await guest('contributions')).levels, levels)
      const account = (await a('state')).user
      const setLevel = (level, status = 200) => root('admin/user-level', { id: account.id, level }, status)
      await client(operations)('admin/user-level', { id: account.id, level: 5 }, 401)
      for (const invalid of [-1, 6, 2.5, '2', false, undefined]) await setLevel(invalid, 400)
      for (const level of [5, 0, null]) {
        await setLevel(level)
        const publicBoard = await guest('contributions')
        assert.deepEqual(publicBoard.rows[0], { ...board.rows[0], level: level ?? 1 })
        assert.equal((await a('state')).user.contributionLevelOverride, level)
        assert.equal((await a('contributions')).myOverride, level)
        assert.equal((await root('admin')).users.find(u => u.id === account.id).contributionLevelOverride, level)
      }
      await root('admin/settings', { contributionLevels: board.levels })
      await a('draw', { id: request.id }, 400)
      const pool = { enabled: true, prizes: [{ name: '测试奖品', points: 10000 }] }
      await a('admin/lottery', pool, 404)
      await root('admin/lottery', { ...pool, prizes: [...pool.prizes, { name: '超额', points: 1 }] }, 400)
      await root('admin/lottery', pool)
      const ticket = { id: request.id, version: (await a('state')).lottery.version }
      assert.equal((await guest('state')).lottery.previewEnabled, true)
      await root('admin/lottery', { ...pool, previewEnabled: 'false' }, 400)
      await root('admin/lottery', { ...pool, previewEnabled: false })
      assert.equal((await guest('state')).lottery.previewEnabled, false)
      assert.equal((await root('admin')).lottery.previewEnabled, false)
      await guest('draw', ticket, 401)
      await b('draw', ticket, 400)
      await a('draw', { ...ticket, id: first.id }, 400)
      await a('draw', { ...ticket, version: 'old' }, 400)
      const statuses = await Promise.all([1, 2].map(() => a('draw', ticket, [200, 400])))
      assert.deepEqual(statuses.sort(), [200, 400])
      await root('admin/lottery', { enabled: false, prizes: [], previewEnabled: true })
      assert.equal((await guest('state')).lottery.previewEnabled, true)
      assert.equal((await a('state')).applications.find(x => x.id === request.id).draw.prize, '测试奖品')
      await a('submit', fields, 400)
      assert.equal((await guest('site?id=' + id)).site.link, fields.url)
      await a('follow', { site: id })
      await root('admin/site-edit', {
        id,
        name: '修订后的名称',
        url: 'https://' + suffix + '.example.org',
        category: '开发工具',
        description: '修改',
      })
      const rev = await root('revisions?entity=site&id=' + id)
      await root('admin/restore', {
        entity: 'site',
        id,
        revision: rev.at(-1).id,
      })
      assert.equal((await guest('site?id=' + id)).site.name, '样本站点')
    },
  )
  await t.test('daily listing limit counts successful applications per account across reviews', async () => {
    const fields = {
      url: 'https://quota-' + suffix + '.example.org',
      name: '限额测试', description: '测试记录', category: '设计创意',
    }
    const original = (await root('admin')).config.dailyListingLimit
    assert.equal(original, 3)
    for (const dailyListingLimit of [-1, 1.5, 1001, null, true, ''])
      await root('admin/settings', { dailyListingLimit }, 400)
    await root('admin/settings', { dailyListingLimit: '2' })
    assert.equal((await a('state')).config.dailyListingLimit, 2)
    await a('submit', fields, 429)
    await root('admin/settings', { dailyListingLimit: 1 })
    await b('submit', { ...fields, name: '' }, 400)
    const request = await b('submit', fields)
    await b('submit', { ...fields, url: fields.url.replace('quota-', 'other-') }, 429)
    const record = await get('application', request.id)
    await put('application', request.id, { ...record, added: record.added - 86400000 })
    const statuses = await Promise.all(['one-', 'two-'].map((prefix) =>
      b('submit', { ...fields, url: fields.url.replace('quota-', prefix) }, [200, 429]),
    ))
    assert.deepEqual(statuses.sort(), [200, 429])
    await root('admin/settings', { dailyListingLimit: 0 })
    await guest('submit', fields, 401)
    assert.match((await b('submit', fields, 429)).error, /暂停/)
    await root('admin/settings', { dailyListingLimit: original })
  })
  await t.test('publish site branding and restore the default icon', async () => {
    const original = (await root('admin')).config
    assert.equal(original.siteName, '好巧')
    assert.equal(original.siteEnglishName, 'NICE 2 MEET U')
    assert.equal(original.siteDomain, 'nice2meetu.cc')
    assert.equal(original.siteSlogan, '好巧，正是你要找的网站。')
    assert.equal(original.siteTitle, '好巧 - 发现值得收藏的实用网站')
    assert.equal(original.siteLogo, '')
    const siteLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKXkAAAAASUVORK5CYII='
    const fields = {
      siteEnglishName: 'Toolbox',
      siteDomain: 'tools.example.com',
      siteSlogan: '收藏好工具',
      siteTitle: '工具集 - 首页',
    }
    const result = await root('admin/settings', { ...fields, siteName: '  工具集  ', siteLogo, siteDomain: ' Tools.Example.COM ' })
    assert.deepEqual(result.brand, { ...fields, siteName: '工具集', siteLogo })
    assert.deepEqual(await guest('appearance'), { ...result.brand, theme: original.theme })
    for (const siteDomain of ['https://a.cc', 'a.cc/path', 'x..cc', '-a.cc', 'a@b.cc', '127.0.0.1'])
      await root('admin/settings', { siteDomain }, 400)
    for (const key of Object.keys(fields))
      await root('admin/settings', { [key]: '  ' }, 400)
    await root('admin/settings', { theme: original.theme })
    for (const siteName of ['  ', 'a'.repeat(25), null])
      await root('admin/settings', { siteName }, 400)
    for (const siteLogo of ['data:image/svg+xml;base64,YQ==', 'data:image/png;base64,YQ==', 'data:image/png;base64,' + 'A'.repeat(930000)])
      await root('admin/settings', { siteLogo }, 400)
    const published = (await guest('state')).config
    assert.equal(published.siteName, '工具集')
    assert.equal(published.siteLogo, siteLogo)
    const saved = (await root('admin')).config
    for (const [key, value] of Object.entries(fields)) {
      assert.equal(published[key], value)
      assert.equal(saved[key], value)
    }
    await root('admin/settings', { siteLogo: '' })
    assert.equal((await guest('state')).config.siteLogo, '')
    assert.equal((await root('admin')).config.siteName, '工具集')
    await root('admin/settings', {
      siteName: original.siteName,
      ...Object.fromEntries(Object.keys(fields).map((key) => [key, original[key]])),
    })
  })
  await t.test('publish and clear webmaster contact details', async () => {
    const settings = (await root('admin')).config
    const contact = {
      webmasterEmail: 'admin@example.com',
      webmasterWechat: 'demo_123',
      webmasterWechatQr: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKXkAAAAASUVORK5CYII=',
    }
    await put('config', 'platform', { ...settings, webmasterContact: 'legacy' })
    await root('admin/settings', contact)
    await root('admin/settings', { theme: 'winter' })
    await root('admin/settings', { interval: 21, failures: 4 })
    await root('admin/settings', { retention: 60 })
    const saved = (await root('admin')).config
    assert.equal(saved.theme, 'winter')
    assert.equal(saved.interval, 21)
    assert.equal(saved.failures, 4)
    assert.equal(saved.retention, 60)
    assert.deepEqual(saved.categories, settings.categories)
    assert.equal((await root('admin')).config.webmasterEmail, contact.webmasterEmail)
    const published = (await guest('state')).config
    assert.equal(published.webmasterContact, undefined)
    assert.equal(published.webmasterWechat, contact.webmasterWechat)
    assert.equal(published.webmasterWechatQr, contact.webmasterWechatQr)
    assert.deepEqual(await guest('contact'), contact)
    await root('admin/settings', { ...settings, webmasterEmail: 'invalid' }, 400)
    await root('admin/settings', { webmasterWechat: 'a\nb' }, 400)
    for (const webmasterWechatQr of ['data:image/svg+xml;base64,YQ==', 'data:image/png;base64,YQ==', 'data:image/png;base64,' + 'A'.repeat(930000)])
      await root('admin/settings', { webmasterWechatQr }, 400)
    assert.equal((await guest('state')).config.webmasterEmail, contact.webmasterEmail)
    await root('admin/settings', { webmasterWechatQr: '' })
    const withoutQr = (await guest('state')).config
    assert.equal(withoutQr.webmasterWechatQr, '')
    assert.equal(withoutQr.webmasterWechat, contact.webmasterWechat)
    await root('admin/settings', { webmasterEmail: '', webmasterWechat: '', webmasterWechatQr: contact.webmasterWechatQr })
    const qrOnly = (await guest('state')).config
    assert.equal(qrOnly.webmasterWechatQr, contact.webmasterWechatQr)
    assert.equal(qrOnly.webmasterWechat, '')
    assert.deepEqual(await guest('contact'), { ...contact, webmasterEmail: '', webmasterWechat: '' })
    await root('admin/settings', { webmasterWechatQr: '' })
    assert.equal((await root('admin')).config.retention, 60)
    assert.equal((await guest('state')).config.webmasterEmail, '')
    assert.equal((await guest('state')).config.webmasterWechatQr, '')
    assert.deepEqual(await guest('contact'), { webmasterEmail: '', webmasterWechat: '', webmasterWechatQr: '' })
    await put('config', 'platform', settings)
  })
  await t.test(
    'manual checks preserve failure, recovery and coalesce submissions',
    async () => {
      const settings = (await root('admin')).config
      await root('admin/settings', { ...settings, failures: 1, theme: 'cyber' })
      assert.equal((await guest('state')).config.theme, 'cyber')
      await root('admin/settings', { ...settings, failures: 1, theme: 'winter' })
      assert.equal((await guest('state')).config.theme, 'winter')
      await root('admin/settings', { ...settings, failures: 1, theme: 'christmas' })
      assert.equal((await a('state')).config.theme, 'christmas')
      assert.equal((await a('state')).user.mode, 'dark')
      for (const [key, value, label] of [
        ['theme', 'dark', '平台主题'],
        ['interval', 1441, '巡检间隔'],
        ['failures', 0, '连续失败告警阈值'],
        ['retention', 1.5, '保留天数'],
      ]) {
        const result = await root('admin/settings', { ...settings, [key]: value }, 400)
        assert.ok(result.error.includes(label), result.error)
      }
      assert.equal((await guest('state')).config.theme, 'christmas')
      await a('check', { site: id })
      await root('admin/check', { site: id })
      const result = (ok) => ({
        ok,
        code: ok ? 200 : 502,
        reason: ok ? '' : 'HTTP 502',
        ms: 100,
        cert: '',
      })
      await workOne(async () => result(false))
      assert.equal((await a('site?id=' + id)).site.status, 'error')
      await a('check', { site: id })
      await workOne(async () => result(true))
      const d = await a('site?id=' + id)
      assert.equal(d.site.status, 'healthy')
      assert.equal(d.checks.length, 2)
      assert.equal(d.timeline.length, 2)
    },
  )
  await t.test('operations can add a site directly', async () => {
    const fields = {
      name: '后台添加',
      url: suffix + '.example.com',
      category: '设计创意',
    }
    const created = await root('admin/site-create', fields)
    assert.equal(
      (await guest('site?id=' + created.id)).site.visibility,
      'published',
    )
    await root('admin/site-create', fields, 400)
    const second = await root('admin/site-create', { ...fields, url: 'second-' + fields.url })
    const ids = [created.id, second.id]
    await a('follow', { site: created.id })
    await root('admin/site-delete', { ids: [...ids, 'missing'] }, 400)
    assert.ok(await get('site', created.id))
    await root('admin/site-delete', { ids })
    assert.ok(!(await root('admin')).sites.some(s => ids.includes(s.id)))
    assert.ok(!(await a('state')).follows.some(f => ids.includes(f.site)))
    await guest('site?id=' + created.id, undefined, 404)
  })
  await t.test('version chronology and owner-only notes', async () => {
    await b('release', { site: id, type: 'release' }, 403)
    await a('claim', { site: id })
    const key = alice.id + '~' + id
    await tx(async () =>
      put('owner', key, { ...(await get('owner', key)), verified: true }),
    )
    const first = Date.now() - 30000
    for (const [i, version, type] of [
      [0, 'v1.0', 'release'],
      [1, 'v1.1', 'release'],
      [2, 'v1.0', 'rollback'],
      [-1, 'v0.9', 'release'],
    ]) {
      await a('release', {
        site: id,
        type,
        version,
        ts: first + i * 2000,
        note: '仅站长可见',
      })
    }
    assert.equal((await a('site?id=' + id)).currentVersion, 'v1.0')
    assert.ok(!(await guest('site?id=' + id)).timeline.some((v) => v.note))
  })
  await t.test(
    'PV deduplication, IP scope and creative reporting',
    async () => {
      const visitor = randomUUID()
      const pv = {
        kind: 'pv',
        visitor,
        event: randomUUID(),
        path: '/',
        source: 'https://testing.example/',
        site: '',
      }
      await guest('track', pv)
      await guest('track', pv)
      await guest('track', {
        ...pv,
        path: '/sites/' + id,
        site: id,
        event: randomUUID(),
      })
      const report = await root('report?source=testing.example')
      assert.deepEqual(Object.values(report.summary).map(Number), [2, 1, 1])
      assert.equal(report.rows.length, 2)
      const sites = (await guest('state')).sites
      assert.equal(sites.find((s) => s.id === id).visits, 1)
      assert.equal(sites.find((s) => s.id === 'figma').visits, 0)
      const managed = (await root('admin')).sites
      assert.equal(managed.find(s => s.id === id).visits, 1)
      assert.equal(managed.find(s => s.id === 'figma').visits, 0)
      assert.ok(report.rows[0].ip)
      const img =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKXkAAAAASUVORK5CYII='
      const ad = {
        name: '赞助',
        image: img,
        link: 'https://example.org/a',
        placement: 'home',
        start: Date.now() - 1000,
        end: Date.now() + 86400000,
      }
      assert.equal((await guest('state')).config.adSeconds, 5)
      for (const seconds of [0, 1.5, 301, '3'])
        await root('admin/ad-interval', { seconds }, 400)
      await root('admin/ad-interval', { seconds: 3 })
      assert.equal((await root('admin')).config.adSeconds, 3)
      assert.equal((await guest('state')).config.adSeconds, 3)
      await root('admin/ad-save', ad)
      const [saved] = (await root('admin')).ads
      await root('admin/ad-toggle', { id: saved.id, enabled: true })
      const live = (await guest('state')).ads[0]
      const impression = {
        ...pv,
        kind: 'impression',
        creative: live.creative,
        event: pv.event + ':home:' + live.creative,
      }
      await guest('track', impression)
      await guest('track', impression)
      await guest('track', {
        ...impression,
        kind: 'click',
        event: randomUUID(),
      })
      const stat = (
        await root('report?creative=' + encodeURIComponent(live.creative))
      ).adStats[0]
      assert.equal(Number(stat.clicks), 1)
      assert.equal(Number(stat.impressions), 1)
      await root('admin/ad-save', {
        ...ad,
        id: saved.id,
        link: 'https://example.org/b',
      })
      await root('admin/ad-toggle', { id: saved.id, enabled: false })
      const revisions = await root('revisions?entity=ad&id=' + saved.id)
      await root('admin/restore', {
        entity: 'ad',
        id: saved.id,
        revision: revisions.at(-1).id,
      })
      const restored = (await root('admin')).ads[0]
      assert.equal(restored.link, ad.link)
      assert.equal(restored.enabled, false)
      assert.equal((await guest('state')).ads.length, 0)
      for (const placement of ['home', 'detail']) {
        for (const name of ['A', 'B']) {
          await root('admin/ad-save', { ...ad, placement, name, description: '简介' + name })
          const row = (await root('admin')).ads.find(a => a.placement === placement && a.name === name)
          await root('admin/ad-toggle', { id: row.id, enabled: true })
        }
        const [first, second] = (await root('admin')).ads.filter(a => a.placement === placement && a.enabled)
        const move = { placement, id: second.id, step: -1, neighbor: first.id }
        await root('admin/ad-order', { ...move, neighbor: saved.id }, 400)
        await root('admin/ad-order', move)
        await root('admin/ad-save', { ...ad, placement, id: first.id })
        const current = (await guest('state')).ads.filter(a => a.placement === placement)
        assert.equal(current[0].description, '简介' + second.name)
        assert.deepEqual(current.map(a => a.id), [second.id, first.id])
        if (placement === 'detail') {
          await guest('track', { ...impression, event: randomUUID(), creative: current[0].creative })
          const result = await root('report?creative=' + encodeURIComponent(current[0].creative))
          assert.equal(Number(result.adStats[0].impressions), 1)
          await root('admin/ad-toggle', { id: second.id, enabled: false })
          assert.equal((await guest('state')).ads.at(-1).id, first.id)
        }
      }
      await root('admin/review', { id, visibility: 'offline' })
      await guest('site?id=' + id, undefined, 404)
    },
  )
})
