import assert from 'node:assert/strict'
import puppeteer from 'puppeteer'

const base = 'http://127.0.0.1:5173'
const email = `ui-route-${Date.now()}@local.test`
const password = 'local-test-passphrase'
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  page.setDefaultNavigationTimeout(10000)
  await page.goto(`${base}/dashboard`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => location.pathname === '/login')
  console.log('Protected redirect passed.')
  await page.click('.public-header .language-switch button[lang="tr"]')
  await page.waitForFunction(() => document.documentElement.lang === 'tr' && document.querySelector('.auth-copy h1')?.textContent === 'Tekrar hoş geldin.')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.lang === 'tr' && document.querySelector('.auth-copy h1')?.textContent === 'Tekrar hoş geldin.')
  await page.click('.public-header .language-switch button[lang="en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en')
  await page.setViewport({ width: 320, height: 700, deviceScaleFactor: 1 })
  await page.click('.public-header .language-switch button[lang="tr"]')
  const publicOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(publicOverflow <= 1, `Public navigation overflows narrow viewport by ${publicOverflow}px`)
  await page.click('.public-header .language-switch button[lang="en"]')
  await page.setViewport({ width: 800, height: 600, deviceScaleFactor: 1 })
  console.log('Public language switch and persistence passed.')
  await page.goto(`${base}/register`, { waitUntil: 'domcontentloaded' })
  await page.type('#auth-name', 'Route Demo Learner')
  await page.type('#auth-email', email)
  await page.type('#auth-password', password)
  await page.click('.auth-card button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/dashboard')
  await page.waitForSelector('.daily-panel')
  console.log('Registration and dashboard passed.')

  assert.equal(await page.$eval('.voice-mic-button', button => button.getAttribute('type')), 'button')
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => ({ getTracks: () => [{ stop() {} }] }) })
    class ShortcutRecorder {
      static isTypeSupported() { return false }
      mimeType = 'audio/webm'
      state = 'inactive'
      onstop = null
      start() { this.state = 'recording' }
      stop() { this.state = 'inactive'; this.onstop?.() }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: ShortcutRecorder })
  })
  const pressMicShortcut = async () => {
    await page.keyboard.down('Control')
    await page.keyboard.down('Shift')
    await page.keyboard.press('KeyM')
    await page.keyboard.up('Shift')
    await page.keyboard.up('Control')
  }
  await pressMicShortcut()
  await page.waitForSelector('.voice-mic-button.is-recording')
  await pressMicShortcut()
  await page.waitForFunction(() => !document.querySelector('.voice-mic-button.is-recording'))
  console.log('Keyboard microphone shortcut passed.')
  await page.evaluate(() => {
    const originalFetch = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (String(input) === '/api/voice/interpret' && window.__simulateVoiceFailure) return Promise.reject(new TypeError('Load failed'))
      if (String(input) === '/api/voice/interpret') return Promise.resolve(new Response(JSON.stringify({
        transcript: 'Open lessons', intent: 'navigate', destination: 'lessons', route: '/lessons', reply: 'Opening lessons.',
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
      if (String(input) === '/api/voice/speak') return Promise.resolve(new Response(JSON.stringify({ error: 'Voice unavailable' }), { status: 503, headers: { 'content-type': 'application/json' } }))
      return originalFetch(input, init)
    }
  })
  await page.type('#voice-transcript', 'Open lessons')
  await page.evaluate(() => { window.__simulateVoiceFailure = true })
  await page.click('.voice-guide-input button[type="submit"]')
  await page.waitForSelector('.voice-error')
  assert.equal(await page.$eval('.voice-error', element => element.textContent), 'Cannot reach the local API. Restart the server and try again.')
  await page.evaluate(() => { window.__simulateVoiceFailure = false })
  await page.click('.voice-guide-input button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/lessons' && document.querySelector('.voice-reply')?.textContent?.includes('Opening lessons.'))
  console.log('Typed voice-guide command and allowed navigation passed.')

  await page.waitForSelector('.path-link')
  await page.click('.path-link')
  await page.waitForFunction(() => location.pathname === '/lessons/1')
  await page.waitForSelector('.character-strip')
  await page.click('.practice-controls .primary-cta')
  await page.waitForFunction(() => document.querySelector('.practice-heading h2')?.textContent === 'Letter A')
  await page.click('.practice-controls .primary-cta')
  await page.waitForFunction(() => document.querySelector('.feedback')?.textContent?.includes('Not yet'))
  for (const [letter, dots] of [['A', [1]], ['B', [1, 2]], ['C', [1, 4]], ['D', [1, 4, 5]], ['E', [1, 5]]]) {
    for (const dot of dots) await page.click(`.dot-button[aria-label="Dot ${dot}"]`)
    await page.click('.practice-controls .primary-cta')
    await page.waitForFunction(value => document.querySelector('.feedback')?.textContent?.includes(`Yes. That is ${value}.`), {}, letter)
    await page.click('.practice-controls .primary-cta')
  }
  await page.waitForFunction(() => document.querySelector('.practice-heading h2')?.textContent === 'Lesson complete')
  console.log('Lesson completion passed.')

  await page.click('.side-link[href="/progress"]')
  await page.waitForFunction(() => location.pathname === '/progress')
  await page.waitForFunction(() => document.querySelector('.stats-row')?.textContent?.includes('5'))
  const progressText = await page.$eval('.stats-row', element => element.textContent)
  assert.match(progressText ?? '', /Letters practiced/)

  await page.click('.side-link[href="/settings"]')
  await page.waitForFunction(() => location.pathname === '/settings')
  await page.waitForSelector('#daily-goal')
  await page.click('#daily-goal', { clickCount: 3 })
  await page.keyboard.press('Backspace')
  await page.type('#daily-goal', '7')
  await page.click('.settings-toggle input[type="checkbox"]')
  await page.click('.settings-form button[type="submit"]')
  await page.waitForFunction(() => document.querySelector('.success-message')?.textContent?.includes('saved'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#daily-goal')
  const savedGoal = await page.$eval('#daily-goal', element => element.value)
  assert.equal(savedGoal, '7')
  const savedAudio = await page.$eval('.settings-toggle input[type="checkbox"]', element => element.checked)
  assert.equal(savedAudio, false)
  await page.click('[aria-label="Test dot 1"]')
  await page.click('[aria-label="Test dot 6"]')
  await page.waitForFunction(() => document.querySelector('.device-test-result')?.textContent === 'Raised dots: 1, 6')
  await page.click('.device-test > button')
  await page.waitForFunction(() => document.querySelector('.device-test-result')?.textContent === 'No dots raised')
  console.log('Settings persistence passed.')

  await page.click('.side-bottom .language-switch button[lang="tr"]')
  await page.waitForFunction(() => document.documentElement.lang === 'tr' && document.querySelector('.page-intro h1')?.textContent === 'Kendine göre ayarla.')
  await page.click('.side-link[href="/lessons"]')
  await page.waitForFunction(() => location.pathname === '/lessons' && document.querySelector('.path-row h2')?.textContent === 'İlk şekiller')
  await page.click('.path-link')
  await page.waitForFunction(() => location.pathname === '/lessons/1' && document.querySelector('.lesson-intro h1')?.textContent === 'İlk şekiller')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.lang === 'tr' && document.querySelector('.lesson-intro h1')?.textContent === 'İlk şekiller')
  await page.click('.side-link[href="/progress"]')
  await page.waitForFunction(() => location.pathname === '/progress' && document.querySelector('.page-intro h1')?.textContent === 'Neleri öğrendiğini gör.')
  await page.click('.side-link[href="/practice"]')
  await page.waitForFunction(() => location.pathname === '/practice' && document.querySelector('.page-intro h1')?.textContent === 'Bir desen çalış.')
  await page.click('.practice-controls .primary-cta')
  await page.waitForFunction(() => document.querySelector('.practice-heading h2')?.textContent?.includes('harfi'))
  await page.click('.practice-controls .primary-cta')
  await page.waitForFunction(() => document.querySelector('.feedback')?.textContent?.includes('Henüz değil.'))
  await page.click('.side-bottom .language-switch button[lang="en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en' && document.querySelector('.page-intro h1')?.textContent === 'Practice a pattern.' && document.querySelector('.feedback')?.textContent?.includes('Not yet.'))
  console.log('Authenticated Turkish routes and English switch passed.')

  await page.click('.side-bottom > button')
  await page.waitForFunction(() => location.pathname === '/')
  await page.goto(`${base}/settings`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => location.pathname === '/login')
  await page.type('#auth-email', email)
  await page.type('#auth-password', password)
  await page.click('.auth-card button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/settings')
  await page.waitForSelector('.side-link[href="/dashboard"]')
  await page.click('.side-link[href="/dashboard"]')
  await page.waitForFunction(() => location.pathname === '/dashboard')
  await page.waitForFunction(() => document.querySelector('.daily-panel')?.textContent?.includes('of 7 correct'))
  await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 1 })
  await page.click('.side-bottom .language-switch button[lang="tr"]')
  for (const [route, selector] of [
    ['/dashboard', '.dashboard-grid'], ['/lessons', '.path-list'], ['/lessons/1', '.character-strip'],
    ['/practice', '.practice'], ['/progress', '.stats-row'], ['/settings', '.settings-layout'],
  ]) {
    await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(selector)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(overflow <= 1, `${route} overflows mobile viewport by ${overflow}px`)
    if (process.env.CAPTURE_UI === '1') await page.screenshot({ path: `.hallmark/shots/auth-${route.replaceAll('/', '-').replace(/^-/, '')}-375.png`, fullPage: true })
  }
  console.log('Mobile route layouts passed.')
  await page.setViewport({ width: 320, height: 700, deviceScaleFactor: 1 })
  await page.goto(`${base}/dashboard`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.side-nav nav')
  const narrowOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(narrowOverflow <= 1, `Dashboard overflows narrow viewport by ${narrowOverflow}px`)
  assert.equal(await page.$eval('.side-bottom .language-switch button[lang="tr"]', button => button.getAttribute('aria-pressed')), 'true')
  if (process.env.CAPTURE_UI === '1') await page.screenshot({ path: '.hallmark/shots/auth-dashboard-320.png', fullPage: true })
  if (process.env.CAPTURE_UI === '1') {
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
    for (const [route, selector] of [['/dashboard', '.dashboard-grid'], ['/lessons/1', '.character-strip']]) {
      await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector(selector)
      await page.screenshot({ path: `.hallmark/shots/auth-${route.replaceAll('/', '-').replace(/^-/, '')}-1440.png`, fullPage: true })
    }
  }
  console.log('UI smoke passed: protected routes, registration, full lesson, progress, settings persistence, logout, login.')
} finally {
  await browser.close()
}
