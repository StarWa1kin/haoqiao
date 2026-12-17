import { branding } from '../../shared/branding.mjs'
import { ratingDefaults } from '../../shared/ratings.mjs'
import { defaultDailyListingLimit } from '../../shared/listing.mjs'
import { all, get, tx } from '../../server/db.mjs'
import { compareAds, siteVisits } from '../../server/data.mjs'
import {
  OPERATIONS_SESSION,
  admin,
  authenticate,
  login,
  logout,
  publicUser,
} from '../../server/auth.mjs'
import { remote, report } from '../../server/analytics.mjs'
import { apiHandler, throttle } from '../../server/http.mjs'
import { Problem } from '../../server/net.mjs'
import { lottery } from '../../server/lottery.mjs'
import { adminChange } from './actions.mjs'
import { metadata, uploadedLogo } from './metadata.mjs'

export const handler = apiHandler(async (cmd, params, user, req, res, body) => {
  if (req.method === 'POST' && cmd === 'login') {
    throttle('operations-auth' + remote(req), 24, 600000)
    return tx(async () => {
      const operator = await authenticate(body, req)
      admin(operator)
      await login(operator, req, res, OPERATIONS_SESSION)
      return publicUser(operator)
    })
  }
  admin(user)
  if (req.method === 'GET') {
    if (cmd === 'suggestions') {
      const suggestions = await all('suggestion')
      const users = new Map((await all('user')).map(u => [u.id, u]))
      return suggestions.sort((a, b) => b.added - a.added).map(s => {
        const author = users.get(s.submitter)
        return { ...s, name: author?.name, email: author?.email }
      })
    }
    if (cmd === 'admin') {
      const [sites, ads, creatives, users, config, banners, visits] = await Promise.all([
        all('site'),
        all('ad'),
        all('creative'),
        all('user'),
        get('config', 'platform'),
        all('banner'),
        siteVisits(),
      ])
      return {
        sites: sites.map(s => ({ ...s, visits: visits.get(s.id) ?? 0 })),
        lottery: await lottery(),
        applications: (await all('application')).sort((a, b) => b.added - a.added),
        ads: ads.sort(compareAds),
        banners: banners.sort((a,b) => a.rank - b.rank),
        notices: (await all('notice')).sort((a, b) => b.start - a.start),
        creatives,
        users: users.map((u) => ({ ...publicUser(u), disabled: u.disabled })),
        config: { ...ratingDefaults, dailyListingLimit: defaultDailyListingLimit, ...config, ...branding(config) },
      }
    }
    if (cmd === 'revisions') {
      return (await all('revision'))
        .filter((r) => r.target === params.get('id') && r.entity === params.get('entity'))
        .sort((a, b) => b.seq - a.seq)
    }
    if (cmd === 'report') return report(user, params)
  } else {
    if (cmd === 'logout') return tx(() => logout(req, res, OPERATIONS_SESSION))
    if (cmd === 'admin/site-preview') {
      throttle('preview:' + user.id, 30, 60000)
      return metadata(body.url)
    }
    if (['admin/site-edit', 'admin/site-create'].includes(cmd) && body.icon !== undefined) {
      const current = cmd === 'admin/site-edit' && await get('site', body.id)
      if (!current || current.icon !== body.icon || !current.iconSaved)
        body.icon = await uploadedLogo(body.icon)
    }
    if (cmd.startsWith('admin/'))
      return tx(() => adminChange(cmd.slice(6), body, user))
  }
  throw new Problem('接口不存在', 404)
}, OPERATIONS_SESSION)
