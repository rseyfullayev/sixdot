export interface Lesson { lesson_id: number; title: string; description: string; sequence_number: number; character_count: number; completed: boolean }
export interface LessonDetail extends Lesson { characters: Array<{ letter: string; braille_mask: number }> }
export interface Learner { user_id: number; name: string; email: string }
export interface Exercise { exercise_id: number; sequence_number: number; predicted_recall: number; exercise_type: 'guided' | 'recall'; letter: string; braille_mask: number }
export interface NextExercise { completed: boolean; exercise?: Exercise }
export interface AttemptResult { attempt_id: number; isCorrect: boolean; expectedMask: number; letter: string; message: string }
export interface Knowledge { letter: string; braille_mask: number; correct_count: number; incorrect_count: number; half_life: number; last_reviewed_at: string; predicted_recall: number }
export interface Hint { hint: string; practiceTip: string; model: string }
export interface Overview { correct_today: number; attempts_today: number; daily_goal: number; completed_lessons: number }
export interface Settings { audioEnabled: boolean; dailyGoal: number; devices: Array<{ device_id: number; serial_number: string; firmware_version: string }> }

export async function api<T>(path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', data?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: data === undefined ? undefined : { 'content-type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
  let payload: unknown
  try { payload = await response.json() } catch { throw new Error('The server did not return JSON.') }
  if (!response.ok) {
    const message = typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : 'Request failed.'
    throw new Error(message)
  }
  return payload as T
}
