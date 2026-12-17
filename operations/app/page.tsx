import { branding } from '../../shared/branding.mjs'
import { headers } from 'next/headers'
import { current, OPERATIONS_SESSION, publicUser } from '../../server/auth.mjs'
import { get, init } from '../../server/db.mjs'
import Operations from './operations'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await init()
  const cookie = (await headers()).get('cookie') || ''
  const user = await current({ headers: { cookie } }, OPERATIONS_SESSION)
  const config = await get('config', 'platform')
  return (
    <Operations
      initialUser={user?.role === 'admin' ? publicUser(user) : null}
      initialTheme={config.theme}
      initialBrand={branding(config)}
    />
  )
}
