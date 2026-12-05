import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Volume2, Hand, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'

export function LandingPage() {
  return <div className="landing-page">
    <section className="landing-hero"><div className="landing-copy"><h1>Braille begins with one dot.</h1><p>Practice letters with touch, voice, and patient feedback.</p><Link className="primary-cta landing-action" to="/register">Start learning <ArrowRight size={18} aria-hidden="true" /></Link></div>
      <div className="landing-visual" role="img" aria-label="A six-dot Braille cell showing dot one raised for the letter A"><div className="landing-ruler"><span>1</span><span>4</span></div><div className="landing-device">{[1, 4, 2, 5, 3, 6].map(dot => <i key={dot} className={dot === 1 ? 'raised' : ''} />)}</div><div className="landing-caption"><strong>A</strong><span>One raised dot. One new letter.</span></div></div>
    </section>
    <section className="landing-features" aria-labelledby="features-title"><div><h2 id="features-title">A clear way to begin.</h2><p>Learn a small set of letters, repeat each pattern, and see what to review next.</p></div><div className="feature-lines"><div><Hand aria-hidden="true" /><span><strong>Make the pattern</strong><small>Use six virtual buttons or your keyboard.</small></span></div><div><Volume2 aria-hidden="true" /><span><strong>Hear the prompt</strong><small>Replay spoken guidance at your own pace.</small></span></div><div><Sparkles aria-hidden="true" /><span><strong>Ask the coach</strong><small>Muse Glimmer can offer a short tactile hint.</small></span></div></div></section>
    <section className="landing-close"><h2>Your next letter is waiting.</h2><Link className="primary-cta landing-action" to="/register">Start learning <ArrowRight size={18} aria-hidden="true" /></Link></section>
  </div>
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  if (user && !submitted) return <Navigate to="/dashboard" replace />
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitted(true); setBusy(true); setError('')
    try {
      if (mode === 'register') await register(name, email, password)
      else await login(email, password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from?.startsWith('/') ? from : '/dashboard', { replace: true })
    } catch (e) { setSubmitted(false); setError(e instanceof Error ? e.message : 'Could not continue.') }
    finally { setBusy(false) }
  }
  return <div className="auth-page"><div className="auth-copy"><h1>{mode === 'register' ? 'Make room to learn.' : 'Welcome back.'}</h1><p>{mode === 'register' ? 'Start with a name, then find your first Braille letter.' : 'Pick up where you left off, one pattern at a time.'}</p><div className="auth-pattern" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div></div>
    <Card className="auth-card"><form onSubmit={submit}><h2>{mode === 'register' ? 'Create an account' : 'Log in'}</h2><p>{mode === 'register' ? 'Your practice is saved on this computer.' : 'Your lessons and progress are ready.'}</p>
      {mode === 'register' && <div className="field"><Label htmlFor="auth-name">Your name</Label><Input id="auth-name" value={name} onChange={e => setName(e.target.value)} required maxLength={100} autoComplete="name" /></div>}
      <div className="field"><Label htmlFor="auth-email">Email</Label><Input id="auth-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></div>
      <div className="field"><Label htmlFor="auth-password">Password</Label><Input id="auth-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={10} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /><small>At least 10 characters.</small></div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <Button className="primary-cta" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Log in'} <ArrowRight aria-hidden="true" /></Button>
      <p className="auth-switch">{mode === 'register' ? 'Already have an account?' : 'New to sixdots?'} <Link to={mode === 'register' ? '/login' : '/register'}>{mode === 'register' ? 'Log in' : 'Create an account'}</Link></p>
    </form></Card>
  </div>
}

export function LoginPage() { return <AuthPage mode="login" /> }
export function RegisterPage() { return <AuthPage mode="register" /> }
