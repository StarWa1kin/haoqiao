import { brandFields, branding } from '../../shared/branding.mjs'
import { maxAdSeconds } from '../../shared/ads.mjs'
import { defaultContributionLevels, defaultDailyListingLimit, maxDailyListingLimit } from '../../shared/listing.mjs'
import { themeNames } from '../../shared/themes.mjs'
import { ratingDefaults } from '../../shared/ratings.mjs'
import { sql, del, all, get, now, put, siteFields, uid } from '../../server/db.mjs'
import {
  addRevision,
  adInput,
  compareAds,
  creativeId,
  editSite,
  findOrAdd,
  short,
} from '../../server/data.mjs'
import { queue } from '../../server/monitor.mjs'
import { address, Problem } from '../../server/net.mjs'
import { fail, throttle } from '../../server/http.mjs'
import { saveLottery } from '../../server/lottery.mjs'
import { noticeFields } from '../../server/notices.mjs'

function validateCategories(values, sites) {
  if (!Array.isArray(values) || !values.length || values.length > 40)
    fail('请保留 1 至 40 个分类')
  const names = values.map((v) => (typeof v === 'string' ? v.trim() : ''))
  if (names.some((v) => !v || v.length > 30 || /[\r\n]/.test(v)))
    fail('分类名称需为 1 至 30 个字符，不能换行')
  if (names.includes('全部')) fail('“全部”是系统筛选项，请换个名称')
  if (new Set(names).size !== names.length) fail('分类名称不能重复')
  if (sites.some((s) => !names.includes(s.category)))
    fail('该分类仍有站点，请先调整站点分类')
  return names
}

async function publishSite(fields, u) {
  const site = await findOrAdd(fields.url, u)
  if (!['private', 'rejected'].includes(site.visibility))
    fail('该站点已存在，请在目录中管理')
  await editSite(site, fields, u)
  site.visibility = 'published'
  await put('site', site.id, site)
  for (const application of await all('application')) {
    if (application.origin === site.url && application.visibility === 'pending')
      await put('application', application.id, {
        ...application,
        visibility: 'published',
        site: site.id,
      })
  }
  return { id: site.id }
}

