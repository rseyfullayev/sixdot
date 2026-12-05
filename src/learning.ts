export interface Knowledge {
  correct_count: number;
  incorrect_count: number;
  half_life: number;
  last_reviewed_at: Date | null;
}

export function predictedRecall(knowledge: Knowledge | null, now = new Date()): number {
  if (!knowledge?.last_reviewed_at) return 0;
  const elapsedHours = Math.max(0, (now.getTime() - knowledge.last_reviewed_at.getTime()) / 3_600_000);
  return Math.pow(0.5, elapsedHours / knowledge.half_life);
}

export function nextHalfLife(previous: number, correct: boolean, hintUsed: boolean): number {
  const multiplier = correct ? (hintUsed ? 1.35 : 2) : 0.65;
  return Math.max(0.25, Math.min(720, previous * multiplier));
}

export function validMask(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 63;
}
