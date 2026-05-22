import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

type MenuItem = {
  to: string
  title: string
  desc: string
  staffOnly?: boolean
}

const ITEMS: MenuItem[] = [
  { to: '/log', title: 'Log trip / expense', desc: 'Record trips, fuel, daily km, income' },
  { to: '/accounting', title: 'Accounting', desc: 'Monthly profit, costs, and delivery pay' },
  { to: '/history', title: 'History', desc: 'Past trips, expenses, and activity' },
  { to: '/bikes', title: 'My bikes', desc: 'Add bikes, odometer, service intervals' },
  { to: '/settings', title: 'Settings & preferences', desc: 'Theme, defaults, account' },
  { to: '/profile', title: 'Account', desc: 'Your username and sign-in' },
  { to: '/support', title: 'Contact support', desc: 'Help, feedback, and contact' },
  { to: '/admin/', title: 'Admin', desc: 'Django admin (staff only)', staffOnly: true },
]

export function MorePage() {
  const { user } = useAuth()

  return (
    <div className="page narrow">
      <h1>More</h1>
      <p className="muted">Shortcuts and account tools</p>
      <ul className="menu-list">
        {ITEMS.filter((i) => !i.staffOnly || user?.is_staff).map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="menu-card">
              <span className="menu-card-title">{item.title}</span>
              <span className="menu-card-desc">{item.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
