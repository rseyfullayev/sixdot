import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumn, Compass, House, LogOut, Map, Settings2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import { useLanguage } from '@/lib/language-context'
import logo from '@/assets/sixdot-logo.svg'

function LanguageSwitch() {
  const { language, setLanguage } = useLanguage()
  return <div className="language-switch" role="group" aria-label="Language / Dil">
    {(['tr', 'en'] as const).map(option => <button key={option} type="button" lang={option} aria-pressed={language === option} onClick={() => setLanguage(option)}>{option.toUpperCase()}</button>)}
  </div>
}

function Brand() {
  const { t } = useLanguage()
  return <Link className="brand" to="/" aria-label={t('sixdot home')}><img className="brand-logo" src={logo} alt="" /><span>sixdot</span></Link>
}

export function PublicLayout() {
  const { t } = useLanguage()
  return <div className="public-shell"><header className="public-header"><Brand /><nav aria-label={t('Public navigation')}><a href="/#pricing">{t('Pricing')}</a><Link to="/login">{t('Log in')}</Link><Link className="primary-cta public-cta" to="/register">{t('Get started')}</Link><LanguageSwitch /></nav></header><main><Outlet /></main><footer className="public-footer"><span>{t('Learn by touch. Practice at your pace.')}</span><span>{t('English six-dot Braille')}</span></footer></div>
}

const navigation = [
  { path: '/dashboard', label: 'Dashboard', icon: House },
  { path: '/walkthrough', label: 'Walkthrough', icon: Map },
  { path: '/lessons', label: 'Lessons', icon: BookOpen },
  { path: '/practice', label: 'Practice', icon: Sparkles },
  { path: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
  { path: '/settings', label: 'Settings', icon: Settings2 },
]

export function ProtectedLayout() {
  const { t } = useLanguage()
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  if (loading) return <div className="loading-screen" role="status">{t('Opening your learning space…')}</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  async function signOut() { navigate('/', { replace: true }); await logout() }
  return <div className="learning-shell">
    <aside className="side-nav"><div className="side-brand"><Brand /><p>{t('Learning space')}</p></div><nav aria-label={t('Learning navigation')}>{navigation.map(item => <NavLink key={item.path} to={item.path} className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}><item.icon size={19} aria-hidden="true" />{t(item.label)}</NavLink>)}</nav><div className="side-bottom"><LanguageSwitch /><span className="side-user">{user.name}</span><Button variant="ghost" onClick={() => void signOut()}><LogOut size={17} aria-hidden="true" /> {t('Log out')}</Button></div></aside>
    <div className="learning-main"><header className="learning-top"><Link to="/dashboard" className="mobile-brand"><img src={logo} alt="" />sixdot</Link><span><Compass size={17} aria-hidden="true" /> {t('English six-dot Braille')}</span><span className="top-user">{user.name}</span></header><main className="page-content"><Outlet /></main></div>
  </div>
}
