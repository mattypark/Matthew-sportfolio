import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { clean, safeParse, EMAIL_RE } from './api/_relay.js'
import { checkMessage } from './api/_message-rules.js'

const page = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))

// Paths the case-file app still serves (keep in step with the rewrites in vercel.json).
// Everything else is the sky site in index.html.
const CASEFILE_PATHS = /^\/(lut|call|privacy|gallery|volume)(\/|\?|$)/

function casefileRoutes() {
  const rewrite = (request, _response, next) => {
    if (CASEFILE_PATHS.test(request.url)) request.url = '/casefile.html'
    next()
  }
  return {
    name: 'casefile-routes',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  }
}

// /api only exists on Vercel. In dev and preview this stands in for the two
// routes the say-hello box posts to, so the box can be tried on this machine:
// the same checks as the real functions, and nothing is sent anywhere.
// Vercel never runs this file's server, so production is untouched.
// An address of fail@example.com is refused, to show the box's failed state.
const STAND_IN_ROUTES = ['/api/message', '/api/subscribe']
const STAND_IN_FAIL_EMAIL = 'fail@example.com'
const STAND_IN_MAX_BYTES = 20000

function checkSubscribe(body) {
  if (clean(body?.website)) return { status: 200, payload: { success: true } }
  const email = clean(body?.email).toLowerCase()
  if (!email) return { status: 400, payload: { success: false, error: 'email required' } }
  if (!EMAIL_RE.test(email)) return { status: 400, payload: { success: false, error: 'invalid email' } }
  return { status: 200, payload: { success: true } }
}

function apiStandIn() {
  const answer = (response, status, payload) => {
    response.statusCode = status
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(payload))
  }
  const handle = (request, response, next) => {
    const route = request.url.split('?')[0]
    if (!STAND_IN_ROUTES.includes(route)) return next()
    if (request.method !== 'POST') {
      return answer(response, 405, { success: false, error: 'method not allowed' })
    }
    let raw = ''
    request.on('data', (chunk) => {
      if (raw.length < STAND_IN_MAX_BYTES) raw += chunk
    })
    request.on('end', () => {
      const body = safeParse(raw)
      if (clean(body?.email).toLowerCase() === STAND_IN_FAIL_EMAIL) {
        console.log(`[api stand-in] ${route}: refused on purpose (502)`)
        return answer(response, 502, { success: false, error: 'upstream failed' })
      }
      const { status, payload, row } = route === '/api/message' ? checkMessage(body) : checkSubscribe(body)
      const kept = route === '/api/message' ? Boolean(row) : status === 200
      console.log(`[api stand-in] ${route}: ${status}, ${kept ? 'would be saved' : 'nothing saved'} (nothing is sent from here)`)
      answer(response, status, payload)
    })
  }
  return {
    name: 'api-stand-in',
    configureServer: (server) => void server.middlewares.use(handle),
    configurePreviewServer: (server) => void server.middlewares.use(handle),
  }
}

export default defineConfig({
  plugins: [react(), casefileRoutes(), apiStandIn()],
  build: {
    rollupOptions: {
      input: { main: page('index.html'), casefile: page('casefile.html') },
    },
  },
  // same /ingest → PostHog proxy that vercel.json does in production
  server: {
    proxy: {
      '/ingest/static': {
        target: 'https://us-assets.i.posthog.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/ingest/, ''),
      },
      '/ingest': {
        target: 'https://us.i.posthog.com',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/ingest/, ''),
      },
    },
  },
  define: {
    // the footer's "Last updated" line
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
