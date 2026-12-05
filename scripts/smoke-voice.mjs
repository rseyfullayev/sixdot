import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import puppeteer from 'puppeteer'
import { synthesizeSpeech } from '../dist/src/voice-provider.js'

// Run after npm test with the local API and Vite server running and .env loaded.
// Synthetic speech exercises browser recording/upload, STT, Muse, navigation, and TTS.
const sample = await synthesizeSpeech('Dersleri aç', 'tr')
const conversion = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-c:a', 'libopus', '-f', 'webm', 'pipe:1'], { input: sample, maxBuffer: 2_000_000 })
if (conversion.error || conversion.status !== 0 || !conversion.stdout.length) {
  throw new Error('ffmpeg is required for the WebM voice smoke test.')
}
const sampleBase64 = conversion.stdout.toString('base64')
const browser = await puppeteer.launch({ headless: true })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(30000)
  await page.goto('http://127.0.0.1:5173/register', { waitUntil: 'domcontentloaded' })
  await page.type('#auth-name', 'Voice Smoke Learner')
  await page.type('#auth-email', `voice-smoke-${Date.now()}@local.test`)
  await page.type('#auth-password', 'local-test-passphrase')
  await page.click('.auth-card button[type="submit"]')
  await page.waitForFunction(() => location.pathname === '/dashboard')
  await page.click('.side-bottom .language-switch button[lang="tr"]')
  await page.evaluate(encoded => {
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true, value: async () => ({ getTracks: () => [{ stop() {} }] }),
    })
    class SyntheticRecorder {
      static isTypeSupported() { return false }
      mimeType = 'audio/webm'
      state = 'inactive'
      ondataavailable = null
      onstop = null
      start() { this.state = 'recording' }
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob([bytes], { type: 'audio/webm' }) })
        this.onstop?.()
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: SyntheticRecorder })
  }, sampleBase64)
  await page.click('.voice-shortcut')
  await page.click('.voice-mic-button')
  await page.waitForSelector('.voice-mic-button.is-recording')
  await page.click('.voice-mic-button')
  await page.waitForFunction(() => location.pathname === '/lessons' && document.querySelector('.voice-reply')?.textContent?.includes('Dersler açılıyor.'))
  const transcript = await page.$eval('#voice-transcript', input => input.value)
  assert.match(transcript.toLocaleLowerCase('tr'), /dersleri aç/)
  console.log('Voice pipeline passed: synthetic Turkish WebM recording → STT → Muse Glimmer → /lessons → visible reply.')
} finally {
  await browser.close()
}
