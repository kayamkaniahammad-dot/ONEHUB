import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { updateMyProfile } from '../src/lib/authApi.js'

const originalFetch = globalThis.fetch

afterEach(() => { globalThis.fetch = originalFetch })

test('display name and username saves use the authenticated profile endpoint', async () => {
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return new Response(JSON.stringify({ user: { displayName: 'ONEHUB name', username: 'hub.user' } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  await updateMyProfile({ displayName: 'ONEHUB name' })
  await updateMyProfile({ username: 'hub.user' })

  assert.deepEqual(calls.map(({ url }) => url), ['/api/auth/profile', '/api/auth/profile'])
  assert.deepEqual(calls.map(({ options }) => options.method), ['PATCH', 'PATCH'])
  assert.deepEqual(calls.map(({ options }) => JSON.parse(options.body)), [
    { displayName: 'ONEHUB name' },
    { username: 'hub.user' },
  ])
  assert.ok(calls.every(({ options }) => options.credentials === 'include'))
})

test('username conflict returned by the backend is shown as a clear error', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'That username is already in use.' }), { status: 409, headers: { 'Content-Type': 'application/json' } })
  await assert.rejects(updateMyProfile({ username: 'taken.name' }), /already in use/)
})
