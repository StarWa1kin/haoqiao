import { branding } from '../../shared/branding.mjs'
import { all, get, tx } from '../../server/db.mjs'
import { compareAds } from '../../server/data.mjs'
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
import { adminChange } from './actions.mjs'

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
    if (cmd === 'admin') {
      const [sites, ads, creatives, users, config, banners] = await Promise.all([
        all('site'),
        all('ad'),
        all('creative'),
        all('user'),
        get('config', 'platform'),
        all('banner'),
      ])
      return {
        sites,
        applications: (await all('application')).sort((a, b) => b.added - a.added),
        ads: ads.sort(compareAds),
        banners: banners.sort((a,b) => a.rank - b.rank),
        creatives,
        users: users.map((u) => ({ ...publicUser(u), disabled: u.disabled })),
        config: { ...config, ...branding(config) },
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
    if (cmd.startsWith('admin/'))
      return tx(() => adminChange(cmd.slice(6), body, user))
  }
  throw new Problem('接口不存在', 404)
}, OPERATIONS_SESSION)
