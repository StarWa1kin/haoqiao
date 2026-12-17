import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from 'node:crypto'
import { promisify } from 'node:util'
import { emailError } from '../shared/email.mjs'
import { nicknameError } from '../shared/nickname.mjs'
import { get, put, del, uid, now } from './db.mjs'
import { Problem } from './net.mjs'
const derive = promisify(scryptCallback)
export const hash = (x) => createHash('sha256').update(x).digest('hex')
export const emailKey = (v) =>
  String(v || '')
    .trim()
    .toLowerCase()
export async function passwordHash(p, minLength = 10) {
  if (typeof p !== 'string' || p.length < minLength || p.length > 200)
    throw new Problem(`密码需要 ${minLength} 到 200 个字符`)
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await derive(p, salt, 64)).toString('hex')
}
export async function matches(p, encoded) {
  if (typeof p !== 'string' || p.length > 200) return false
  const [salt, expected] = encoded.split(':')
  return timingSafeEqual(
    await derive(p, salt, 64),
    Buffer.from(expected, 'hex'),
  )
}
const PORTAL_SESSION = 'sx_session'
export const OPERATIONS_SESSION = 'sx_operations_session'

function sessionKey(req, cookie) {
  const prefix = cookie + '='
  const token = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length)
  if (!/^[a-f0-9]{64}$/.test(token || '')) return ''
  return hash(token)
}
function canSignIn(user, req) {
  if (!user || user.disabled) return false
  if (!user.localOnly) return true
  const peer = req.socket.remoteAddress?.replace(/^::ffff:/, '')
  return (
    (peer === '127.0.0.1' || peer === '::1') &&
    /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host || '') &&
    !req.headers.forwarded &&
    !req.headers['x-forwarded-for'] &&
    !req.headers['x-real-ip']
  )
}
function belongsTo(session, cookie) {
  return !!session && (session.audience ?? PORTAL_SESSION) === cookie
}
export async function current(req, cookie = PORTAL_SESSION) {
  const k = sessionKey(req, cookie)
  if (!k) return null
  const sess = await get('session', k)
  if (!belongsTo(sess, cookie) || sess.expires < now()) return null
  const u = await get('user', sess.user)
  return u && !u.disabled ? u : null
}
export function publicUser(u) {
  return u
    ? {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        rawIP: !!u.rawIP,
        mode: u.mode,
        contributionLevelOverride: u.contributionLevelOverride ?? null,
      }
    : null
}
export async function authenticate({ email, password }, req) {
  const account = emailKey(email)
  const index = await get(account.includes('@') ? 'email' : 'username', account)
  const user = index && (await get('user', index.user))
  if (!canSignIn(user, req) || !(await matches(password, user.password)))
    throw new Problem('账号或密码错误，或账号已停用', 401)
  return user
}
async function revoke(req, cookie) {
  const key = sessionKey(req, cookie)
  if (key && belongsTo(await get('session', key), cookie))
    await del('session', key)
}
function setSessionCookie(res, cookie, token, maxAge) {
  res.setHeader(
    'Set-Cookie',
    `${cookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
      (process.env.COOKIE_SECURE === '1' ? '; Secure' : ''),
  )
}
export async function login(u, req, res, cookie = PORTAL_SESSION) {
  await revoke(req, cookie)
  const token = randomBytes(32).toString('hex')
  await put('session', hash(token), {
    user: u.id,
    audience: cookie,
    expires: now() + 30 * 86400000,
  })
  setSessionCookie(res, cookie, token, 2592000)
}
export async function logout(req, res, cookie = PORTAL_SESSION) {
  await revoke(req, cookie)
  setSessionCookie(res, cookie, '', 0)
}
export function validatedNickname(name) {
  const error = nicknameError(name)
  if (error) throw new Problem(error)
  return name.trim()
}
export async function userRecord(
  email,
  password,
  name,
  role = 'user',
  rawIP = false,
) {
  const error = emailError(email)
  if (error) throw new Problem(error)
  email = emailKey(email)
  if (await get('email', email)) throw new Problem('该邮箱已注册', 409)
  const u = {
    id: uid(),
    name: role === 'admin'
      ? String(name || email.split('@')[0]).trim().slice(0, 42)
      : validatedNickname(name),
    email,
    password: await passwordHash(password, role === 'user' ? 8 : 10),
    role,
    rawIP: role === 'admin' && rawIP,
    disabled: false,
  }
  await put('user', u.id, u)
  await put('email', email, { user: u.id })
  return u
}
export function need(u) {
  if (!u) throw new Problem('请先登录', 401)
  return u
}
export function admin(u) {
  need(u)
  if (u.role !== 'admin') throw new Problem('需要管理员权限', 403)
}
