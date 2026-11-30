import assert from 'node:assert/strict'
import { test } from 'node:test'
import adminRouter from '../src/routes/admin.js'

function sendDepartmentOrder(departmentIds) {
  const route = adminRouter.stack.find(layer => layer.route?.path === '/departments/order' && layer.route.methods.patch)?.route
  assert.ok(route, 'Missing PATCH /departments/order route')
  const handler = route.stack.at(-1).handle
  const result = { statusCode: 200, body: null }
  const req = { body: { departmentIds }, user: { id: 'admin' }, roles: ['ADMIN'] }
  const res = {
    status(code) { result.statusCode = code; return this },
    json(body) { result.body = body; return this },
  }
  return Promise.resolve(handler(req, res, error => { throw error })).then(() => result)
}

test('department reorder rejects malformed identifiers before database access', async () => {
  const malformed = await sendDepartmentOrder(['communication', 42])
  assert.equal(malformed.statusCode, 400)
  assert.match(malformed.body.error, /valid department IDs/)
})

test('department reorder rejects duplicate identifiers before database access', async () => {
  const duplicate = await sendDepartmentOrder(['communication', 'communication'])
  assert.equal(duplicate.statusCode, 400)
  assert.match(duplicate.body.error, /unique ordered list/)
})
