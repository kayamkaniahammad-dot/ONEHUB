export function activateGuestSession(setUser, getStorage = () => globalThis.sessionStorage) {
  try { getStorage()?.setItem('onehub:guest', '1') } catch { /* Guest browsing still works for this page load. */ }
  setUser({ id: 'guest', name: 'Guest User', accountType: 'Guest', email: null, phone: null, picture: null })
}