export async function adminChange(cmd, b, u) {
  if (cmd === 'lottery') return saveLottery(b)
  if (['notice-save', 'notice-delete', 'notice-toggle'].includes(cmd)) {
    const current = b.id && await get('notice', short(b.id, 80))
    if (!current && (b.id || cmd !== 'notice-save')) fail('公告不存在')
    if (cmd === 'notice-delete') return del('notice', current.id)
    if (cmd === 'notice-toggle')
      return put('notice', current.id, { ...current, enabled: b.enabled === true })
    const id = current?.id || uid()
    await put('notice', id, { id, ...noticeFields(b) })
    return { id }
  }
  if (cmd.startsWith('banner-')) return changeBanner(cmd, b, u)
  if (cmd === 'check') {
    const s = await get('site', short(b.site, 100))
    if (!s) throw new Problem('站点不存在', 404)
    if (!s.job && !(s.lease > now())) throttle('check' + u.id, 20, 60000)
    await queue(s)
    return
  }
  if (cmd === 'default-theme') {
    if (!Object.keys(themeNames).includes(b.theme)) fail('请选择主题')
    const config = await get('config', 'platform')
    await put('config', 'platform', { ...config, theme: b.theme })
    return
  }
  if (cmd === 'categories') {
    const config = await get('config', 'platform')
    if (JSON.stringify(b.expected) !== JSON.stringify(config.categories))
      throw new Problem('分类已更新，请刷新后重试', 409)
    const sites = await all('site')
    const changed = []
    if (b.rename !== undefined) {
      const index = config.categories.indexOf(b.rename)
      if (index < 0 || typeof b.categories?.[index] !== 'string') fail()
      for (const site of sites) {
        if (site.category !== b.rename) continue
        site.category = b.categories[index].trim()
        changed.push(site)
      }
    }
    const pending = (await all('application')).filter(
      (a) => a.visibility === 'pending',
    )
    if (b.rename !== undefined) {
      for (const a of pending) {
        if (a.category !== b.rename) continue
        a.category = b.categories[config.categories.indexOf(b.rename)].trim()
        await put('application', a.id, a)
      }
    }
    const categories = validateCategories(b.categories, [...sites, ...pending])
    for (const banner of await all('banner')) {
      if (banner.kind !== 'category') continue
      if (banner.target === b.rename) {
        banner.target = categories[config.categories.indexOf(b.rename)]
        const { id, enabled, rank, ...fields } = banner
        await put('banner', id, banner)
        await addRevision('banner', id, fields, u)
      }
      if (!categories.includes(banner.target))
        fail('该分类仍有关联的 Banner，请先调整跳转目标')
    }
    for (const site of changed) {
      await put('site', site.id, site)
      await addRevision(
        'site',
        site.id,
        {
          ...siteFields(site),
          url: site.link || site.url,
        },
        u,
      )
    }
    await put('config', 'platform', { ...config, categories })
    return
  }
  if (cmd === 'settings') {
    const config = await get('config', 'platform')
    const settings = { ...ratingDefaults, ...config, ...b }
    const { contributionLevels = defaultContributionLevels } = settings
    if (!Array.isArray(contributionLevels) || contributionLevels.length !== defaultContributionLevels.length ||
        contributionLevels.some((n, i) => !Number.isSafeInteger(n) || n <= (contributionLevels[i - 1] ?? 0)))
      fail('贡献等级门槛必须为逐级递增的正整数')
    const thresholds = {}
    for (const key of Object.keys(ratingDefaults)) {
      const raw = settings[key]
      const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw
      if (!Number.isSafeInteger(value) || value < 1) fail('锐评阈值必须是正整数')
      thresholds[key] = value
    }
    const { theme, webmasterEmail = '', webmasterWechat = '', webmasterWechatQr = '' } = settings
    const { siteLogo = '' } = settings
    const brand = {}
    for (const { key, label, maxLength } of brandFields) {
      if (!Object.hasOwn(b, key)) continue
      const value = typeof b[key] === 'string' ? b[key].trim() : ''
      if (!value || value.length > maxLength || /[\x00-\x1f\x7f]/.test(value))
        fail(`请输入 1 到 ${maxLength} 个字符的${label}`)
      brand[key] = value
    }
    if (brand.siteDomain) {
      const domain = brand.siteDomain.toLowerCase()
      const labels = domain.split('.')
      if (labels.length < 2 || !/^[a-z]{2,}$/.test(labels.at(-1)) ||
          labels.some((part) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)))
        fail('请输入有效的网站域名，例如 nice2meetu.cc')
      brand.siteDomain = domain
    }
    const retention = Number(settings.retention)
    const { dailyListingLimit: limit = defaultDailyListingLimit } = settings
    const dailyListingLimit = typeof limit === 'string' && /^\d+$/.test(limit) ? Number(limit) : limit
    if (!Number.isInteger(dailyListingLimit) || dailyListingLimit < 0 || dailyListingLimit > maxDailyListingLimit)
      fail(`每人每日收录申请次数须为 0 至 ${maxDailyListingLimit} 的整数`)
    const interval = Number(settings.interval)
    const failures = Number(settings.failures)
    if (!Object.keys(themeNames).includes(theme)) fail('请选择有效的平台主题')
    if (!Number.isInteger(interval) || interval < 1 || interval > 1440)
      fail('巡检间隔必须为 1 到 1440 之间的整数（分钟）')
    if (!Number.isInteger(failures) || failures < 1 || failures > 10)
      fail('连续失败告警阈值必须为 1 到 10 之间的整数')
    if (!Number.isInteger(retention) || retention < 1 || retention > 365)
      fail('原始 IP 保留天数必须为 1 到 365 之间的整数')
    if (
      typeof webmasterEmail !== 'string' ||
      webmasterEmail.trim().length > 254 ||
      (webmasterEmail.trim() && !/^[^@\s?#,;]+@[^@\s?#,;]+\.[^@\s?#,;]+$/.test(webmasterEmail.trim()))
    ) fail('请输入有效的站长邮箱')
    if (typeof webmasterWechat !== 'string' || !/^[a-zA-Z0-9_-]{0,20}$/.test(webmasterWechat.trim()))
      fail('微信号限 20 位以内的字母、数字、下划线或短横线')
    for (const [value, previous, label] of [
      [siteLogo, config.siteLogo, '网站 Logo'],
      [webmasterWechatQr, config.webmasterWechatQr, '微信二维码'],
    ]) {
      if (value === '' || value === previous) continue
      const match = typeof value === 'string' && value.length <= 950000 &&
        /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
      if (!match) fail('请上传 PNG、JPEG 或 WebP 格式的' + label)
      const bytes = Buffer.from(match[2], 'base64')
      if (bytes.length > 680 * 1024) fail(label + '不能超过 680 KB')
      const valid = {
        png: bytes.toString('hex', 0, 8) === '89504e470d0a1a0a',
        jpeg: bytes.toString('hex', 0, 3) === 'ffd8ff',
        webp: bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP',
      }
      if (!valid[match[1]]) fail(label + '图片格式不正确')
    }
    const categories =
      b.categories === undefined
        ? config.categories
        : validateCategories(b.categories, [
            ...(await all('site')),
            ...(await all('application')).filter(
              (a) => a.visibility === 'pending',
            ),
          ])
    if (
      b.categories !== undefined &&
      (await all('banner')).some(
        (banner) =>
          banner.kind === 'category' && !categories.includes(banner.target),
      )
    )
      fail('该分类仍有关联的 Banner，请先调整跳转目标')
    await put('config', 'platform', {
      ...config,
      theme,
      ...brand,
      siteLogo,
      webmasterEmail: webmasterEmail.trim(),
      webmasterWechat: webmasterWechat.trim(),
      webmasterWechatQr,
      retention,
      dailyListingLimit,
      contributionLevels,
      ...thresholds,
      interval,
      failures,
      categories,
    })
    if (Object.hasOwn(b, 'siteName')) {
      const saved = await get('config', 'platform')
      return { theme: saved.theme, brand: branding(saved) }
    }
    return
  }
  if (cmd === 'user-level') {
    const { id, level } = b
    if (level !== null && (!Number.isInteger(level) || level < 0 || level > defaultContributionLevels.length))
      fail('请选择有效的贡献等级')
    const target = typeof id === 'string' && await get('user', id)
    if (!target) fail('用户不存在')
    await put('user', id, { ...target, contributionLevelOverride: level })
    return
  }
  if (cmd === 'user') {
    const target = await get('user', b.id)
    if (!target || target.id === u.id) fail('请选择其他账号')
    if (!u.rawIP && b.rawIP !== undefined && !!b.rawIP !== !!target.rawIP)
      throw new Problem('需要明细授权', 403)
    await put('user', target.id, {
      ...target,
      disabled: !!b.disabled,
      rawIP: target.role === 'admin' && !!b.rawIP,
    })
    return
  }
  if (cmd === 'site-create') return publishSite(b, u)
  if (cmd === 'site-batch' || cmd === 'site-delete') {
    const { ids, category, visibility } = b
    if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string' || !id)
      || new Set(ids).size !== ids.length) fail('请选择有效站点')
    const selected = new Set(ids)
    const sites = (await all('site')).filter(site => selected.has(site.id))
    if (sites.length !== ids.length) fail('站点不存在，请刷新后重试')
    if (cmd === 'site-delete') {
      const linked = (await all('banner')).find(banner => banner.kind === 'site' && selected.has(banner.target))
      if (linked) fail('请先修改关联站点的 Banner 跳转目标')
      for (const site of sites) {
        await del('site', site.id)
        await del('rating', site.id)
        await sql("DELETE FROM records WHERE kind LIKE 'vote:%' AND id=?", [site.id])
      }
      return
    }
    if (category !== undefined) {
      const config = await get('config', 'platform')
      if (visibility !== undefined || !config.categories.includes(category)) fail('请选择已有分类')
    } else if (!['published', 'offline'].includes(visibility)) fail()
    if (visibility && sites.some(site =>
      site.visibility !== (visibility === 'published' ? 'offline' : 'published')
    )) fail('站点状态已变化，请刷新后重试')
    for (const site of sites) {
      if (category !== undefined) {
        if (site.category === category) continue
        site.category = category
      } else site.visibility = visibility
      await put('site', site.id, site)
      if (category !== undefined)
        await addRevision('site', site.id, { ...siteFields(site), url: site.link || site.url }, u)
    }
    return
  }
  if (cmd === 'application-review') {
    const application = await get('application', b.id)
    if (application?.visibility !== 'pending') fail('申请不存在或已处理')
    if (b.visibility === 'published') return publishSite(application, u)
    if (b.visibility !== 'rejected') fail()
    await put('application', b.id, { ...application, visibility: 'rejected' })
    return
  }
  if (cmd === 'review' || cmd === 'site-edit') {
    const s = await get('site', b.id)
    if (!s) fail('站点不存在')
    if (cmd === 'site-edit') return editSite(s, b, u)
    if (!['published', 'offline', 'rejected'].includes(b.visibility)) fail()
    s.visibility = b.visibility
    await put('site', s.id, s)
    return
  }
  if (cmd === 'ad-interval') {
    const seconds = b.seconds
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > maxAdSeconds)
      fail(`切换间隔需为 1 至 ${maxAdSeconds} 秒的整数`)
    const config = await get('config', 'platform')
    await put('config', 'platform', { ...config, adSeconds: seconds })
    return
  }
  if (cmd === 'ad-order') {
    if (!['home', 'detail'].includes(b.placement) || ![-1, 1].includes(b.step)) fail()
    const rows = (await all('ad')).filter(a => a.placement === b.placement).sort(compareAds)
    const index = rows.findIndex(a => a.id === b.id)
    const next = index + b.step
    if (index < 0 || !rows[next] || rows[next].id !== b.neighbor)
      fail('广告列表已更新，请刷新后重新排序')
    ;[rows[index], rows[next]] = [rows[next], rows[index]]
    for (const [rank, ad] of rows.entries())
      if (ad.rank !== rank) await put('ad', ad.id, { ...ad, rank })
    return
  }
  if (cmd === 'ad-save') {
    const fields = adInput(b),
      existing = b.id ? await get('ad', b.id) : null
    if (b.id && !existing) fail('广告不存在')
    const ad = {
      id: existing?.id || uid(),
      enabled: existing?.enabled || false,
      rank: existing?.placement === fields.placement ? existing.rank : undefined,
      ...fields,
      updated: now(),
    }
    await put('ad', ad.id, ad)
    await put('creative', creativeId(ad), {
      name: ad.name + ' · ' + creativeId(ad).slice(-4),
      ad: ad.id,
    })
    await addRevision('ad', ad.id, fields, u)
    return
  }
  if (cmd === 'ad-toggle') {
    const ad = await get('ad', b.id)
    if (!ad) fail('广告不存在')
    if (b.enabled) {
      adInput(ad)
      if (ad.end <= now()) fail('投放已到期')
    }
    await put('ad', ad.id, { ...ad, enabled: !!b.enabled, updated: now() })
    return
  }
  if (cmd === 'restore') {
    const rev = await get('revision', b.revision)
    if (!rev || rev.target !== b.id || rev.entity !== b.entity)
      fail('版本不存在')
    const target = await get(rev.entity, b.id)
    if (!target) fail()
    if (b.expectedSeq != null) {
      const latest = Math.max(
        ...(await all('revision'))
          .filter((r) => r.entity === rev.entity && r.target === b.id)
          .map((r) => r.seq),
      )
      if (latest !== b.expectedSeq)
        throw new Problem('当前版本已更新，请重新打开版本历史', 409)
    }
    if (rev.entity === 'site') return editSite(target, rev.fields, u, rev.seq)
    if (rev.entity === 'banner')
      return saveBanner(rev.fields, target, target.enabled, u, rev.seq)
    const fields = adInput(rev.fields)
    if (target.enabled && fields.end <= now())
      fail('恢复的排期已到期，请先下架广告')
    const rank = target.placement === fields.placement ? target.rank : undefined
    await put('ad', target.id, { ...target, ...fields, rank, updated: now() })
    await addRevision('ad', target.id, fields, u, rev.seq)
    return
  }
  throw new Problem('接口不存在', 404)
}

