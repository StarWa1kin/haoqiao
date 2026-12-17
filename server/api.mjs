import { resolveTxt } from 'node:dns/promises'
import { randomBytes } from 'node:crypto'
import { branding } from '../shared/branding.mjs'
import { registrationPasswordError } from '../shared/password.mjs'
import { defaultDailyListingLimit, listingDay } from '../shared/listing.mjs'
import { get, put, tx, all, now, uid } from './db.mjs'
import { address, Problem } from './net.mjs'
import { authenticate, login, logout, need, publicUser, userRecord, validatedNickname } from './auth.mjs'
import {
  state, bannerFeed, publicContact, contributions,
  siteDetail,
  ownership,
  short,
  pair,
  visible,
} from './data.mjs'
import { record, remote } from './analytics.mjs'
import { queue } from './monitor.mjs'
import { noticeFeed } from './notices.mjs'
import { draw } from './lottery.mjs'
import { apiHandler, fail, throttle } from './http.mjs'

export const handler = apiHandler(async (cmd, params, user, req, res, body) => {
  if (req.method === 'GET') {
    if (cmd === 'state') return state(user)
    if (cmd === 'contributions') return contributions(user)
    if (cmd === 'notices') return noticeFeed(await all('notice'))
    if (cmd === 'appearance') {
      const config = await get('config', 'platform')
      return { theme: config.theme, ...branding(config) }
    }
    if (cmd === 'contact') return publicContact(await get('config', 'platform'))
    if (cmd === 'banners') return bannerFeed(await all('banner'), await all('site'), params.get('version'))
    if (cmd === 'site') return siteDetail(user, params.get('id'))
    throw new Problem('接口不存在', 404)
  }
  if (cmd === 'track') {
    throttle('track' + remote(req), 900, 60000)
    return record(req, body)
  }
  if (cmd === 'verify-owner') return verifyOwner(user, body)
  if (['register', 'login'].includes(cmd))
    throttle('auth' + remote(req), 24, 600000)
  return tx(() => mutate(cmd, body, user, req, res))
})

async function verifyOwner(u, b) {
  need(u)
  throttle('dns' + u.id, 12, 60000)
  const key = pair(u.id, b.site),
    claim = await get('owner', key),
    s = await get('site', b.site)
  if (!s || !claim) fail('请先获取验证记录')
  let values = []
  try {
    values = await resolveTxt('_siteindex.' + new URL(s.url).hostname)
  } catch {}
  if (!values.some((r) => r.join('') === claim.token))
    fail('尚未找到匹配的 TXT 记录，请稍后重试')
  await tx(async () => {
    const latest = await get('owner', key)
    if (latest?.token !== claim.token) fail()
    await put('owner', key, { ...claim, verified: true })
  })
}

