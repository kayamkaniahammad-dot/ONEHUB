async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...options.headers },
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) { const error = new Error(data.error || `Admin request failed (${response.status}).`); error.status = response.status; throw error }
  return data
}
const json = data => ({ method: 'POST', body: JSON.stringify(data) })
const encodeApp = (app, logoFile) => {
  const { logoFile: _file, ...record } = app
  const body = new FormData()
  body.set('record', JSON.stringify(record))
  if (logoFile) body.set('logo', logoFile)
  return body
}

export const adminLogin = (email, password) => request('/api/admin/auth/login', json({ email, password }))
export const getAdminSession = () => request('/api/admin/session')
export const getAdminStats = () => request('/api/admin/stats')
export const getAdminApps = () => request('/api/admin/apps')
export const getAdminDepartments = () => request('/api/admin/departments')
export const createAdminApp = (app, logoFile) => request('/api/admin/apps', { method: 'POST', body: encodeApp(app, logoFile) })
export const updateAdminApp = (app, logoFile) => request(`/api/admin/apps/${encodeURIComponent(app.id)}`, { method: 'PUT', body: encodeApp(app, logoFile) })
export const deleteAdminApp = id => request(`/api/admin/apps/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const createAdminDepartment = department => request('/api/admin/departments', json(department))
export const updateAdminDepartment = department => request(`/api/admin/departments/${encodeURIComponent(department.id)}`, { method: 'PUT', body: JSON.stringify(department) })
export const reorderAdminDepartments = departmentIds => request('/api/admin/departments/order', { method: 'PATCH', body: JSON.stringify({ departmentIds }) })
