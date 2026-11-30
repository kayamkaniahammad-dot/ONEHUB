import { Router } from 'express'
import bcrypt from 'bcryptjs'
import multer from 'multer'
import rateLimit from 'express-rate-limit'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { prisma } from '../lib/prisma.js'
import { appInclude, serializeApp, serializeDepartment } from '../lib/catalog.js'
import { createSession, setSessionCookie, sessionSetupError } from '../lib/session.js'
import { requireAdmin } from '../middleware/auth.js'
import { assertSameOrigin } from '../middleware/security.js'

const router = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } })
const adminLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many administrator sign-in attempts. Wait a few minutes and try again.' } })
const uploadDirectory = fileURLToPath(new URL('../../uploads/', import.meta.url))
const allowedColors = new Set(['blue', 'pink', 'orange', 'red', 'green', 'teal', 'indigo', 'purple', 'cyan', 'slate', 'rose', 'violet'])
const allowedIcons = new Set(['MessageCircle', 'Users', 'ShoppingBag', 'Utensils', 'ShoppingBasket', 'Plane', 'Clapperboard', 'GraduationCap', 'BriefcaseBusiness', 'HeartPulse', 'Sparkles', 'BookOpen', 'Briefcase', 'Heart', 'Globe', 'Layers', 'Compass', 'Building2'])

function fail(status, message) { const error = new Error(message); error.status = status; throw error }
function httpsUrl(value, label, optional = false) {
  if (optional && !value) return null
  try { const url = new URL(value); if (url.protocol !== 'https:') throw new Error(); return url.toString() }
  catch { fail(400, `${label} must be a valid HTTPS URL.`) }
}
function validateSlug(id) {
  if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 100) fail(400, 'Use a lowercase, URL-safe record ID.')
  return id
}
function parseRecord(req) {
  let value
  try { value = JSON.parse(req.body.record || '{}') } catch { fail(400, 'App data must be valid JSON.') }
  return value
}
function validateText(value, label, max, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(400, `${label} must contain ${min}–${max} characters.`)
  return value.trim()
}
function imageFile(file) {
  if (!file) return null
  const b = file.buffer
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { extension: 'png', contentType: 'image/png' }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { extension: 'jpg', contentType: 'image/jpeg' }
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { extension: 'webp', contentType: 'image/webp' }
  fail(400, 'Logo must be a PNG, JPEG, or WebP image.')
}
async function saveLogo(file) {
  const image = imageFile(file)
  if (!image) return null
  const filename = `${randomUUID()}.${image.extension}`
  await mkdir(uploadDirectory, { recursive: true })
  await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: 'wx', mode: 0o644 })
  return `/api/uploads/${filename}`
}
function validateDepartmentIds(values) {
  if (!Array.isArray(values) || values.length === 0 || values.length > 20 || values.some(value => typeof value !== 'string')) fail(400, 'Assign this app to at least one department.')
  return [...new Set(values)]
}
function appData(record, logoUrl) {
  if (!record || typeof record !== 'object') fail(400, 'App data is required.')
  const departmentIds = validateDepartmentIds(record.departmentIds)
  const links = [
    { type: 'WEBSITE', url: httpsUrl(record.websiteUrl, 'Official website') },
    ...(record.androidUrl ? [{ type: 'ANDROID', url: httpsUrl(record.androidUrl, 'Android link') }] : []),
    ...(record.iosUrl ? [{ type: 'IOS', url: httpsUrl(record.iosUrl, 'iOS link') }] : []),
  ]
  const logo = logoUrl ?? record.logo ?? null
  if (typeof logo === 'string' && logo.startsWith('data:')) fail(400, 'Upload the image file using the logo upload field.')
  if (logo && typeof logo !== 'string') fail(400, 'Logo URL is invalid.')
  if (logo && !logo.startsWith('https://') && !/^\/(?:app-logos\/[A-Za-z0-9._-]+|api\/uploads\/[A-Fa-f0-9-]+\.(?:png|jpe?g|webp))$/.test(logo)) fail(400, 'Logo must use HTTPS or a supported ONEHUB image path.')
  return {
    id: validateSlug(record.id),
    name: validateText(record.name, 'App name', 100),
    description: validateText(record.description, 'Description', 500),
    webAvailability: record.webAvailability ? validateText(record.webAvailability, 'Web availability', 240) : null,
    logoUrl: logo || null,
    enabled: record.active !== false,
    featured: Boolean(record.featured),
    sortOrder: Number.isInteger(record.sortOrder) ? record.sortOrder : 0,
    departmentIds,
    links,
  }
}
function departmentData(value) {
  if (!value || typeof value !== 'object') fail(400, 'Department data is required.')
  const color = typeof value.color === 'string' && allowedColors.has(value.color) ? value.color : 'blue'
  const iconKey = typeof value.iconName === 'string' && allowedIcons.has(value.iconName) ? value.iconName : 'MessageCircle'
  const displayOrder = Number(value.sortOrder)
  if (!Number.isInteger(displayOrder) || displayOrder < 1 || displayOrder > 999) fail(400, 'Display order must be between 1 and 999.')
  return {
    id: validateSlug(value.id),
    name: validateText(value.name, 'Department name', 100),
    description: validateText(value.description, 'Description', 500),
    iconKey, color, enabled: value.active !== false, displayOrder,
  }
}
async function writeAudit(tx, req, action, resourceType, resourceId, details = undefined) {
  await tx.adminAuditLog.create({ data: { actorUserId: req.user.id, action, resourceType, resourceId, details, ipAddress: req.ip?.slice(0, 45) } })
}

