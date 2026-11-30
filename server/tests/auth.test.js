import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { SignJWT } from 'jose'

process.env.SESSION_SECRET = 'test-only-session-secret-that-is-at-least-32-characters'
process.env.NODE_ENV = 'test'

const [{ createAuthRouter }, session, { requireAdmin }] = await Promise.all([
  import('../src/routes/auth.js'),
  import('../src/lib/session.js'),
  import('../src/middleware/auth.js'),
])

function createMemoryDb(existingUsers = []) {
  const users = new Map(existingUsers.map(user => [user.id, { phone: null, picture: null, displayName: user.name, googleName: null, username: null, ...user }]))
  const identities = new Map()
  let nextId = 1
  const db = {
    user: {
      findUnique: async ({ where }) => [...users.values()].find(user => where.id ? user.id === where.id : where.username ? user.username === where.username : user.email === where.email) || null,
      create: async ({ data }) => {
        const user = { id: `google-user-${nextId++}`, phone: null, passwordHash: null, username: null, googleName: null, ...data, roles: [] }
        users.set(user.id, user)
        return user
      },
      update: async ({ where, data }) => {
        const user = { ...users.get(where.id), ...data }
        users.set(user.id, user)
        return user
      },
    },
    userIdentity: {
      findUnique: async ({ where }) => {
        const key = `${where.provider_providerSubject.provider}:${where.provider_providerSubject.providerSubject}`
        const identity = identities.get(key)
        return identity ? { ...identity, user: users.get(identity.userId) } : null
      },
      create: async ({ data }) => {
        const key = `${data.provider}:${data.providerSubject}`
        if (identities.has(key)) throw Object.assign(new Error('duplicate identity'), { code: 'P2002' })
        const identity = { id: `identity-${nextId++}`, ...data }
        identities.set(key, identity)
        return identity
      },
    },
  }
  return { db, users, identities }
}

function requestRoute(router, method, path, { body = {}, cookies = {}, headers = {} } = {}) {
  const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods[method.toLowerCase()])?.route
  assert.ok(route, `Missing route ${method} ${path}`)
  const handlers = route.stack.map(layer => layer.handle)
  const req = { method, path, url: path, originalUrl: path, baseUrl: '', params: {}, query: {}, body, cookies, headers, get: key => headers[key.toLowerCase()] }
  const result = { statusCode: 200, cookies: {} }
  let finish
  const res = {
    status(code) { result.statusCode = code; return this },
    json(payload) { result.body = payload; return finish() },
    end() { return finish() },
    cookie(name, value, options) { result.cookies[name] = { value, options }; return this },
    clearCookie(name, options) { result.clearedCookie = { name, options }; return this },
  }
  return new Promise((resolve, reject) => {
    let complete = false
    finish = () => { if (!complete) { complete = true; resolve(result) }; return res }
    function run(index) {
      if (index >= handlers.length) return finish()
      const next = error => error ? reject(error) : run(index + 1)
      try { Promise.resolve(handlers[index](req, res, next)).catch(reject) } catch (error) { reject(error) }
    }
    run(0)
  })
}

function createRouter(db, verifyIdToken = async () => ({ getPayload: () => ({ sub: 'google-subject', email: 'member@example.test', email_verified: true, name: 'Google Member', picture: 'https://example.test/avatar.png' }) }), googleLoginLimiter = (_req, _res, next) => next()) {
  return createAuthRouter({ db, googleClientId: 'test-google-client-id', googleClient: { verifyIdToken }, googleLoginLimiter })
}

test('Google login verifies the ID token, creates a member, and issues a session', async () => {
  const memory = createMemoryDb()
  const calls = []
  const router = createRouter(memory.db, async options => {
    calls.push(options)
    return { getPayload: () => ({ sub: 'google-123', email: 'MEMBER@example.test', email_verified: true, name: 'Google Member', picture: 'https://example.test/avatar.png' }) }
  })
  const response = await requestRoute(router, 'POST', '/google', { body: { credential: 'signed-google-id-token' } })
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.authenticated, true)
  assert.equal(response.body.user.email, 'member@example.test')
  assert.equal(response.body.user.accountType, 'Google')
  assert.deepEqual(calls, [{ idToken: 'signed-google-id-token', audience: 'test-google-client-id' }])
  assert.equal(memory.users.size, 1)
  assert.equal(memory.identities.size, 1)
  assert.deepEqual([...memory.users.values()][0].roles, [])
  assert.equal(response.cookies[session.sessionCookieName].options.httpOnly, true)
  assert.equal(response.cookies[session.sessionCookieName].options.sameSite, 'lax')
  const cookie = response.cookies[session.sessionCookieName].value
  const currentSession = await requestRoute(router, 'GET', '/session', { cookies: { [session.sessionCookieName]: cookie } })
  assert.equal(currentSession.body.authenticated, true)
})

