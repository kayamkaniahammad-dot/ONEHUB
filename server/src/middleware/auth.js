import { prisma } from '../lib/prisma.js'
import { sessionCookieName, verifySession } from '../lib/session.js'

export async function optionalUser(req, _res, next) {
  try {
    const session = await verifySession(req.cookies?.[sessionCookieName])
    if (session) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        include: { roles: { include: { role: true } } },
      })
      if (user) {
        req.user = user
        req.accountType = session.accountType
        req.roles = user.roles.map(item => item.role.name)
      }
    }
    next()
  } catch (error) { next(error) }
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to use this feature.' })
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Sign in with an administrator account.' })
  if (!req.roles?.includes('ADMIN')) return res.status(403).json({ error: 'Administrator access is required.' })
  next()
}
