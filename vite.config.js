import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { clean, safeParse } from './api/_relay.js'
import { checkMessage } from './api/_message-rules.js'

const page = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))

// Which HTML file answers which path (keep in step with the rewrites in vercel.json).
// Every page but home is one small file in the sky's dress. Only the address itself goes to a
// page: pictures under /lut/ are files and are left alone.
// Everything not listed is the sky home page in index.html. The old case-file app
// (casefile.html) is still built but no address leads to it.
const SKY_PAGES = [
  [/^\/lut\/thanks\/?(\?|$)/, '/lut-thanks.html'],
  [/^\/lut\/?(\?|$)/, '/lut.html'],
  [/^\/call\/?(\?|$)/, '/call.html'],
  [/^\/privacy\/?(\?|$)/, '/privacy.html'],
  [/^\/gallery\/?(\?|$)/, '/gallery.html'],
  [/^\/volume\/?(\?|$)/, '/volume.html'],
]

function pageRoutes() {
  const rewrite = (request, _response, next) => {
    const query = request.url.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''
    const sky = SKY_PAGES.find(([path]) => path.test(request.url))
    if (sky) request.url = sky[1] + query
    next()
  }
  return {
    name: 'page-routes',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  }
}

// /api only exists on Vercel. In dev and preview this stands in for the route
// the say-hello box posts to, so the box can be tried on this machine: the same
// checks as the real function, and nothing is sent anywhere.
// Vercel never runs this file's server, so production is untouched.
// An address of fail@example.com is refused, to show the box's failed state.
const STAND_IN_ROUTE = '/api/message'
const STAND_IN_FAIL_EMAIL = 'fail@example.com'
const STAND_IN_MAX_BYTES = 20000

function apiStandIn() {
  const answer = (response, status, payload) => {
    response.statusCode = status
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(payload))
  }
  const handle = (request, response, next) => {
    const route = request.url.split('?')[0]
    if (route !== STAND_IN_ROUTE) return next()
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
      const { status, payload, row } = checkMessage(body)
      console.log(`[api stand-in] ${route}: ${status}, ${row ? 'would be saved' : 'nothing saved'} (nothing is sent from here)`)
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
  plugins: [react(), pageRoutes(), apiStandIn()],
  build: {
    rollupOptions: {
      input: {
        main: page('index.html'),
        casefile: page('casefile.html'),
        privacy: page('privacy.html'),
        call: page('call.html'),
        lut: page('lut.html'),
        lutThanks: page('lut-thanks.html'),
        gallery: page('gallery.html'),
        volume: page('volume.html'),
      },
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
