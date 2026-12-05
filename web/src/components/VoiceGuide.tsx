import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Mic, MicOff, Pause, Play, RotateCcw, Square, Volume2, X } from 'lucide-react'
import { useLanguage, type Language } from '@/lib/language-context'
import { runLessonVoiceAction, type LessonVoiceAction } from '@/lib/voice-actions'

type VoiceResult = {
  transcript: string
  action: 'navigate' | 'open_lesson' | 'practice_lesson' | 'lesson_action' | 'explain' | 'clarify'
  destination: 'home' | 'login' | 'register' | 'dashboard' | 'walkthrough' | 'lessons' | 'practice' | 'progress' | 'settings' | null
  lessonId: number | null
  lessonAction: LessonVoiceAction | null
  dot: number | null
  route: string | null
  reply: string
}

async function jsonResponse<T>(response: Response): Promise<T> {
  const data: unknown = await response.json()
  if (!response.ok) {
    const error = data && typeof data === 'object' && 'error' in data ? String(data.error) : 'Voice service is unavailable.'
    throw new Error(error)
  }
  return data as T
}

function voiceErrorMessage(cause: unknown): string {
  if (cause instanceof TypeError || cause instanceof Error && /^(Load failed|Failed to fetch|Network request failed)$/i.test(cause.message)) {
    return 'Cannot reach the local API. Restart the server and try again.'
  }
  return cause instanceof Error ? cause.message : 'Voice service is unavailable.'
}

const supportedMime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']

