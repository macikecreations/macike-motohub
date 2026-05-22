import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { USAGE_TYPES } from '../api/client'

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="page narrow">
      <h1>Settings</h1>
      <p className="muted">Preferences for Macike Motohub</p>

      <section className="panel form-stack">
        <h2>Appearance</h2>
        <label className="settings-row">
          <span>Theme</span>
          <button type="button" className="btn-ghost" onClick={toggleTheme}>
            {theme === 'light' ? 'Switch to dark' : 'Switch to light'}
          </button>
        </label>
        <p className="muted field-hint">Current: {theme}</p>
      </section>

      <section className="panel form-stack">
        <h2>Logging defaults</h2>
        <p className="muted field-hint">
          Default trip usage types:{' '}
          {USAGE_TYPES.map((u) => u.label).join(', ')}. Set per trip on the{' '}
          <Link to="/log">Log</Link> page.
        </p>
      </section>

      <section className="panel form-stack">
        <h2>Data &amp; privacy</h2>
        <p className="muted field-hint">
          Your data is stored on your Motohub server account. Sign out on shared
          devices after use.
        </p>
      </section>

      <p className="muted">
        <Link to="/more">← Back to More</Link>
      </p>
    </div>
  )
}
