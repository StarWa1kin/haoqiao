import Portal from '../portal'
import { init } from '../../server/db.mjs'
import { state } from '../../server/data.mjs'
import { current } from '../../server/auth.mjs'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
export const dynamic = 'force-dynamic'
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>
}) {
  const { path = [] } = await params
  if (path[0] === 'admin') notFound()
  await init()
  const cookie = (await headers()).get('cookie') || ''
  const user = await current({ headers: { cookie } })
  const data = await state(user)
  return (
    <Portal
      initial={data}
      initialPath={'/' + path.join('/')}
    />
  )
}
