import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { activateGuestSession } from '../src/lib/guestSession.js'

test('guest entry creates a guest account and remembers guest browsing in this tab', () => {
  const values = new Map()
  let user
  activateGuestSession(value => { user = value }, () => ({ setItem: (key, value) => values.set(key, value) }))
  assert.equal(values.get('onehub:guest'), '1')
  assert.deepEqual(user, { id: 'guest', name: 'Guest User', accountType: 'Guest', email: null, phone: null, picture: null })
})

test('guest entry remains available when browser session storage is blocked', () => {
  let user
  activateGuestSession(value => { user = value }, () => { throw new Error('storage disabled') })
  assert.equal(user.accountType, 'Guest')
})

test('the welcome screen offers Google and guest access only', () => {
  const source = readFileSync(new URL('../src/components/WelcomeScreen.jsx', import.meta.url), 'utf8')
  const options = source.match(/<div className="welcome-choices">([\s\S]*?)<\/div>/)?.[1] || ''
  assert.deepEqual([...options.matchAll(/>(Continue with Google|Continue as Guest)</g)].map(match => match[1]), ['Continue with Google', 'Continue as Guest'])
  assert.doesNotMatch(options, /mobile|otp|twilio|sms/i)
})
