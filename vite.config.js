import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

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

export default defineConfig({
  plugins: [react(), casefileRoutes()],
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
