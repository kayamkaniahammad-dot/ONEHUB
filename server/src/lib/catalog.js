export function serializeDepartment(department) {
  return {
    id: department.id,
    name: department.name,
    description: department.description,
    iconName: department.iconKey,
    color: department.color,
    active: department.enabled,
    sortOrder: department.displayOrder,
  }
}

export function serializeApp(app) {
  const links = app.links || []
  const getLink = type => links.find(link => link.type === type)?.url || ''
  return {
    id: app.id,
    name: app.name,
    description: app.description,
    logo: app.logoUrl || '',
    websiteUrl: getLink('WEBSITE'),
    androidUrl: getLink('ANDROID'),
    iosUrl: getLink('IOS'),
    webAvailability: app.webAvailability || '',
    departmentIds: (app.departments || []).map(item => item.departmentId),
    active: app.enabled,
    featured: app.featured,
    sortOrder: app.sortOrder,
    addedAt: app.createdAt?.toISOString?.() || null,
    updatedAt: app.updatedAt?.toISOString?.() || null,
  }
}

export const appInclude = {
  links: true,
  departments: { select: { departmentId: true } },
}
