import { Navigate, Route, Routes } from 'react-router-dom'
import { isLoggedIn } from './api/client'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { BikeProvider } from './context/BikeContext'
import { BikeEditPage } from './pages/BikeEditPage'
import { BikesPage } from './pages/BikesPage'
import { DashboardPage } from './pages/DashboardPage'
import { HistoryPage } from './pages/HistoryPage'
import { LogPage } from './pages/LogPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'

function PublicOnly({ children }: { children: React.ReactNode }) {
  if (isLoggedIn()) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginPage />
            </PublicOnly>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnly>
              <RegisterPage />
            </PublicOnly>
          }
        />
        <Route
          element={
            <ProtectedRoute>
              <BikeProvider>
                <Layout />
              </BikeProvider>
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="log" element={<LogPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="bikes" element={<BikesPage />} />
          <Route path="bikes/:id/edit" element={<BikeEditPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
