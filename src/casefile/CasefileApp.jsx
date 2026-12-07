// The case-file site (branch casefile-2026): Index and Gallery behind one bar.
//
// Since sky-2026 the home page is the sky site (index.html, code in /sky). This app is
// served from casefile.html for the pages that are reached by direct link: the LUT shop,
// /call, /privacy, /gallery and /volume. Anything here that heads for "/" leaves the app.
// Work and Error are built but unrouted (pages/WorkPage.jsx, pages/ErrorPage.jsx).
// Layout and motion follow unbelievablycrap.com; every word, picture and
// colour is Matthew's (copy in content.js, palette in tokens.js).
//
// Persistent layers sit outside the routes so a page change never blinks
// them: the intro's timing, the speed-band sheet, the bar, the ball cursor.

import { Suspense, lazy, useEffect, useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { mountSheet } from './fx/sheet.js'
import { clipSrc } from './fx/figure.js'
import { TransitionProvider } from './ui/transition.jsx'
import Bar from './ui/Bar.jsx'
import Loader from './ui/Loader.jsx'
import BallCursor from './ui/BallCursor.jsx'
import IndexPage from './index/IndexPage.jsx'

const GalleryPage = lazy(() => import('./pages/GalleryPage.jsx'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage.jsx'))
const VolumePage = lazy(() => import('./volume/VolumePage.jsx'))
const LutPage = lazy(() => import('./lut/LutPage.jsx'))
const LutThanksPage = lazy(() => import('./lut/LutThanksPage.jsx'))
const LegacyPage = lazy(() => import('../simple/LegacyPages.jsx'))

const PRELOAD = [clipSrc(0)]
const SHEET_BANDS = 11
const LEFT_KEY = 'cf-left-for-home'
const LEFT_WINDOW_MS = 4000

// "/" belongs to the sky site now, so going there is a full page load. If this app is
// somehow being served at "/" itself, the second visit within a few seconds shows the
// old index instead of reloading forever.
function HomeRoute() {
  const leftAt = Number(sessionStorage.getItem(LEFT_KEY) || 0)
  const looping = Date.now() - leftAt < LEFT_WINDOW_MS
  useEffect(() => {
    if (looping) return
    sessionStorage.setItem(LEFT_KEY, String(Date.now()))
    window.location.replace('/')
  }, [looping])
  return looping ? <IndexPage /> : null
}

function Sheet() {
  const ref = useRef(null)
  useEffect(() => mountSheet(ref.current), [])
  return (
    <div className="cf-sheet" ref={ref} aria-hidden="true">
      {Array.from({ length: SHEET_BANDS }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}

export default function CasefileApp() {
  return (
    <BrowserRouter>
      <TransitionProvider>
        <Loader preload={PRELOAD} />
        <div className="cf-app">
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomeRoute />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/volume" element={<VolumePage />} />
              {/* the LUT sells here in the case file's dress; Stripe's link returns to /lut/thanks */}
              <Route path="/lut" element={<LutPage />} />
              <Route path="/lut/thanks" element={<LutThanksPage />} />
              <Route path="/call" element={<LegacyPage page="call" />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              {/* every other path, /work and /404 included, goes home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <Bar />
        </div>
        <Sheet />
        <BallCursor />
      </TransitionProvider>
    </BrowserRouter>
  )
}
