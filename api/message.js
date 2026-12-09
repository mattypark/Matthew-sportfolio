// Vercel serverless function: relays messages from the say-hello box on the
// home page to the Google Apps Script webhook (which appends them to a Google
// Sheet). The checks live in _message-rules.js.

import { readBody, relay } from './_relay.js'
import { checkMessage } from './_message-rules.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, error: 'method not allowed' })
  }

  const { status, payload, row } = checkMessage(readBody(req))
  if (!row) {
    return res.status(status).json(payload)
  }

  const { success } = await relay(row)
  if (!success) {
    return res.status(502).json({ success: false, error: 'upstream failed' })
  }
  return res.status(200).json({ success: true })
}
