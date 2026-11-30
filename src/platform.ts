import type { Platform } from './domain/expenseTracker.ts'

/** Where the app is running: whether on an iPhone, and whether as the installed app. */
export function detectPlatform(): Platform {
  const iPhone =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    // iPadOS Safari reports itself as a Mac; only the touch screen gives it away.
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return { iPhone, installed }
}
