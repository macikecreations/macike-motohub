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
import { AccountingPage } from './pages/AccountingPage'
import { LogPage } from './pages/LogPage'
import { LoginPage } from './pages/LoginPage'
import { MorePage } from './pages/MorePage'
import { ProfilePage } from './pages/ProfilePage'
import { RegisterPage } from './pages/RegisterPage'
import { SettingsPage } from './pages/SettingsPage'
import { SupportPage } from './pages/SupportPage'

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
          <Route path="more" element={<MorePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="accounting" element={<AccountingPage />} />
          <Route path="support" element={<SupportPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
