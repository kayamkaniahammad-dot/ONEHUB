async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Authentication request failed (${response.status}).`)
  return data
}

export const getAuthConfig = () => request('/api/auth/config')
export const getAuthSession = () => request('/api/auth/session')
export const signInWithGoogle = credential => request('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) })
export const updateMyProfile = updates => request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(updates) })
export const signOut = () => request('/api/auth/logout', { method: 'POST' })
