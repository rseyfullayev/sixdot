import { useEffect, useState, type ReactNode } from 'react'
import { api, type Learner } from './api'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Learner | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api<Learner>('/auth/me').then(setUser).catch(() => setUser(null)).finally(() => setLoading(false))
  }, [])

  async function login(email: string, password: string) {
    setUser(await api<Learner>('/auth/login', 'POST', { email, password }))
  }

  async function register(name: string, email: string, password: string) {
    setUser(await api<Learner>('/auth/register', 'POST', { name, email, password }))
  }

  async function logout() {
    await api('/device/disconnect', 'POST').catch(() => {})
    await api('/auth/logout', 'POST')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}
