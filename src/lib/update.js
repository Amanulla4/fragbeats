// A phone keeps the app open in the background for days, so it would never see
// a new version. When the player comes back, this looks for one and loads it.

// Pages where a reload could lose what someone is doing.
const BUSY_PAGES = ['/upload', '/onboarding', '/auth', '/settings', '/reset-password']

const mainScript = (page) => page.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src')

let waiting = false

const isBusy = () =>
  BUSY_PAGES.includes(window.location.pathname) ||
  Boolean(document.querySelector('[role="dialog"]')) ||
  [...document.querySelectorAll('main input, main textarea, aside input')].some((field) => field.value)

function reload() {
  // Never twice in a row, should an old page still come back.
  const last = Number(sessionStorage.getItem('updated-at') || 0)
  if (Date.now() - last < 60000) return
  sessionStorage.setItem('updated-at', String(Date.now()))
  window.location.reload()
}

async function check() {
  try {
    const response = await fetch('/', { cache: 'no-store' })
    if (!response.ok) return
    const newest = mainScript(new DOMParser().parseFromString(await response.text(), 'text/html'))
    waiting = Boolean(newest) && newest !== mainScript(document)
    if (waiting && !isBusy()) reload()
  } catch {
    // Offline. The next visit checks again.
  }
}

export function watchForUpdates() {
  if (!mainScript(document)) return // the local version
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
}

// Called on every page change: the moment to load a version that had to wait.
export function updateIfWaiting() {
  if (waiting && !isBusy()) reload()
}
