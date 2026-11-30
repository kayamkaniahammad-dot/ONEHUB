import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { fileURLToPath } from 'node:url'
import { prisma } from './lib/prisma.js'
import authRouter from './routes/auth.js'
import catalogRouter from './routes/catalog.js'
import activityRouter from './routes/activity.js'
import adminRouter from './routes/admin.js'
import { optionalUser } from './middleware/auth.js'

const app = express()
const port = Number(process.env.PORT || 3001)
const host = '127.0.0.1'

app.disable('x-powered-by')
app.set('trust proxy', false)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", 'https://accounts.google.com'],
      'frame-src': ['https://accounts.google.com'],
      'connect-src': ["'self'", 'https://accounts.google.com'],
      'img-src': ["'self'", 'data:', 'https:'],
    },
  },
}))
app.use(express.json({ limit: '64kb' }))
app.use(cookieParser())

const uploadDirectory = fileURLToPath(new URL('../uploads/', import.meta.url))

app.get('/api/health', async (_req, res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'unavailable', database: 'disconnected' }) }
})
app.use('/api/auth', authRouter)
app.use('/api/catalog', catalogRouter)
app.use('/api/me', optionalUser, activityRouter)
app.use('/api/admin', optionalUser, adminRouter)
app.use('/api/uploads', express.static(uploadDirectory, { fallthrough: false, maxAge: '7d', immutable: true, dotfiles: 'deny', index: false, setHeaders(res) { res.setHeader('X-Content-Type-Options', 'nosniff') } }))

app.use((error, _req, res, _next) => {
  if (error.code === 'P2002') return res.status(409).json({ error: 'A record with that unique value already exists.' })
  if (error.code === 'P2025') return res.status(404).json({ error: 'The requested record was not found.' })
  if (error.status) return res.status(error.status).json({ error: error.message })
  if (process.env.NODE_ENV !== 'production') console.error('ONEHUB API error:', error)
  res.status(500).json({ error: 'The ONEHUB API could not complete that request.' })
})

app.listen(port, host, () => console.log(`ONEHUB API listening on http://${host}:${port}`))

export default app
