export interface BrailleInputDevice {
  readonly kind: string
  toggle(mask: number, dot: number): number
  clear(): number
}

export const virtualBrailleDevice: BrailleInputDevice = {
  kind: 'virtual',
  toggle(mask, dot) {
    if (!Number.isInteger(dot) || dot < 1 || dot > 6) throw new Error('Invalid dot.')
    return mask ^ (1 << (dot - 1))
  },
  clear() { return 0 },
}

export function dotNumbers(mask: number): number[] {
  return Array.from({ length: 6 }, (_, index) => index + 1).filter(dot => Boolean(mask & (1 << (dot - 1))))
}
