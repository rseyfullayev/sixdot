import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from './api'
import { useAuth } from './auth-context'
import { DeviceContext, initialStatus, type DeviceInput, type DeviceStatus, type PortChoice } from './device-context'

export function DeviceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.user_id
  const [status, setStatus] = useState<DeviceStatus>(initialStatus)
  const [ports, setPorts] = useState<PortChoice[]>([])
  const [error, setError] = useState('')
  const [claimError, setClaimError] = useState('')
  const [claimed, setClaimed] = useState(false)
  const [clientId] = useState(() => crypto.randomUUID())
  const listeners = useRef(new Set<(input: DeviceInput) => void>())

  const claim = useCallback(async () => {
    try {
      await api('/device/claim', 'POST', { clientId: clientId })
      setClaimed(true)
      setClaimError('')
    } catch (cause) { setClaimed(false); setClaimError(cause instanceof Error ? cause.message : 'Device is active in another tab.') }
  }, [clientId])

  useEffect(() => {
    if (!userId) return
    let active = true
    void api<DeviceStatus>('/device/status').then(value => { if (active) setStatus(value) }).catch(() => {})
    return () => { active = false }
  }, [userId])

  useEffect(() => {
    if (!userId || status.phase !== 'connected') return
    let active = true
    const source = new EventSource('/api/device/events?clientId=' + encodeURIComponent(clientId))
    source.addEventListener('status', event => {
      if (!active) return
      const value = JSON.parse((event as MessageEvent).data) as DeviceStatus
      setStatus(value)
      if (value.phase !== 'connected') { setClaimed(false); setClaimError('') }
      if (value.phase === 'connected') void claim()
    })
    source.addEventListener('input', event => {
      if (!active) return
      const input = JSON.parse((event as MessageEvent).data) as DeviceInput
      for (const listener of listeners.current) listener(input)
    })
    source.onerror = () => {
      if (!active) return
      setClaimed(false)
      setClaimError('Connection to the local USB bridge was lost. Retrying…')
    }
    return () => { active = false; source.close() }
  }, [userId, status.phase, claim, clientId])

  const perform = useCallback(async (path: string, value?: unknown) => {
    setError('')
    try {
      const next = await api<DeviceStatus>(path, 'POST', value)
      setStatus(next)
      if (next.phase !== 'connected') { setClaimed(false); setClaimError('') }
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Device request failed.')
      void api<DeviceStatus>('/device/status').then(setStatus).catch(() => {})
    }
  }, [])
  const refreshPorts = useCallback(async () => {
    setError('')
    try { setPorts((await api<{ ports: PortChoice[] }>('/device/ports')).ports) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not scan USB ports.') }
  }, [])
  const onInput = useCallback((listener: (input: DeviceInput) => void) => {
    listeners.current.add(listener)
    return () => { listeners.current.delete(listener) }
  }, [])

  return <DeviceContext.Provider value={{
    clientId: clientId, readyForInput: Boolean(userId && status.phase === 'connected' && claimed),
    status: userId ? status : initialStatus, ports: userId ? ports : [], error, claimError, refreshPorts,
    requestConnection: id => perform('/device/request', { id }),
    approveConnection: () => status.pending ? perform('/device/approve', { requestId: status.pending.requestId }) : Promise.resolve(),
    rejectConnection: () => status.pending ? perform('/device/reject', { requestId: status.pending.requestId }) : Promise.resolve(),
    disconnect: () => perform('/device/disconnect'),
    onInput,
  }}>{children}</DeviceContext.Provider>
}
