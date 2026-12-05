import { createContext, useContext } from 'react'
import type { Learner } from './api'

export interface AuthState {
  user: Learner | null
  loading: boolean
  login(email: string, password: string): Promise<void>
  register(name: string, email: string, password: string): Promise<void>
  logout(): Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const state = useContext(AuthContext)
  if (!state) throw new Error('AuthProvider is missing.')
  return state
}