test('Google login links an existing verified-email account without changing its privileges', async () => {
  const original = { id: 'existing-admin', email: 'member@example.test', name: 'Existing Admin', phone: '+10000000000', passwordHash: 'existing-hash', roles: ['ADMIN'] }
  const memory = createMemoryDb([original])
  const response = await requestRoute(createRouter(memory.db), 'POST', '/google', { body: { credential: 'valid-token' } })
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.user.id, 'existing-admin')
  assert.equal(memory.users.size, 1)
  assert.equal(memory.identities.size, 1)
  assert.equal(memory.users.get('existing-admin').passwordHash, 'existing-hash')
  assert.deepEqual(memory.users.get('existing-admin').roles, ['ADMIN'])
})

test('repeated Google sign-ins refresh Google name without replacing the ONEHUB display name', async () => {
  const memory = createMemoryDb()
  const router = createRouter(memory.db, async ({ idToken }) => ({ getPayload: () => ({ sub: 'stable-google-subject', email: 'member@example.test', email_verified: true, name: idToken === 'first-token' ? 'Original Google Name' : 'Updated Google Name' }) }))
  const first = await requestRoute(router, 'POST', '/google', { body: { credential: 'first-token' } })
  const user = [...memory.users.values()][0]
  await memory.db.user.update({ where: { id: user.id }, data: { displayName: 'Custom ONEHUB Name', username: 'custom.user' } })
  const second = await requestRoute(router, 'POST', '/google', { body: { credential: 'second-token' } })
  assert.equal(second.body.user.displayName, 'Custom ONEHUB Name')
  assert.equal(second.body.user.name, 'Custom ONEHUB Name')
  assert.equal(second.body.user.googleName, 'Updated Google Name')
  assert.equal(second.body.user.username, 'custom.user')
  assert.equal(first.body.user.googleName, 'Original Google Name')
})

test('authenticated profile updates keep display name and username independent and reject duplicates', async () => {
  const memory = createMemoryDb()
  const router = createRouter(memory.db)
  const login = await requestRoute(router, 'POST', '/google', { body: { credential: 'valid-token' } })
  const user = login.body.user
  const cookies = { [session.sessionCookieName]: login.cookies[session.sessionCookieName].value }
  const display = await requestRoute(router, 'PATCH', '/profile', { cookies, body: { displayName: 'My ONEHUB Name' } })
  assert.equal(display.statusCode, 200)
  assert.equal(display.body.user.displayName, 'My ONEHUB Name')
  assert.equal(display.body.user.googleName, 'Google Member')
  const handle = await requestRoute(router, 'PATCH', '/profile', { cookies, body: { username: 'My.Handle' } })
  assert.equal(handle.statusCode, 200)
  assert.equal(handle.body.user.displayName, 'My ONEHUB Name')
  assert.equal(handle.body.user.username, 'my.handle')
  memory.users.set('another-user', { id: 'another-user', email: 'other@example.test', username: 'taken.name', displayName: 'Other', googleName: null })
  const duplicate = await requestRoute(router, 'PATCH', '/profile', { cookies, body: { username: 'taken.name' } })
  assert.equal(duplicate.statusCode, 409)
  assert.match(duplicate.body.error, /already in use/)
  assert.equal(memory.users.get(user.id).username, 'my.handle')
})

test('Google login rejects invalid tokens and unverified email without creating users', async () => {
  const memory = createMemoryDb()
  const router = createRouter(memory.db, async () => ({ getPayload: () => ({ sub: 'unverified', email: 'person@example.test', email_verified: false }) }))
  const response = await requestRoute(router, 'POST', '/google', { body: { credential: 'bad-token' } })
  assert.equal(response.statusCode, 401)
  assert.equal(memory.users.size, 0)
  assert.equal(memory.identities.size, 0)
})

