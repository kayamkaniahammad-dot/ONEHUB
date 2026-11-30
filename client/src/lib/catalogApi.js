async function request(path, options = {}) {
  const response = await fetch(path, { credentials: 'include', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `ONEHUB request failed (${response.status}).`)
  return data
}

export const getPublicApps = () => request('/api/catalog/apps')
export const getPublicDepartments = () => request('/api/catalog/departments')
export const getMyFavourites = () => request('/api/me/favourites')
export const setMyFavourite = (appId, favourite) => request(`/api/me/favourites/${encodeURIComponent(appId)}`, { method: 'PUT', body: JSON.stringify({ favourite }) })
export const getMyRecentApps = () => request('/api/me/recent')
export const recordMyRecentApp = appId => request(`/api/me/recent/${encodeURIComponent(appId)}`, { method: 'POST', body: '{}' })
