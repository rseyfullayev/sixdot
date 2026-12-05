import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './bloom.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './lib/auth.tsx'
import { LanguageProvider } from './lib/i18n.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode><LanguageProvider><BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter></LanguageProvider></StrictMode>,
)
