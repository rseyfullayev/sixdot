export type LessonVoiceAction = 'start' | 'next' | 'check' | 'clear' | 'repeat' | 'hint' | 'toggle_dot'
export type LessonVoiceOutcome = { ok: boolean; message?: string; spoken?: boolean }
type Handler = (action: LessonVoiceAction, dot: number | null) => Promise<LessonVoiceOutcome>

let activeLesson: Handler | null = null

export function registerLessonVoiceActions(handler: Handler) {
  activeLesson = handler
  return () => { if (activeLesson === handler) activeLesson = null }
}

export async function runLessonVoiceAction(action: LessonVoiceAction, dot: number | null): Promise<LessonVoiceOutcome> {
  if (!activeLesson) return { ok: false, message: 'Open a lesson or practice path first.' }
  return activeLesson(action, dot)
}
