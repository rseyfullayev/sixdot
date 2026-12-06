import { useEffect, useRef, useState } from 'react'
import { ArrowRight, RotateCcw, Volume2, Sparkles, Keyboard, Check, Cpu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api, type AttemptResult, type Exercise, type Hint, type NextExercise } from '@/lib/api'
import { dotNumbers, virtualBrailleDevice } from '@/lib/device'
import { useLanguage, type Language } from '@/lib/language-context'
import { registerLessonVoiceActions, type LessonVoiceAction, type LessonVoiceOutcome } from '@/lib/voice-actions'
import { useDevice } from '@/lib/device-context'

function speak(text: string, enabled: boolean, language: Language) {
  if (!enabled || !('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const message = new SpeechSynthesisUtterance(text)
  message.lang = language === 'tr' ? 'tr-TR' : 'en-US'
  message.rate = 0.88
  window.speechSynthesis.speak(message)
}

export function LearningExperience({ lessonId, audioEnabled, guidedSequence = false, lessonCharacters = [], onComplete, autoCheckDelayMs = 0 }: {
  lessonId: number; audioEnabled: boolean; guidedSequence?: boolean;
  lessonCharacters?: Array<{ letter: string; braille_mask: number }>;
  onComplete?: () => void; autoCheckDelayMs?: number
}) {
  const { language, t } = useLanguage()
  const device = useDevice()
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [exercise, setExercise] = useState<Exercise | null>(null)
  const [mask, setMask] = useState(0)
  const [feedback, setFeedback] = useState<AttemptResult | null>(null)
  const [hint, setHint] = useState<(Hint & { language: Language }) | null>(null)
  const [hintUsed, setHintUsed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [phase, setPhase] = useState<'ready' | 'teaching' | 'assessment'>('ready')
  const [teachingItem, setTeachingItem] = useState<{ letter: string; braille_mask: number } | null>(null)
  const startedAt = useRef(0)
  const deviceConfirmBusy = useRef(false)
  const autoAdvanceTimer = useRef<number | null>(null)
  const practiceCheckTimer = useRef<number | null>(null)
  const maskRef = useRef(0)

  function clearPracticeCheckTimer() {
    if (practiceCheckTimer.current !== null) window.clearTimeout(practiceCheckTimer.current)
    practiceCheckTimer.current = null
  }

  function updateMask(nextMask: number) {
    maskRef.current = nextMask
    setMask(nextMask)
  }

  function speakAndWait(text: string): Promise<void> {
    if (!audioEnabled || !('speechSynthesis' in window)) return new Promise(resolve => window.setTimeout(resolve, 350))
    return new Promise(resolve => {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = language === 'tr' ? 'tr-TR' : 'en-US'
      utterance.rate = 0.82
      let finished = false
      const done = () => { if (finished) return; finished = true; window.clearTimeout(fallback); resolve() }
      utterance.onend = done
      utterance.onerror = done
      const fallback = window.setTimeout(done, 10000)
      window.speechSynthesis.speak(utterance)
    })
  }

  async function teachLesson() {
    setPhase('teaching')
    for (let index = 0; index < lessonCharacters.length; index++) {
      const item = lessonCharacters[index]!
      setTeachingItem(item)
      await speakAndWait(t('Lesson letter {letter}, number {number} of {total}.', {
        letter: item.letter, number: index + 1, total: lessonCharacters.length,
      }))
      for (const dot of dotNumbers(item.braille_mask)) {
        await speakAndWait(t('Press dot {dot} now.', { dot }))
        await new Promise(resolve => window.setTimeout(resolve, 450))
      }
      await new Promise(resolve => window.setTimeout(resolve, 650))
    }
    setTeachingItem(null)
    setPhase('assessment')
    await speakAndWait(t('Teaching is complete. Now show what you remember.'))
  }

  async function loadNext(id: number) {
    clearPracticeCheckTimer()
    setBusy(true); setError('')
    try {
      const next = await api<NextExercise>(`/sessions/${id}/next${guidedSequence ? '?order=lesson' : ''}`, 'POST')
      setComplete(next.completed)
      setExercise(next.exercise ?? null)
      updateMask(0); setFeedback(null); setHint(null); setHintUsed(false)
      startedAt.current = Date.now()
      if (next.exercise) speak(t('Find the letter {letter}. Use dots one through six.', { letter: next.exercise.letter }), audioEnabled, language)
      if (next.completed) onComplete?.()
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load the next letter.'); return false }
    finally { setBusy(false) }
  }

  async function start() {
    setBusy(true); setError('')
    try {
      if (guidedSequence && phase !== 'assessment') await teachLesson()
      const session = await api<{ session_id: number }>('/sessions', 'POST', { lessonId, deviceClientId: device.readyForInput ? device.clientId : undefined })
      setSessionId(session.session_id)
      return await loadNext(session.session_id)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start lesson.'); return false }
    finally { setBusy(false) }
  }

  async function submit(answerMask = maskRef.current) {
    if (!exercise || feedback?.isCorrect || busy) return false
    clearPracticeCheckTimer()
    setBusy(true); setError('')
    try {
      const result = await api<AttemptResult>(`/exercises/${exercise.exercise_id}/attempts`, 'POST', {
        mask: answerMask, hintUsed, responseTimeMs: Math.min(600_000, Date.now() - startedAt.current),
      })
      updateMask(0)
      setFeedback(result)
      speak(t(result.isCorrect ? 'Yes. That is {letter}.' : 'Not yet. Try {letter} again.', { letter: result.letter }), audioEnabled, language)
      if (result.isCorrect && guidedSequence && sessionId) {
        if (autoAdvanceTimer.current !== null) window.clearTimeout(autoAdvanceTimer.current)
        autoAdvanceTimer.current = window.setTimeout(() => { void loadNext(sessionId) }, 1800)
      }
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not check pattern.'); return false }
    finally { setBusy(false) }
  }

  function toggleDot(dot: number) {
    if (feedback?.isCorrect) return
    const nextMask = virtualBrailleDevice.toggle(maskRef.current, dot)
    updateMask(nextMask)
    setFeedback(null)
    clearPracticeCheckTimer()
    if (autoCheckDelayMs > 0 && nextMask !== 0) {
      practiceCheckTimer.current = window.setTimeout(() => {
        practiceCheckTimer.current = null
        void submit(nextMask)
      }, autoCheckDelayMs)
    }
  }

  function clearAnswer() {
    clearPracticeCheckTimer()
    updateMask(virtualBrailleDevice.clear())
    setFeedback(null)
  }

  async function askHint() {
    if (!exercise || busy) return false
    setBusy(true); setError('')
    try {
      const result = await api<Hint>(`/exercises/${exercise.exercise_id}/hint`, 'POST', { language })
      setHint({ ...result, language }); setHintUsed(true); speak(result.hint, audioEnabled, language)
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'AI coach is unavailable.'); return false }
    finally { setBusy(false) }
  }

  async function handleVoiceAction(action: LessonVoiceAction, dot: number | null): Promise<LessonVoiceOutcome> {
    if (busy) return { ok: false, message: t('Wait for the current action to finish.') }
    if (action === 'start') {
      if (sessionId && !complete) return { ok: false, message: t('The lesson is already started.') }
      if (complete) { setComplete(false); setSessionId(null) }
      return { ok: await start(), message: t('Could not start lesson.'), spoken: true }
    }
    if (action === 'next') {
      if (!sessionId) return { ok: await start(), message: t('Could not start lesson.'), spoken: true }
      if (complete) return { ok: false, message: t('This lesson is complete.') }
      if (exercise && !feedback?.isCorrect) return { ok: false, message: t('Check the current pattern before the next letter.') }
      return { ok: await loadNext(sessionId), message: t('Could not load the next letter.'), spoken: true }
    }
    if (!exercise || complete) return { ok: false, message: t('Start the lesson first.') }
    if (action === 'check') {
      if (feedback?.isCorrect) return { ok: false, message: t('This letter is already complete. Ask for the next letter.') }
      return { ok: await submit(), message: t('Could not check pattern.'), spoken: true }
    }
    if (action === 'clear') {
      if (feedback?.isCorrect) return { ok: false, message: t('This letter is already complete. Ask for the next letter.') }
      clearAnswer()
      return { ok: true }
    }
    if (action === 'repeat') {
      speak(t('Find the letter {letter}.', { letter: exercise.letter }), true, language)
      return { ok: true, spoken: true }
    }
    if (action === 'hint') return { ok: await askHint(), message: t('AI coach is unavailable.'), spoken: true }
    if (action === 'toggle_dot' && dot && dot >= 1 && dot <= 6) {
      if (feedback?.isCorrect) return { ok: false, message: t('This letter is already complete. Ask for the next letter.') }
      toggleDot(dot)
      return { ok: true }
    }
    return { ok: false, message: t('Please name a dot from one to six.') }
  }

  useEffect(() => registerLessonVoiceActions(handleVoiceAction))

  useEffect(() => device.onInput(input => {
    if (input.type === 'dot') { void handleVoiceAction('toggle_dot', input.dot); return }
    if (input.type === 'clear') { void handleVoiceAction('clear', null); return }
    if (deviceConfirmBusy.current) return
    deviceConfirmBusy.current = true
    const action = !sessionId ? 'start' : feedback?.isCorrect ? 'next' : 'check'
    void handleVoiceAction(action, null).finally(() => { deviceConfirmBusy.current = false })
  }))

  useEffect(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [language])

  useEffect(() => () => {
    if (autoAdvanceTimer.current !== null) window.clearTimeout(autoAdvanceTimer.current)
    clearPracticeCheckTimer()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!exercise || busy || feedback?.isCorrect || event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) return
      if (/^[1-6]$/.test(event.key)) { event.preventDefault(); toggleDot(Number(event.key)) }
      if (event.key === 'Enter') { event.preventDefault(); void submit() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const displayedMask = phase === 'teaching' ? teachingItem?.braille_mask ?? 0 : mask

  return <section className="practice" aria-labelledby="practice-title">
    {device.readyForInput && <p className="connected-device" role="status"><Cpu size={17} aria-hidden="true" />{t('USB Braille device connected')}: {device.status.device?.id}</p>}
    <div className="practice-heading"><h2 id="practice-title">{complete ? t('Lesson complete') : exercise ? t('Letter {letter}', { letter: exercise.letter }) : t('Your six-dot cell')}</h2><span className="practice-step">{exercise ? t('Letter {number}', { number: exercise.sequence_number }) : t('Ready when you are')}</span></div>
    <div className="work-grid"><div className="ruler" aria-hidden="true"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span></div>
      {complete ? <div className="state-panel"><Check size={40} aria-hidden="true" /><h3>{t('You finished this lesson.')}</h3><p>{t('Your attempts and progress have been saved.')}</p><Button onClick={() => { setComplete(false); setSessionId(null); setPhase('ready'); setExercise(null); setFeedback(null) }}>{t('Practice again')}</Button></div>
        : <div className="device-stage"><div className="letter-display" aria-hidden="true">{teachingItem?.letter ?? exercise?.letter ?? '⠿'}</div><p className="prompt-text">{phase === 'teaching' && teachingItem ? t('Teaching letter {number} of {total}. Listen to the dot sequence.', { number: lessonCharacters.findIndex(item => item.letter === teachingItem.letter) + 1, total: lessonCharacters.length }) : exercise ? guidedSequence ? t('Listen for the letter, then enter the dots you remember.') : t('Make the letter {letter} by raising its dots.', { letter: exercise.letter }) : t('Start the lesson to use the six-dot device.')}</p>
          <div className="braille-device" role="group" aria-label={t('Virtual six-button Braille device')}>{[1, 4, 2, 5, 3, 6].map(dot => <button key={dot} type="button" className={`dot-button ${displayedMask & (1 << (dot - 1)) ? 'is-raised' : ''}`} aria-label={t('Dot {dot}', { dot })} aria-pressed={Boolean(displayedMask & (1 << (dot - 1)))} disabled={!exercise || busy || Boolean(feedback?.isCorrect)} onClick={() => toggleDot(dot)}><span>{dot}</span></button>)}</div>
          <p className="device-help"><Keyboard size={17} aria-hidden="true" /> {t('Use keys 1 to 6 or click the dots. Press Enter to check.')}{autoCheckDelayMs > 0 && ` ${t('Practice checks your pattern after a short pause.')}`}</p>
        </div>}
    </div>
    <div className="practice-controls"><Button className="primary-cta" disabled={busy || complete || phase === 'teaching' || Boolean(guidedSequence && feedback?.isCorrect)} onClick={() => { if (!sessionId) void start(); else if (!exercise || feedback?.isCorrect) void loadNext(sessionId); else void submit() }}>{t(busy ? 'Working…' : !sessionId ? guidedSequence ? 'Start lesson' : 'Start practice' : !exercise ? 'Load letter' : feedback?.isCorrect ? guidedSequence ? 'Moving to next letter…' : 'Next letter' : 'Check pattern')} <ArrowRight aria-hidden="true" /></Button>
      <Button variant="outline" disabled={!exercise || busy || Boolean(feedback?.isCorrect)} onClick={clearAnswer}><RotateCcw aria-hidden="true" /> {t('Clear')}</Button>
      <Button variant="ghost" disabled={!exercise || busy} onClick={() => speak(t('Find the letter {letter}.', { letter: exercise?.letter ?? '' }), audioEnabled, language)}><Volume2 aria-hidden="true" /> {t('Repeat')}</Button></div>
    <div className="coach-row"><div><Sparkles size={20} aria-hidden="true" /><span><strong>{t('Muse Glimmer coach')}</strong><small>{t('Ask for a personalized hint when you need one.')}</small></span></div><Button variant="secondary" disabled={!exercise || busy || Boolean(feedback?.isCorrect)} onClick={() => void askHint()}>{t('Ask for a hint')}</Button></div>
    {hint?.language === language && <div className="hint-panel" aria-live="polite"><strong>{t('Coach hint')}</strong><p>{hint.hint}</p><p>{hint.practiceTip}</p><small>{t('Generated with {model}', { model: hint.model })}</small></div>}
    {feedback && <div className={`feedback ${feedback.isCorrect ? 'is-correct' : 'is-incorrect'}`} role="status"><strong>{t(feedback.isCorrect ? 'Yes. That is {letter}.' : 'Not yet. Try {letter} again.', { letter: feedback.letter })}</strong>{!feedback.isCorrect && <span>{t('Try again, or ask the coach for help.')}</span>}</div>}
    {error && <div className="error-message" role="alert">{t(error)}</div>}
  </section>
}
