import { createContext, useContext } from 'react'

export type DeviceInput = { type: 'dot'; dot: number; sequence: number; connectionId: string } | { type: 'confirm' | 'clear'; sequence: number; connectionId: string }
export type DeviceStatus = {
  phase: 'disconnected' | 'waiting_approval' | 'waiting_device' | 'connected' | 'error' | 'in_use'
  message: string
  pending: { requestId: string; label: string; expiresAt: number } | null
  device: { id: string; firmwareVersion: string; label: string } | null
}
export type PortChoice = { id: string; label: string }
export type DeviceContextValue = {
  clientId: string
  readyForInput: boolean
  status: DeviceStatus
  ports: PortChoice[]
  error: string
  claimError: string
  refreshPorts: () => Promise<void>
  requestConnection: (id: string) => Promise<void>
  approveConnection: () => Promise<void>
  rejectConnection: () => Promise<void>
  disconnect: () => Promise<void>
  onInput: (listener: (input: DeviceInput) => void) => () => void
}
export const initialStatus: DeviceStatus = { phase: 'disconnected', message: '', pending: null, device: null }
export const DeviceContext = createContext<DeviceContextValue | null>(null)
export function useDevice() {
  const context = useContext(DeviceContext)
  if (!context) throw new Error('DeviceProvider is missing.')
  return context
}
