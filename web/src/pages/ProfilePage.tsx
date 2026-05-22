import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProfilePage() {
  const { user, logout } = useAuth()

  if (!user) {
    return <p className="muted">Not signed in.</p>
  }

  return (
    <div className="page narrow">
      <h1>Account</h1>
      <section className="panel form-stack">
        <p>
          <strong>Username</strong>
          <br />
          {user.username}
        </p>
        {user.email && (
          <p>
            <strong>Email</strong>
            <br />
            {user.email}
          </p>
        )}
        <p>
          <strong>Role</strong>
          <br />
          {user.is_staff ? 'Staff (admin access)' : 'Rider'}
        </p>
        <button type="button" className="btn-ghost" onClick={() => void logout()}>
          Sign out
        </button>
      </section>
      <p className="muted">
        <Link to="/settings">Settings</Link> · <Link to="/more">More</Link>
      </p>
    </div>
  )
}