async function saveBanner(b, current, enabled, user, source = null) {
  const template = b.mode === 'template'
  const fields = {
    mode: b.mode,
    name: short(b.name, 80),
    label: short(b.label, 24),
    title: short(b.title, 60),
    desc: short(b.desc, 160),
    button: short(b.button, 20),
    kind: b.kind,
    target: short(b.target, 2048),
    blank: !!b.blank,
    art: b.art,
    tone: b.tone,
    overlay: template || !!b.overlay,
    image: b.image || '',
    mobile: template ? '' : b.mobile || '',
    start: b.start,
    end: b.end,
  }
  if (
    !fields.name ||
    !['template', 'image'].includes(fields.mode) ||
    (fields.overlay && !fields.title)
  )
    fail('请填写名称、展示类型和标题')
  if (![fields.art, fields.tone].every((n) => [0, 1, 2].includes(n)))
    fail('请选择模板样式')
  if (!template && !fields.image) fail('请上传电脑端图片')
  for (const value of [fields.image, fields.mobile]) {
    if (
      value &&
      (typeof value !== 'string' ||
        value.length > 950000 ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value))
    )
      fail('图片格式或大小无效')
  }
  if (
    ![fields.start, fields.end].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000,
    ) ||
    (fields.end && fields.end <= fields.start)
  )
    fail('结束时间应晚于开始时间')
  if (enabled && fields.end && fields.end <= now())
    fail('排期已结束，请调整时间或先下架')
  switch (fields.kind) {
    case 'none':
      fields.target = ''
      break
    case 'url':
      if (!/^https?:\/\//i.test(fields.target))
        fail('请填写完整的 HTTP 或 HTTPS 链接')
      fields.target = address(fields.target)
      break
    case 'category':
      if (!(await get('config', 'platform')).categories.includes(fields.target))
        fail('请选择已有分类')
      break
    case 'site':
      if ((await get('site', fields.target))?.visibility !== 'published')
        fail('请选择公开站点')
      break
    default:
      fail('请选择跳转类型')
  }
  const id = current?.id || uid()
  const rank =
    current?.rank ??
    Math.max(-1, ...(await all('banner')).map((x) => x.rank)) + 1
  await put('banner', id, { id, rank, enabled, ...fields })
  await addRevision('banner', id, fields, user, source)
  return { id }
}

async function changeBanner(cmd, b, user) {
  if (cmd === 'banner-order') {
    const rows = await all('banner')
    if (
      !Array.isArray(b.ids) ||
      b.ids.length !== rows.length ||
      new Set(b.ids).size !== rows.length ||
      rows.some((r) => !b.ids.includes(r.id))
    )
      fail('列表已更新，请刷新后重新排序')
    for (const row of rows)
      await put('banner', row.id, { ...row, rank: b.ids.indexOf(row.id) })
    return
  }
  const current = b.id ? await get('banner', short(b.id, 80)) : null
  if (!current && (b.id || cmd !== 'banner-save')) fail('Banner 不存在')
  if (cmd === 'banner-save') return saveBanner(b, current, !!b.enabled, user)
  if (cmd === 'banner-delete') return del('banner', current.id)
  if (cmd === 'banner-toggle') {
    if (b.enabled && current.end && current.end <= now())
      fail('请先调整已过期的排期')
    return put('banner', current.id, { ...current, enabled: !!b.enabled })
  }
  fail()
}