router.post('/auth/login', adminLoginLimiter, assertSameOrigin, async (req, res, next) => {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) return res.status(503).json({ error: sessionSetupError() })
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!email || !password || password.length > 200) return res.status(400).json({ error: 'Enter your administrator email and password.' })
  try {
    const user = await prisma.user.findUnique({ where: { email }, include: { roles: { include: { role: true } } } })
    if (!user?.passwordHash || !await bcrypt.compare(password, user.passwordHash) || !user.roles.some(item => item.role.name === 'ADMIN')) return res.status(401).json({ error: 'The email or password is incorrect, or this account is not an administrator.' })
    const token = await createSession(user, 'Admin')
    setSessionCookie(res, token)
    res.json({ authenticated: true, user: { id: user.id, name: user.displayName || user.name, googleName: user.googleName || null, displayName: user.displayName || user.name, username: user.username || null, email: user.email, picture: user.picture, phone: user.phone, accountType: 'Admin' } })
  } catch (error) { next(error) }
})

router.get('/session', requireAdmin, (req, res) => {
  res.json({ authenticated: true, user: { id: req.user.id, name: req.user.displayName || req.user.name, googleName: req.user.googleName || null, displayName: req.user.displayName || req.user.name, username: req.user.username || null, email: req.user.email, accountType: 'Admin' } })
})

router.get('/stats', requireAdmin, async (_req, res, next) => {
  try {
    const [totalApps, activeApps, totalDepartments, activeDepartments, recentlyAdded] = await Promise.all([
      prisma.app.count(), prisma.app.count({ where: { enabled: true } }),
      prisma.department.count(), prisma.department.count({ where: { enabled: true } }),
      prisma.app.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: { ...appInclude, departments: { include: { department: true } } } }),
    ])
    res.json({ totalApps, activeApps, inactiveApps: totalApps - activeApps, totalDepartments, activeDepartments, recentlyAdded: recentlyAdded.map(app => ({ ...serializeApp(app), departmentNames: app.departments.map(item => item.department.name) })) })
  } catch (error) { next(error) }
})

router.get('/apps', requireAdmin, async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const apps = await prisma.app.findMany({
      where: q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }] } : undefined,
      include: appInclude, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    })
    res.json(apps.map(serializeApp))
  } catch (error) { next(error) }
})

async function persistApp(req, res, next, existingId = null) {
  try {
    const record = parseRecord(req)
    const id = existingId || validateSlug(record.id)
    if (existingId && record.id && record.id !== existingId) fail(400, 'App IDs cannot be changed.')
    const logo = req.file ? await saveLogo(req.file) : undefined
    const data = appData({ ...record, id }, logo)
    const result = await prisma.$transaction(async tx => {
      const departments = await tx.department.findMany({ where: { id: { in: data.departmentIds } }, select: { id: true } })
      if (departments.length !== data.departmentIds.length) fail(400, 'One or more assigned departments do not exist.')
      const values = { name: data.name, description: data.description, webAvailability: data.webAvailability, enabled: data.enabled, featured: data.featured, sortOrder: data.sortOrder }
      const app = existingId
        ? await tx.app.update({ where: { id: existingId }, data: { ...values, ...(logo !== undefined ? { logoUrl: logo } : data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}), links: { deleteMany: {}, create: data.links }, departments: { deleteMany: {}, create: data.departmentIds.map(departmentId => ({ department: { connect: { id: departmentId } } })) } }, include: appInclude })
        : await tx.app.create({ data: { id: data.id, ...values, logoUrl: data.logoUrl, links: { create: data.links }, departments: { create: data.departmentIds.map(departmentId => ({ department: { connect: { id: departmentId } } })) } }, include: appInclude })
      await writeAudit(tx, req, existingId ? 'APP_UPDATED' : 'APP_CREATED', 'APP', app.id, { name: app.name, departmentIds: data.departmentIds, enabled: app.enabled, featured: app.featured, logoUpdated: logo !== undefined })
      return app
    })
    res.status(existingId ? 200 : 201).json(serializeApp(result))
  } catch (error) { next(error) }
}

