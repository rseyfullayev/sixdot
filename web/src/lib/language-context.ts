import { createContext, useContext } from 'react'

export type Language = 'en' | 'tr'
export type Translation = (english: string, values?: Record<string, string | number>) => string

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void; t: Translation } | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('LanguageProvider is missing')
  return context
}
