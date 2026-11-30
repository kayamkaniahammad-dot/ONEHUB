import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { assertSameOrigin } from '../src/middleware/security.js'

const previousOrigin = process.env.WEB_ORIGIN
const previousNodeEnv = process.env.NODE_ENV

afterEach(() => {
  if (previousOrigin === undefined) delete process.env.WEB_ORIGIN
  else process.env.WEB_ORIGIN = previousOrigin
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previousNodeEnv
})

function checkOrigin(origin) {
  const req = { get: name => name.toLowerCase() === 'origin' ? origin : undefined }
  const result = { statusCode: 200, body: null }
  const res = {
    status(code) { result.statusCode = code; return this },
    json(body) { result.body = body; return this },
  }
  let continued = false
  assertSameOrigin(req, res, () => { continued = true })
  return { ...result, continued }
}

test('same-origin write check accepts each explicitly configured origin', () => {
  process.env.NODE_ENV = 'test'
  process.env.WEB_ORIGIN = 'http://127.0.0.1:5173,http://localhost:5173'
  assert.equal(checkOrigin('http://127.0.0.1:5173').continued, true)
  assert.equal(checkOrigin('http://localhost:5173').continued, true)
})

test('same-origin write check rejects origins outside the configured allowlist', () => {
  process.env.NODE_ENV = 'test'
  process.env.WEB_ORIGIN = 'http://127.0.0.1:5173,http://localhost:5173'
  const rejected = checkOrigin('http://127.0.0.1:5174')
  assert.equal(rejected.continued, false)
  assert.equal(rejected.statusCode, 403)
  assert.match(rejected.body.error, /origin is not allowed/i)
})

test('production writes without an Origin header are rejected', () => {
  process.env.NODE_ENV = 'production'
  delete process.env.WEB_ORIGIN
  const rejected = checkOrigin(undefined)
  assert.equal(rejected.continued, false)
  assert.equal(rejected.statusCode, 403)
})