test('the Google OAuth client rejects a malformed ID token', async () => {
  const { OAuth2Client } = await import('google-auth-library')
  const router = createAuthRouter({ db: createMemoryDb().db, googleClientId: 'test-google-client-id', googleClient: new OAuth2Client('test-google-client-id'), googleLoginLimiter: (_req, _res, next) => next() })
  const response = await requestRoute(router, 'POST', '/google', { body: { credential: 'not-a-google-id-token' } })
  assert.equal(response.statusCode, 401)
})

test('auth configuration reports Google readiness only and rejects an empty credential', async () => {
  const router = createRouter(createMemoryDb().db)
  const config = await requestRoute(router, 'GET', '/config')
  assert.deepEqual(config.body, { apiAvailable: true, sessionEnabled: true, googleEnabled: true, googleClientId: 'test-google-client-id' })
  assert.equal(router.stack.some(layer => /otp|mobile/i.test(layer.route?.path || '')), false)
  const empty = await requestRoute(router, 'POST', '/google', { body: { credential: '' } })
  assert.equal(empty.statusCode, 400)
})

test('only Google credential submissions consume the Google login limiter', async () => {
  let limitedRequests = 0
  const limiter = (_req, _res, next) => { limitedRequests += 1; next() }
  const router = createRouter(createMemoryDb().db, undefined, limiter)
  await requestRoute(router, 'GET', '/config')
  await requestRoute(router, 'GET', '/session')
  await requestRoute(router, 'POST', '/logout')
  assert.equal(limitedRequests, 0)
  await requestRoute(router, 'POST', '/google', { body: { credential: 'test-token' } })
  assert.equal(limitedRequests, 1)
})

test('logout clears the HttpOnly session cookie', async () => {
  const response = await requestRoute(createRouter(createMemoryDb().db), 'POST', '/logout')
  assert.equal(response.statusCode, 204)
  assert.equal(response.clearedCookie.name, session.sessionCookieName)
  assert.equal(response.clearedCookie.options.httpOnly, true)
  assert.equal(response.clearedCookie.options.sameSite, 'lax')
})

test('expired session tokens are rejected and cleared', async () => {
  const router = createRouter(createMemoryDb().db)
  const expired = await new SignJWT({ accountType: 'Google' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuer('onehub').setAudience('onehub-web')
    .setSubject('expired-user').setIssuedAt(Math.floor(Date.now() / 1000) - 60)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 1).sign(session.sessionSecret)
  assert.equal(await session.verifySession(expired), null)
  const response = await requestRoute(router, 'GET', '/session', { cookies: { [session.sessionCookieName]: expired } })
  assert.equal(response.body.authenticated, false)
  assert.equal(response.clearedCookie.name, session.sessionCookieName)
})

test('administrator authorization requires the existing ADMIN role', () => {
  function response() {
    return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(payload) { this.body = payload; return this } }
  }
  const call = user => {
    const res = response()
    let advanced = false
    requireAdmin({ user, roles: user?.roles }, res, () => { advanced = true })
    return { res, advanced }
  }
  assert.equal(call(null).res.statusCode, 401)
  assert.equal(call({ id: 'member', roles: ['MEMBER'] }).res.statusCode, 403)
  assert.equal(call({ id: 'admin', roles: ['ADMIN'] }).advanced, true)
})

test('session helper configures HttpOnly, SameSite, path, and seven-day expiry', () => {
  let cookieOptions
  session.setSessionCookie({ cookie: (_name, _value, options) => { cookieOptions = options } }, 'test-token')
  assert.equal(cookieOptions.httpOnly, true)
  assert.equal(cookieOptions.sameSite, 'lax')
  assert.equal(cookieOptions.path, '/')
  assert.equal(cookieOptions.maxAge, 7 * 24 * 60 * 60 * 1000)
  process.env.NODE_ENV = 'production'
  session.setSessionCookie({ cookie: (_name, _value, options) => { cookieOptions = options } }, 'test-token')
  assert.equal(cookieOptions.secure, true)
  process.env.NODE_ENV = 'test'
  let clearedOptions
  session.clearSessionCookie({ clearCookie: (_name, options) => { clearedOptions = options } })
  assert.equal(clearedOptions.httpOnly, true)
  assert.equal(clearedOptions.sameSite, 'lax')
})

after(() => { delete process.env.SESSION_SECRET })
