// What a message has to look like before it is relayed to the sheet.
// (Vercel ignores files in api/ that start with an underscore, so this is a
// helper module, not a route.)
//
// Kept apart from the handler so the same checks run in three places: the real
// function (api/message.js), the local stand-in in vite.config.js, and
// scripts/test-message-api.mjs.

import { clean, EMAIL_RE } from './_relay.js'

// The say-hello box asks three things one after another. A person takes longer
// than this to answer them; a script that posts straight away does not.
export const MIN_ELAPSED_MS = 3000
export const MAX_NAME_LENGTH = 80
export const MAX_TOPIC_LENGTH = 40

const OK = { success: true }

// Resolves what to answer and, when the message should be kept, the row to
// relay. `row: null` means nothing is written.
export function checkMessage(body) {
  // honeypot — hidden from humans, so anything in it is a bot. Pretend it
  // worked and write nothing (same as api/subscribe.js).
  if (clean(body?.website)) {
    return { status: 200, payload: OK, row: null }
  }

  const name = clean(body?.name).slice(0, MAX_NAME_LENGTH)
  const building = clean(body?.building)
  const email = clean(body?.email)
  const message = clean(body?.message)
  const topic = clean(body?.topic).slice(0, MAX_TOPIC_LENGTH)

  if (!name || !email || !message) {
    return { status: 400, payload: { success: false, error: 'missing required fields' }, row: null }
  }
  if (!EMAIL_RE.test(email)) {
    return { status: 400, payload: { success: false, error: 'invalid email' }, row: null }
  }

  // Too fast to be a person, or no timing at all: pretend it worked too.
  const elapsed = Number(body?.elapsed)
  if (!Number.isFinite(elapsed) || elapsed < MIN_ELAPSED_MS) {
    return { status: 200, payload: OK, row: null }
  }

  // The sheet has no topic column, so the topic leads the message cell.
  return {
    status: 200,
    payload: OK,
    row: { type: 'message', name, building, email, message: topic ? `[${topic}] ${message}` : message },
  }
}
