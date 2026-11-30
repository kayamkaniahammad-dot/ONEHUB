import 'dotenv/config'
import { prisma } from '../src/lib/prisma.js'
import { apps, departments } from '../../client/src/data/catalog.js'

const departmentIconKeys = {
  communication: 'MessageCircle', 'social-media': 'Users', 'shopping-ecommerce': 'ShoppingBag',
  'food-dining': 'Utensils', 'grocery-essentials': 'ShoppingBasket', 'travel-transportation': 'Plane',
  'entertainment-streaming': 'Clapperboard', 'education-learning': 'GraduationCap',
  'jobs-careers': 'BriefcaseBusiness', 'healthcare-fitness': 'HeartPulse', 'ai-technology': 'Sparkles',
}

try {
  await prisma.$transaction(async tx => {
    await tx.role.upsert({ where: { name: 'MEMBER' }, create: { name: 'MEMBER' }, update: {} })
    await tx.role.upsert({ where: { name: 'ADMIN' }, create: { name: 'ADMIN' }, update: {} })
    for (let index = 0; index < departments.length; index += 1) {
      const item = departments[index]
      await tx.department.upsert({
        where: { id: item.id },
        create: { id: item.id, name: item.name, description: item.description, iconKey: departmentIconKeys[item.id], color: item.color, enabled: true, displayOrder: index + 1 },
        update: { name: item.name, description: item.description, iconKey: departmentIconKeys[item.id], color: item.color, enabled: true, displayOrder: index + 1 },
      })
    }
    for (let index = 0; index < apps.length; index += 1) {
      const item = apps[index]
      const common = { name: item.name, description: item.description, logoUrl: item.logo || null, webAvailability: item.webAvailability || null, enabled: true, featured: Boolean(item.featured), sortOrder: index + 1 }
      await tx.app.upsert({ where: { id: item.id }, create: { id: item.id, ...common }, update: common })
      await tx.appLink.deleteMany({ where: { appId: item.id } })
      const links = [
        { appId: item.id, type: 'WEBSITE', url: item.websiteUrl, label: 'Official website' },
        ...(item.androidUrl ? [{ appId: item.id, type: 'ANDROID', url: item.androidUrl, label: 'Android app' }] : []),
        ...(item.iosUrl ? [{ appId: item.id, type: 'IOS', url: item.iosUrl, label: 'iOS app' }] : []),
      ]
      await tx.appLink.createMany({ data: links })
      await tx.appDepartment.deleteMany({ where: { appId: item.id } })
      await tx.appDepartment.createMany({ data: item.departmentIds.map(departmentId => ({ appId: item.id, departmentId })) })
    }
  })
  console.log(`Seeded ${departments.length} departments and ${apps.length} unique apps.`)
} catch (error) {
  console.error('Catalogue seed failed:', error.message)
  process.exitCode = 1
} finally { await prisma.$disconnect() }
