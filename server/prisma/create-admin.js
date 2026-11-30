import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { prisma } from '../src/lib/prisma.js'

const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD
const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'ONEHUB Administrator'

if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 14) {
  console.error('Set ADMIN_BOOTSTRAP_EMAIL and a unique ADMIN_BOOTSTRAP_PASSWORD (at least 14 characters) in the environment, then rerun npm run admin:create.')
  process.exit(1)
}

try {
  const passwordHash = await bcrypt.hash(password, 12)
  const role = await prisma.role.upsert({ where: { name: 'ADMIN' }, create: { name: 'ADMIN' }, update: {} })
  const user = await prisma.user.upsert({ where: { email }, create: { email, name, displayName: name, passwordHash }, update: { name, passwordHash } })
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, create: { userId: user.id, roleId: role.id }, update: {} })
  console.log(`Administrator account ready for ${email}. No password was printed.`)
} catch (error) {
  console.error('Administrator account setup failed:', error.message)
  process.exitCode = 1
} finally { await prisma.$disconnect() }