async function mutate(cmd, b, u, req, res) {
  if (cmd === 'register') {
    const error = registrationPasswordError(b.password, b.confirmPassword)
    if (error) fail(error)
    const user = await userRecord(b.email, b.password, b.name)
    await login(user, req, res)
    return publicUser(user)
  }
  if (cmd === 'login') {
    const user = await authenticate(b, req)
    await login(user, req, res)
    return publicUser(user)
  }
  need(u)
  if (cmd === 'suggestion') {
    const content = typeof b?.content === 'string' ? b.content.trim() : ''
    if (!content || content.length > 1000) fail('请输入 1 至 1000 字的建议')
    throttle('suggestion:' + u.id, 5, 60000)
    const id = uid()
    await put('suggestion', id, { id, content, submitter: u.id, added: now() })
    return { id }
  }
  if (cmd === 'nickname') {
    const user = need(await get('user', u.id))
    await put('user', u.id, { ...user, name: validatedNickname(b.name) })
    return
  }
  if (cmd === 'draw') return draw(u, b)
  if (cmd === 'rate') {
    const { site, choice } = b
    if (typeof site !== 'string' || !['hype', 'flop'].includes(choice)) fail()
    if ((await get('site', site))?.visibility !== 'published') fail('仅可锐评已上架站点')
    const kind = 'vote:' + u.id
    const day = listingDay(now())
    if ((await get(kind, site))?.day === day) fail('今天已锐评过该站点，明天再来吧')
    const totals = await get('rating', site) ?? { hype: 0, flop: 0 }
    totals[choice]++
    await put(kind, site, { day, choice })
    await put('rating', site, totals)
    return
  }
  if (cmd === 'logout') return logout(req, res)
  if (cmd === 'mode') {
    if (!['light', 'dark'].includes(b.mode)) fail()
    await put('user', u.id, { ...u, mode: b.mode })
    return
  }
  if (cmd === 'group') {
    const names = (await get('groups', u.id))?.names || [],
      name = short(b.name, 35)
    if (!name || names.includes(name) || names.length >= 60)
      fail('请使用新的分组名称，最多 60 个分组')
    await put('groups', u.id, { names: [...names, name] })
    return
  }
  if (cmd === 'submit') {
    throttle('submit' + u.id, 20, 60000)
    const url = address(short(b.url, 2048))
    const origin = address(url, true)
    const name = short(b.name, 80)
    const description = short(b.description, 350)
    if (!name || !description) fail('请填写站点名称和简介')
    const { categories, dailyListingLimit = defaultDailyListingLimit } = await get('config', 'platform')
    if (!categories.includes(b.category))
      fail('请选择已有分类')
    if (!dailyListingLimit) throw new Problem('平台已暂停收录申请', 429)
    const applications = await all('application')
    const added = now()
    const day = listingDay(added)
    const used = applications.filter(
      (a) => a.submitter === u.id && listingDay(a.added) === day,
    ).length
    if (used >= dailyListingLimit)
      throw new Problem(`今日已达每人 ${dailyListingLimit} 次的收录申请上限，请在北京时间次日零点后再试`, 429)
    if ((await all('site')).some((s) =>
      !['private', 'rejected'].includes(s.visibility) &&
      (s.url === origin || s.link === url),
    ))
      fail('该站点已有记录，请勿重复申请')
    if (applications.some((a) => a.origin === origin && a.visibility === 'pending'))
      fail('该站点正在审核，请勿重复申请')
    const id = uid()
    await put('application', id, {
      id, url, origin, name, category: b.category, description,
      submitter: u.id, added, visibility: 'pending',
    })
    return { id }
  }
  if (cmd === 'follow-order') {
    if (!Array.isArray(b.ids) || b.ids.length > 1000) fail()
    for (const [i, id] of [...new Set(b.ids)].entries()) {
      const k = pair(u.id, id),
        f = await get('follow', k)
      if (f && !f.removed) await put('follow', k, { ...f, order: i })
    }
    return
  }
  const s = await get('site', short(b.site, 100))
  if (!s || !(await visible(u, s))) throw new Problem('站点未公开或不存在', 404)
  const key = pair(u.id, s.id),
    f = await get('follow', key)
  switch (cmd) {
    case 'follow': {
      if (s.visibility !== 'published') fail('仅可关注已收录的公开站点')
      const follow = f || {
        user: u.id,
        site: s.id,
        note: '',
        group: '',
        pinned: false,
        order: now(),
      }
      await put('follow', key, { ...follow, removed: false })
      return
    }
    case 'unfollow':
    case 'follow-edit': {
      if (!f || f.removed) fail('请先关注站点')
      if (cmd === 'unfollow') {
        await put('follow', key, { ...f, removed: true })
        return
      }
      const group = short(b.group, 35)
      if (group && !((await get('groups', u.id))?.names || []).includes(group))
        fail('分组不存在')
      await put('follow', key, {
        ...f,
        group,
        note: short(b.note, 80),
        pinned: !!b.pinned,
      })
      return
    }
    case 'check': {
      if (!f || f.removed)
        if (u.role !== 'admin' && !(await ownership(u, s.id)))
          fail('请先关注站点')
      if (!s.job && !(s.lease > now())) throttle('check' + u.id, 20, 60000)
      await queue(s)
      return
    }
    case 'claim': {
      const c = (await get('owner', key)) || {
        site: s.id,
        user: u.id,
        verified: false,
        token: 'site-index=' + randomBytes(24).toString('hex'),
      }
      await put('owner', key, c)
      return {
        name: '_siteindex.' + new URL(s.url).hostname,
        value: c.token,
        verified: c.verified,
      }
    }
    case 'release': {
      if (!(await ownership(u, s.id)))
        throw new Problem('请先验证站点归属', 403)
      const version = short(b.version, 70),
        note = short(b.note, 1500),
        ts = Number(b.ts)
      if (
        !version ||
        !note ||
        !Number.isFinite(ts) ||
        ts <= 0 ||
        ts > now() + 60000 ||
        !['release', 'rollback'].includes(b.type)
      )
        fail('请填写版本、实际生效时间与说明')
      if (
        b.type === 'rollback' &&
        !(await all('release')).some(
          (r) => r.site === s.id && r.version === version && r.ts <= ts,
        )
      )
        fail('请从已生效的历史版本中选择')
      await put('release', uid(), {
        site: s.id,
        user: u.id,
        actor: u.name,
        version,
        note,
        ts,
        type: b.type,
        source: '手动登记',
        added: now(),
      })
      return
    }
    default:
      throw new Problem('接口不存在', 404)
  }
}