export function VoiceGuide() {
  const { language, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [recording, setRecording] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [transcript, setTranscript] = useState('')
  const [result, setResult] = useState<VoiceResult | null>(null)
  const [resultLanguage, setResultLanguage] = useState<Language>(language)
  const [volume, setVolume] = useState(1)
  const [playing, setPlaying] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const requestingMic = useRef(false)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<number | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const audioUrl = useRef<string | null>(null)
  const playbackVersion = useRef(0)
  const request = useRef<AbortController | null>(null)
  const currentLanguage = useRef(language)
  const currentRoute = useRef(location.pathname)
  const lastSourceRoute = useRef(location.pathname)

  useEffect(() => { currentLanguage.current = language }, [language])
  useEffect(() => { currentRoute.current = location.pathname }, [location.pathname])

  function stopPlayback() {
    playbackVersion.current += 1
    audio.current?.pause()
    audio.current = null
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
    audioUrl.current = null
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setPlaying(false)
  }

  function fallbackSpeak(text: string, spokenLanguage: Language) {
    if (!('speechSynthesis' in window)) return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = spokenLanguage === 'tr' ? 'tr-TR' : 'en-US'
    utterance.volume = volume
    utterance.onend = () => setPlaying(false)
    window.speechSynthesis.speak(utterance)
    setPlaying(true)
  }

  async function speak(value: VoiceResult, spokenLanguage: Language, sourceRoute: string) {
    stopPlayback()
    const version = playbackVersion.current
    try {
      const response = await fetch('/api/voice/speak', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: value.action, destination: value.destination, lessonId: value.lessonId, lessonAction: value.lessonAction, dot: value.dot, language: spokenLanguage, currentRoute: sourceRoute }),
      })
      if (!response.ok) throw new Error('Voice service is unavailable.')
      const blob = await response.blob()
      if (version !== playbackVersion.current) return
      const url = URL.createObjectURL(blob)
      audioUrl.current = url
      const player = new Audio(url)
      audio.current = player
      player.volume = volume
      player.onended = () => setPlaying(false)
      await player.play()
      if (version === playbackVersion.current) setPlaying(true)
    } catch {
      if (version !== playbackVersion.current) return
      stopPlayback()
      fallbackSpeak(value.reply, spokenLanguage)
      setStatus(t('Model voice unavailable. Using browser voice.'))
    }
  }

  async function interpret(value: string, fromRecording = false) {
    const trimmed = value.trim()
    if (!trimmed || (busy && !fromRecording)) return
    stopPlayback()
    setBusy(true)
    setError('')
    setStatus(t('Understanding your command…'))
    const sourceRoute = currentRoute.current
    lastSourceRoute.current = sourceRoute
    const spokenLanguage = currentLanguage.current
    try {
      const response = await fetch('/api/voice/interpret', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ transcript: trimmed, language: spokenLanguage, currentRoute: sourceRoute }),
      })
      const next = await jsonResponse<VoiceResult>(response)
      let finalResult = next
      let localSpoken = false
      if (next.action === 'lesson_action' && next.lessonAction) {
        const outcome = await runLessonVoiceAction(next.lessonAction, next.dot)
        if (!outcome.ok) {
          const reply = outcome.message ? t(outcome.message) : t('That action is not available here.')
          finalResult = { ...next, reply }
          setError(reply)
          fallbackSpeak(reply, spokenLanguage)
          localSpoken = true
        } else localSpoken = Boolean(outcome.spoken)
      }
      setResult(finalResult)
      setResultLanguage(spokenLanguage)
      setTranscript(next.transcript)
      setStatus('')
      if (next.route) navigate(next.route)
      if (!localSpoken) void speak(next, spokenLanguage, sourceRoute)
    } catch (cause) {
      setStatus('')
      setError(voiceErrorMessage(cause))
    } finally { setBusy(false) }
  }

  async function processRecording(blob: Blob) {
    setBusy(true)
    setStatus(t('Transcribing your voice…'))
    setError('')
    try {
      const controller = new AbortController()
      request.current = controller
      const response = await fetch('/api/voice/transcribe', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': blob.type || 'audio/webm', 'x-voice-language': currentLanguage.current },
        body: blob, signal: controller.signal,
      })
      const data = await jsonResponse<{ transcript: string }>(response)
      setTranscript(data.transcript)
      setBusy(false)
      await interpret(data.transcript, true)
    } catch (cause) {
      setStatus('')
      setError(voiceErrorMessage(cause))
      setBusy(false)
    } finally { request.current = null }
  }

  async function startRecording() {
    if (busy || recording || requestingMic.current) return
    setOpen(true)
    requestingMic.current = true
    setError('')
    setResult(null)
    setTranscript('')
    stopPlayback()
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(t('Microphone recording requires localhost or HTTPS and a supported browser.'))
      requestingMic.current = false
      return
    }
    let captured: MediaStream | null = null
    try {
      captured = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = captured
      const mimeType = supportedMime.find(type => MediaRecorder.isTypeSupported(type))
      const next = new MediaRecorder(captured, mimeType ? { mimeType } : undefined)
      recorder.current = next
      const chunks: BlobPart[] = []
      let failed = false
      next.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      next.onerror = () => { failed = true; setStatus(''); setError(t('Microphone recording failed. Please try again.')); stopRecording() }
      next.onstop = () => {
        captured.getTracks().forEach(track => track.stop())
        stream.current = null
        setRecording(false)
        if (timer.current !== null) window.clearTimeout(timer.current)
        if (failed) return
        const blob = new Blob(chunks, { type: next.mimeType || mimeType || 'audio/webm' })
        if (blob.size) void processRecording(blob)
        else setError(t('Recording is empty or too short.'))
      }
      next.start()
      setRecording(true)
      setStatus(t('Recording. Press Stop when finished.'))
      timer.current = window.setTimeout(() => next.state === 'recording' && next.stop(), 15_000)
    } catch {
      captured?.getTracks().forEach(track => track.stop())
      stream.current = null
      setError(t('Microphone access was denied or unavailable.'))
    } finally { requestingMic.current = false }
  }

  function stopRecording() { if (recorder.current?.state === 'recording') recorder.current.stop() }

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.code !== 'KeyM' || !event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.repeat) return
      event.preventDefault()
      if (recording) stopRecording()
      else if (!busy) void startRecording()
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  })

  useEffect(() => {
    function onEscape(event: KeyboardEvent) { if (event.key === 'Escape' && !recording && !busy) setOpen(false) }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [recording, busy])

  useEffect(() => () => {
    request.current?.abort()
    if (recorder.current?.state === 'recording') recorder.current.stop()
    stream.current?.getTracks().forEach(track => track.stop())
    if (timer.current !== null) window.clearTimeout(timer.current)
    audio.current?.pause()
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  return <div className="voice-access">
    <button type="button" className="voice-shortcut" onClick={() => { if (!recording && !busy) setOpen(value => !value) }} aria-expanded={open} aria-controls="voice-guide-panel">{t('Press Ctrl+Shift+M for voice help')}</button>
    {open && <section className="voice-guide" id="voice-guide-panel" aria-label={t('Voice guide')}>
    <button type="button" className="voice-close" disabled={recording || busy} onClick={() => setOpen(false)} aria-label={t('Close voice guide')}><X size={18} aria-hidden="true" /></button>
    <div className="voice-guide-heading"><Mic size={19} aria-hidden="true" /><strong>{t('Voice guide')}</strong></div>
    <p>{t('Press the microphone button, say where you want to go, then stop recording. You can also type a command.')} {t('Keyboard shortcut: Ctrl+Shift+M starts or stops recording.')}</p>
    <div className="voice-guide-controls">
      <button type="button" className={`voice-mic-button ${recording ? 'is-recording' : ''}`} disabled={busy} onClick={() => recording ? stopRecording() : void startRecording()} aria-label={recording ? t('Stop recording') : t('Start microphone recording')} aria-keyshortcuts="Control+Shift+M" aria-pressed={recording}>
        {recording ? <Square size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
        {t(recording ? 'Stop recording' : 'Start microphone recording')}
      </button>
      {recording && <span className="voice-recording-indicator"><MicOff size={16} aria-hidden="true" />{t('Recording…')}</span>}
    </div>
    <form onSubmit={event => { event.preventDefault(); void interpret(transcript) }}>
      <label htmlFor="voice-transcript">{t('Transcript or typed command')}</label>
      <div className="voice-guide-input"><input id="voice-transcript" value={transcript} onChange={event => setTranscript(event.target.value)} maxLength={500} placeholder={t('Open lessons')} /><button type="submit" disabled={busy || !transcript.trim()}>{t('Follow command')}</button></div>
    </form>
    {status && <p className="voice-status" role="status">{status}</p>}
    {error && <p className="voice-error" role="alert">{t(error)}</p>}
    {result && <div className="voice-reply" aria-live="polite"><strong>{t('Guide reply')}</strong><p>{result.reply}</p>
      <div className="voice-playback">
        <button type="button" onClick={() => void speak(result, resultLanguage, lastSourceRoute.current)} aria-label={t('Replay reply')}><RotateCcw size={16} aria-hidden="true" />{t('Replay')}</button>
        <button type="button" onClick={() => { if (audio.current) { if (audio.current.paused) { void audio.current.play(); setPlaying(true) } else { audio.current.pause(); setPlaying(false) } } else if ('speechSynthesis' in window) { if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true) } else { window.speechSynthesis.pause(); setPlaying(false) } } }} aria-label={playing ? t('Pause reply') : t('Resume reply')}>{playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{t(playing ? 'Pause' : 'Resume')}</button>
        <button type="button" onClick={stopPlayback} aria-label={t('Stop reply')}><Square size={16} aria-hidden="true" />{t('Stop')}</button>
        <label htmlFor="voice-volume"><Volume2 size={16} aria-hidden="true" />{t('Volume')}</label><input id="voice-volume" type="range" min="0" max="1" step="0.1" value={volume} onChange={event => { const next = Number(event.target.value); setVolume(next); if (audio.current) audio.current.volume = next }} />
      </div>
    </div>}
  </section>}
  </div>
}
