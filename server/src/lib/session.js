import { SignJWT, jwtVerify } from 'jose'

export const sessionCookieName = 'onehub_session'
export const sessionDurationSeconds = 60 * 60 * 24 * 7
const secretValue = process.env.SESSION_SECRET || ''
export const sessionSecret = secretValue.length >= 32 ? new TextEncoder().encode(secretValue) : null

export function sessionSetupError() {
  return 'Secure sessions are unavailable. Set SESSION_SECRET to a random value with at least 32 characters in server/.env.'
}

export async function createSession(user, accountType) {
  if (!sessionSecret) throw new Error(sessionSetupError())
  return new SignJWT({ accountType })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('onehub')
    .setAudience('onehub-web')
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${sessionDurationSeconds}s`)
    .sign(sessionSecret)
}

export async function verifySession(token) {
  if (!sessionSecret || !token) return null
  try {
    const { payload } = await jwtVerify(token, sessionSecret, { issuer: 'onehub', audience: 'onehub-web' })
    if (!payload.sub) return null
    return { userId: payload.sub, accountType: payload.accountType || 'Member' }
  } catch {
    return null
  }
}

export function setSessionCookie(res, token) {
  res.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionDurationSeconds * 1000,
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(sessionCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })
}