router.post('/apps', requireAdmin, upload.single('logo'), (req, res, next) => persistApp(req, res, next))
router.put('/apps/:id', requireAdmin, upload.single('logo'), (req, res, next) => persistApp(req, res, next, req.params.id))
router.delete('/apps/:id', requireAdmin, async (req, res, next) => {
  try {
    const app = await prisma.app.findUnique({ where: { id: req.params.id }, select: { id: true, name: true } })
    if (!app) return res.status(404).json({ error: 'App not found.' })
    await prisma.$transaction(async tx => {
      await writeAudit(tx, req, 'APP_DELETED', 'APP', app.id, { name: app.name })
      await tx.app.delete({ where: { id: app.id } })
    })
    res.status(204).end()
  } catch (error) { next(error) }
})

router.get('/departments', requireAdmin, async (_req, res, next) => {
  try {
    const list = await prisma.department.findMany({
      orderBy: { displayOrder: 'asc' },
      include: { apps: { include: { app: { select: { id: true } } } } },
    })
    res.json(list.map(department => ({ ...serializeDepartment(department), appCount: department.apps.length })))
  }
  catch (error) { next(error) }
})
async function persistDepartment(req, res, next, existingId = null) {
  try {
    const value = departmentData({ ...req.body, id: existingId || req.body?.id })
    if (existingId && req.body?.id && req.body.id !== existingId) fail(400, 'Department IDs cannot be changed.')
    const { id, ...data } = value
    const result = await prisma.$transaction(async tx => {
      const department = existingId
        ? await tx.department.update({ where: { id: existingId }, data, include: { _count: { select: { apps: true } } } })
        : await tx.department.create({ data: { id, ...data }, include: { _count: { select: { apps: true } } } })
      await writeAudit(tx, req, existingId ? 'DEPARTMENT_UPDATED' : 'DEPARTMENT_CREATED', 'DEPARTMENT', department.id, { name: department.name, enabled: department.enabled, displayOrder: department.displayOrder })
      return department
    })
    res.status(existingId ? 200 : 201).json({ ...serializeDepartment(result), appCount: result._count.apps })
  } catch (error) { next(error) }
}
router.post('/departments', requireAdmin, (req, res, next) => persistDepartment(req, res, next))
router.put('/departments/:id', requireAdmin, (req, res, next) => persistDepartment(req, res, next, req.params.id))
router.patch('/departments/order', requireAdmin, async (req, res, next) => {
  const ids = req.body?.departmentIds
  if (!Array.isArray(ids) || ids.length > 100 || ids.some(id => typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 100) || new Set(ids).size !== ids.length) {
    return res.status(400).json({ error: 'Provide a unique ordered list of valid department IDs.' })
  }
  try {
    await prisma.$transaction(async tx => {
      const found = await tx.department.findMany({ where: { id: { in: ids } }, select: { id: true } })
      if (found.length !== ids.length) fail(400, 'One or more departments do not exist.')
      await Promise.all(ids.map((id, index) => tx.department.update({ where: { id }, data: { displayOrder: index + 1 } })))
      await writeAudit(tx, req, 'DEPARTMENTS_REORDERED', 'DEPARTMENT', null, { departmentIds: ids })
    })
    res.json({ updated: true })
  } catch (error) { next(error) }
})

router.get('/audit', requireAdmin, async (req, res, next) => {
  try {
    const logs = await prisma.adminAuditLog.findMany({ take: 100, orderBy: { createdAt: 'desc' }, include: { actor: { select: { id: true, email: true, name: true } } } })
    res.json(logs)
  } catch (error) { next(error) }
})

router.use((error, _req, res, next) => {
  if (error instanceof multer.MulterError) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Logo files must be 2 MB or smaller.' : 'Logo upload was rejected.' })
  if (error.code === 'P2002') return res.status(409).json({ error: 'A record with that unique ID or value already exists.' })
  if (error.code === 'P2025') return res.status(404).json({ error: 'The requested record was not found.' })
  if (error.status) return res.status(error.status).json({ error: error.message })
  next(error)
})

export default router
