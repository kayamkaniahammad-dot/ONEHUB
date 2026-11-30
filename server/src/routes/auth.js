import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { OAuth2Client } from 'google-auth-library'
import { prisma } from '../lib/prisma.js'
import { clearSessionCookie, createSession, sessionCookieName, sessionSecret, setSessionCookie, sessionSetupError, verifySession } from '../lib/session.js'
import { assertSameOrigin } from '../middleware/security.js'

const configuredGoogleClientId = process.env.GOOGLE_CLIENT_ID?.trim() || ''
const configuredGoogleClient = configuredGoogleClientId ? new OAuth2Client(configuredGoogleClientId) : null
const googleLoginRateLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many authentication attempts. Please wait and try again.' } })

async function getOrCreateGoogleUser(db, claims) {
  const subject = claims.sub
  const email = claims.email.trim().toLowerCase()
  const found = await db.userIdentity.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: subject } }, include: { user: true } })
  if (found) {
    return db.user.update({ where: { id: found.userId }, data: { name: claims.name || found.user.name, googleName: claims.name || found.user.googleName, picture: claims.picture || found.user.picture, email } })
  }

  // A verified Google email can link to an existing member or bootstrap-created
  // administrator. This only adds a Google identity; it never grants a role.
  const matching = await db.user.findUnique({ where: { email } })
  const user = matching
    ? await db.user.update({ where: { id: matching.id }, data: { name: claims.name || matching.name, googleName: claims.name || matching.googleName, picture: claims.picture || matching.picture, email } })
    : await db.user.create({ data: { email, name: claims.name || 'ONEHUB user', googleName: claims.name || null, displayName: claims.name || 'ONEHUB user', picture: claims.picture || null } })
  await db.userIdentity.create({ data: { userId: user.id, provider: 'google', providerSubject: subject } })
  return user
}

export function createAuthRouter({ db = prisma, googleClient = configuredGoogleClient, googleClientId = configuredGoogleClientId, googleLoginLimiter = googleLoginRateLimiter } = {}) {
  const router = Router()

  router.get('/config', (_req, res) => {
    res.json({
      apiAvailable: true,
      sessionEnabled: Boolean(sessionSecret),
      googleEnabled: Boolean(sessionSecret && googleClient),
      googleClientId: googleClientId || null,
    })
  })

  router.get('/session', async (req, res, next) => {
    try {
      const session = await verifySession(req.cookies?.[sessionCookieName])
      if (!session) {
        if (req.cookies?.[sessionCookieName]) clearSessionCookie(res)
        return res.json({ authenticated: false })
      }
      const user = await db.user.findUnique({ where: { id: session.userId } })
      if (!user) { clearSessionCookie(res); return res.json({ authenticated: false }) }
      res.json({ authenticated: true, user: publicUser(user, session.accountType) })
    } catch (error) { next(error) }
  })

  router.patch('/profile', assertSameOrigin, async (req, res, next) => {
    try {
      const session = await verifySession(req.cookies?.[sessionCookieName])
      if (!session) return res.status(401).json({ error: 'Sign in to update your profile.' })
      const data = {}
      if (Object.hasOwn(req.body || {}, 'displayName')) {
        if (typeof req.body.displayName !== 'string' || req.body.displayName.trim().length < 1 || req.body.displayName.trim().length > 60) {
          return res.status(400).json({ error: 'Display name must contain 1–60 characters.' })
        }
        data.displayName = req.body.displayName.trim()
      }
      if (Object.hasOwn(req.body || {}, 'username')) {
        if (typeof req.body.username !== 'string') return res.status(400).json({ error: 'Enter a valid username.' })
        const username = req.body.username.trim().toLowerCase()
        if (!/^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/.test(username)) {
          return res.status(400).json({ error: 'Username must be 3–30 characters, use letters, numbers, dots, underscores, or hyphens, and start and end with a letter or number.' })
        }
        const existing = await db.user.findUnique({ where: { username } })
        if (existing && existing.id !== session.userId) return res.status(409).json({ error: 'That username is already in use.' })
        data.username = username
      }
      if (!Object.keys(data).length) return res.status(400).json({ error: 'Update a display name or username.' })
      const user = await db.user.update({ where: { id: session.userId }, data })
      return res.json({ user: publicUser(user, session.accountType) })
    } catch (error) {
      if (error.code === 'P2002') return res.status(409).json({ error: 'That username is already in use.' })
      next(error)
    }
  })

  router.post('/google', googleLoginLimiter, assertSameOrigin, async (req, res, next) => {
    if (!sessionSecret || !googleClient) return res.status(503).json({ error: !sessionSecret ? sessionSetupError() : 'Set GOOGLE_CLIENT_ID in server/.env and VITE_GOOGLE_CLIENT_ID in client/.env.' })
    const credential = typeof req.body?.credential === 'string' ? req.body.credential : ''
    if (!credential || credential.length > 12000) return res.status(400).json({ error: 'Google did not return a valid sign-in credential.' })
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: googleClientId })
      const claims = ticket.getPayload()
      if (!claims?.sub || !claims.email || claims.email_verified !== true) return res.status(401).json({ error: 'Google did not confirm a verified account.' })
      const user = await getOrCreateGoogleUser(db, claims)
      setSessionCookie(res, await createSession(user, 'Google'))
      res.json({ authenticated: true, user: publicUser(user, 'Google') })
    } catch (error) {
      if (error.code?.startsWith?.('P')) return next(error)
      res.status(401).json({ error: 'Google could not verify this sign-in. Please try again.' })
    }
  })

  router.post('/logout', assertSameOrigin, (_req, res) => { clearSessionCookie(res); res.status(204).end() })
  return router
}

function publicUser(user, accountType = 'Member') {
  const displayName = user.displayName || user.name || 'ONEHUB user'
  return { id: user.id, name: displayName, googleName: user.googleName || null, displayName, username: user.username || null, email: user.email, picture: user.picture, phone: user.phone, accountType }
}

export default createAuthRouter()
