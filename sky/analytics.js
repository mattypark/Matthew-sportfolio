// Analytics for the sky home page: the same Vercel and PostHog set-up the case-file pages use.
// Loaded as its own module so it never holds up the sky.
import { inject } from '@vercel/analytics'
import { startAnalytics } from '../src/analytics.js'

inject()
startAnalytics()
