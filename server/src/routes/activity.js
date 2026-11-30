import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

router.get('/favourites', async (req, res, next) => {
  try {
    const rows = await prisma.appFavourite.findMany({ where: { userId: req.user.id, app: { enabled: true } }, orderBy: { createdAt: 'desc' }, select: { appId: true } })
    res.json({ appIds: rows.map(row => row.appId) })
  } catch (error) { next(error) }
})

router.put('/favourites/:appId', async (req, res, next) => {
  const favourite = req.body?.favourite
  if (typeof favourite !== 'boolean') return res.status(400).json({ error: 'favourite must be true or false.' })
  try {
    const app = await prisma.app.findUnique({ where: { id: req.params.appId }, select: { id: true } })
    if (!app) return res.status(404).json({ error: 'App not found.' })
    if (favourite) await prisma.appFavourite.upsert({ where: { userId_appId: { userId: req.user.id, appId: app.id } }, create: { userId: req.user.id, appId: app.id }, update: {} })
    else await prisma.appFavourite.deleteMany({ where: { userId: req.user.id, appId: app.id } })
    res.json({ appId: app.id, favourite })
  } catch (error) { next(error) }
})

router.get('/recent', async (req, res, next) => {
  try {
    const rows = await prisma.recentApp.findMany({ where: { userId: req.user.id, app: { enabled: true } }, orderBy: { openedAt: 'desc' }, take: 20, select: { appId: true, openedAt: true, openCount: true } })
    res.json({ apps: rows.map(row => ({ id: row.appId, openedAt: row.openedAt.toISOString(), openCount: row.openCount })) })
  } catch (error) { next(error) }
})

router.post('/recent/:appId', async (req, res, next) => {
  try {
    const app = await prisma.app.findFirst({ where: { id: req.params.appId, enabled: true }, select: { id: true } })
    if (!app) return res.status(404).json({ error: 'App not found or not active.' })
    const row = await prisma.recentApp.upsert({ where: { userId_appId: { userId: req.user.id, appId: app.id } }, create: { userId: req.user.id, appId: app.id }, update: { openedAt: new Date(), openCount: { increment: 1 } } })
    res.json({ id: row.appId, openedAt: row.openedAt.toISOString(), openCount: row.openCount })
  } catch (error) { next(error) }
})

export default router
