import { Navigate } from 'react-router-dom'
import { isLoggedIn } from '../api/client'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!isLoggedIn()) return <Navigate to="/login" replace />
  return children
}
