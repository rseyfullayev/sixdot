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
  await page.goto(`${base}/register`, { waitUntil: 'domcontentloaded' })
  await page.type('#auth-name', 'Route Demo Learner')
  await page.type('#auth-email', email)
  await page.type('#auth-password', password)
  await page.click('.auth-card button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/dashboard')
  await page.waitForSelector('.daily-panel')
  console.log('Registration and dashboard passed.')

  await page.click('.side-link[href="/lessons"]')
  await page.waitForFunction(() => location.pathname === '/lessons')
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

  await page.click('.side-bottom button')
  await page.waitForFunction(() => location.pathname === '/')
  await page.goto(`${base}/settings`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => location.pathname === '/login')
  await page.type('#auth-email', email)
  await page.type('#auth-password', password)
  await page.click('.auth-card button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/settings')
  await page.click('.side-link[href="/dashboard"]')
  await page.waitForFunction(() => location.pathname === '/dashboard')
  await page.waitForFunction(() => document.querySelector('.daily-panel')?.textContent?.includes('of 7 correct'))
  await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 1 })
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
