import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useBikes } from '../context/BikeContext'
import { useTheme } from '../context/ThemeContext'
import {
  IconBike,
  IconDashboard,
  IconHistory,
  IconLog,
} from './icons'

function isAppEmbed(): boolean {
  if (typeof window === 'undefined') return false
  if (localStorage.getItem('motohub_app') === '1') return true
  return new URLSearchParams(window.location.search).get('app') === '1'
}

export function Layout() {
  const { user, logout } = useAuth()
  const { bikes, selectedBikeId, setSelectedBikeId } = useBikes()
  const { theme, toggleTheme } = useTheme()
  const embed = isAppEmbed()

  if (embed) {
    return (
      <div className="app-shell app-shell-embed">
        <header className="app-header app-header-embed">
          {bikes.length > 0 && (
            <select
              className="bike-select bike-select-embed"
              value={selectedBikeId ?? ''}
              onChange={(e) => setSelectedBikeId(Number(e.target.value))}
              aria-label="Select bike"
            >
              {bikes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          {user && <span className="user-chip user-chip-embed">{user.username}</span>}
        </header>
        <main className="app-main app-main-embed">
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="" className="brand-logo" width={36} height={36} />
          <span className="brand-text">Macike Motohub</span>
        </Link>
        <nav className="nav-main">
          <NavLink to="/" end>
            <IconDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/log">
            <IconLog size={18} />
            <span>Log</span>
          </NavLink>
          <NavLink to="/history">
            <IconHistory size={18} />
            <span>History</span>
          </NavLink>
          <NavLink to="/bikes">
            <IconBike size={18} />
            <span>Bikes</span>
          </NavLink>
        </nav>
        <div className="header-actions">
          {bikes.length > 0 && (
            <select
              className="bike-select"
              value={selectedBikeId ?? ''}
              onChange={(e) => setSelectedBikeId(Number(e.target.value))}
              aria-label="Select bike"
            >
              {bikes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn-ghost theme-toggle"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
          <span className="user-chip">{user?.username}</span>
          <button type="button" className="btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
