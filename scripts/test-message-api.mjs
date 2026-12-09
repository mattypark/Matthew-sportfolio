// Tests the message handler behind the say-hello box. No test runner and no
// new dependencies — `node scripts/test-message-api.mjs`, exits non-zero on
// failure.
//
// Nothing real is contacted: global.fetch is swapped for a stub that records
// what would have gone to the Apps Script relay.

import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

let failed = 0
const check = (name, got, want) => {
  const ok = got === want
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : ` — got ${got}, want ${want}`}`)
}

// Minimal stand-in for Vercel's response object.
function makeRes() {
  const r = { code: 0, payload: null, headers: {} }
  r.setHeader = (k, v) => { r.headers[k] = v }
  r.status = (c) => { r.code = c; return r }
  r.json = (p) => { r.payload = p; return r }
  return r
}

const { default: message } = await import(path.join(ROOT, 'api/message.js'))
const { MIN_ELAPSED_MS } = await import(path.join(ROOT, 'api/_message-rules.js'))

const realFetch = global.fetch
let relayed = []
let relayWorks = true
global.fetch = async (_url, init) => {
  relayed.push(JSON.parse(init.body))
  return { ok: relayWorks, status: relayWorks ? 200 : 500, text: async () => JSON.stringify({ success: relayWorks }) }
}

const good = {
  name: 'Dana Reyes',
  email: 'dana@reyes.studio',
  message: 'Want to talk about Nudgy?',
  website: '',
  elapsed: MIN_ELAPSED_MS + 4000,
}

const post = async (body) => {
  relayed = []
  const res = makeRes()
  await message({ method: 'POST', body }, res)
  return res
}

console.log('api/message.js')

let res = makeRes()
await message({ method: 'GET' }, res)
check('rejects GET', res.code, 405)

res = await post({ ...good, name: '' })
check('400s without a name', res.code, 400)
check('writes nothing without a name', relayed.length, 0)

res = await post({ ...good, message: '   ' })
check('400s on an empty message', res.code, 400)

res = await post({ ...good, email: 'dana@reyes' })
check('400s on a malformed email', res.code, 400)
check('says which', res.payload.error, 'invalid email')

res = await post({ ...good, website: 'https://spam.example' })
check('a filled honeypot gets a 200', res.code, 200)
check('and is written nowhere', relayed.length, 0)

res = await post({ ...good, elapsed: 400 })
check('a too-fast post gets a 200', res.code, 200)
check('and is written nowhere', relayed.length, 0)

res = await post({ ...good, elapsed: undefined })
check('a post with no timing is written nowhere', relayed.length, 0)

res = await post(good)
check('a good message gets a 200', res.code, 200)
check('and is relayed once', relayed.length, 1)
check('as a message row', relayed[0]?.type, 'message')
check('with the name', relayed[0]?.name, 'Dana Reyes')
check('with the email', relayed[0]?.email, 'dana@reyes.studio')
check('with the message as written', relayed[0]?.message, 'Want to talk about Nudgy?')
check('without the honeypot or the timing', 'website' in relayed[0] || 'elapsed' in relayed[0], false)

res = await post({ ...good, topic: 'Nudgy' })
check('a topic leads the message cell', relayed[0]?.message, '[Nudgy] Want to talk about Nudgy?')

res = await post({ ...good, topic: 'x'.repeat(200) })
check('a long topic is cut to 40 characters', relayed[0]?.message.indexOf(']'), 41)

res = await post(JSON.stringify(good))
check('a string body is parsed', relayed.length, 1)

relayWorks = false
const realError = console.error
console.error = () => {}
res = await post(good)
console.error = realError
check('502s when the sheet relay fails', res.code, 502)

global.fetch = realFetch
console.log(failed ? `\n${failed} failed.` : '\nall passed.')
process.exit(failed ? 1 : 0)
