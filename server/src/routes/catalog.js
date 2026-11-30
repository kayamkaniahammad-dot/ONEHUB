import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { appInclude, serializeApp, serializeDepartment } from '../lib/catalog.js'

const router = Router()

router.get('/apps', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const departmentId = typeof req.query.departmentId === 'string' ? req.query.departmentId : null
    const result = await prisma.app.findMany({
      where: { enabled: true, ...(q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }] } : {}), ...(departmentId ? { departments: { some: { departmentId, department: { enabled: true } } } } : {}) },
      include: appInclude,
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    })
    res.json(result.map(serializeApp))
  } catch (error) { next(error) }
})

router.get('/departments', async (_req, res, next) => {
  try {
    const list = await prisma.department.findMany({ where: { enabled: true }, orderBy: { displayOrder: 'asc' }, include: { apps: { where: { app: { enabled: true } }, select: { appId: true } } } })
    res.json(list.map(item => ({ ...serializeDepartment(item), count: item.apps.length })))
  } catch (error) { next(error) }
})

router.get('/apps/:id', async (req, res, next) => {
  try {
    const app = await prisma.app.findFirst({ where: { id: req.params.id, enabled: true }, include: appInclude })
    if (!app) return res.status(404).json({ error: 'App not found.' })
    res.json(serializeApp(app))
  } catch (error) { next(error) }
})

export default router
