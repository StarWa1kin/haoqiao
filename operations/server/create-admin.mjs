import { init, tx, get, dataDir } from '../../server/db.mjs'
import { userRecord, emailKey } from '../../server/auth.mjs'
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await init()
const email = emailKey(
  process.argv.slice(2).find((x) => !x.startsWith('--')) ||
    'admin@siteindex.local',
)
await tx(async () => {
  if (await get('email', email)) throw new Error('邮箱已存在，请选择一个新邮箱')
  const generated = !process.env.ADMIN_PASSWORD
  const password =
    process.env.ADMIN_PASSWORD || randomBytes(20).toString('base64url')
  await userRecord(
    email,
    password,
    '站序管理员',
    'admin',
    process.argv.includes('--raw-ip'),
  )
  if (generated) {
    mkdirSync(dataDir, { recursive: true })
    const file = path.join(dataDir, 'administrator-' + Date.now() + '.txt')
    writeFileSync(file, '登录邮箱 ' + email + '\n初始密码 ' + password + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.log('本机管理员登录信息保存在 ' + path.resolve(file))
  }
  console.log('已创建管理员 ' + email)
})
process.exit(0)
