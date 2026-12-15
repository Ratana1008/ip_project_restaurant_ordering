import { createHmac, timingSafeEqual } from 'node:crypto'

const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
function secret() {
  const value = process.env.JWT_SECRET
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters.')
  return value
}
function signature(input: string) {
  return createHmac('sha256', secret()).update(input).digest('base64url')
}
export function signAccessToken(userId: number): string {
  const configured = Number(process.env.JWT_EXPIRES_IN_SECONDS ?? 86400)
  const expiresIn = Number.isFinite(configured) && configured > 0 ? configured : 86400
  const now = Math.floor(Date.now() / 1000)
  const payload = Buffer.from(JSON.stringify({ sub: userId, iat: now, exp: now + expiresIn })).toString('base64url')
  const input = `${header}.${payload}`
  return `${input}.${signature(input)}`
}
export function verifyAccessToken(token: string): number {
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Malformed token')
  const input = `${parts[0]}.${parts[1]}`
  const expected = Buffer.from(signature(input))
  const actual = Buffer.from(parts[2])
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw new Error('Bad signature')
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { sub?: unknown; exp?: unknown }
  if (!Number.isInteger(payload.sub) || typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) throw new Error('Expired or invalid token')
  return payload.sub as number
}
