import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumn, Compass, House, LogOut, Settings2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'

function Brand() {
  return <Link className="brand" to="/" aria-label="sixdots home"><span className="brand-cell" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span><span>sixdots</span></Link>
}

export function PublicLayout() {
  return <div className="public-shell"><header className="public-header"><Brand /><nav aria-label="Public navigation"><Link to="/login">Log in</Link><Link className="primary-cta public-cta" to="/register">Get started</Link></nav></header><main><Outlet /></main><footer className="public-footer"><span>Learn by touch. Practice at your pace.</span><span>English six-dot Braille</span></footer></div>
}

const navigation = [
  { path: '/dashboard', label: 'Dashboard', icon: House },
  { path: '/lessons', label: 'Lessons', icon: BookOpen },
  { path: '/practice', label: 'Practice', icon: Sparkles },
  { path: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
  { path: '/settings', label: 'Settings', icon: Settings2 },
]

export function ProtectedLayout() {
  const { user, loading, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  if (loading) return <div className="loading-screen" role="status">Opening your learning space…</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  async function signOut() { navigate('/', { replace: true }); await logout() }
  return <div className="learning-shell">
    <aside className="side-nav"><div className="side-brand"><Brand /><p>Learning space</p></div><nav aria-label="Learning navigation">{navigation.map(item => <NavLink key={item.path} to={item.path} className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}><item.icon size={19} aria-hidden="true" />{item.label}</NavLink>)}</nav><div className="side-bottom"><span className="side-user">{user.name}</span><Button variant="ghost" onClick={() => void signOut()}><LogOut size={17} aria-hidden="true" /> Log out</Button></div></aside>
    <div className="learning-main"><header className="learning-top"><Link to="/dashboard" className="mobile-brand">sixdots</Link><span><Compass size={17} aria-hidden="true" /> English six-dot Braille</span><span className="top-user">{user.name}</span></header><main className="page-content"><Outlet /></main></div>
  </div>
}
