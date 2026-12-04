import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from './components/DashboardLayout.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Analytics from './pages/Analytics.jsx'
import Checkout from './pages/Checkout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Login from './pages/Login.jsx'
import Welcome from './pages/Welcome.jsx'
import MyBookings from './pages/MyBookings.jsx'
import Saved from './pages/Saved.jsx'
import Profile from './pages/Profile.jsx'

// The listing flow pulls in the map library, so it loads only when opened.
const RentOutWizard = lazy(() => import('./pages/rent-out/RentOutWizard.jsx'))
// The search map pulls in MapLibre, so it also loads only when opened.
const FindParking = lazy(() => import('./pages/FindParking.jsx'))
const SpotPage = lazy(() => import('./pages/SpotPage.jsx'))
const MySpacesMap = lazy(() => import('./pages/MySpacesMap.jsx'))
const pageFallback = <div className="grid min-h-[50dvh] place-items-center text-mist-500">Loading…</div>

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login key="login" />} />
      <Route path="/signup" element={<Login key="signup" mode="signup" />} />
      <Route path="/welcome" element={<Welcome />} />

      <Route element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="analytics" element={<Analytics />} />
          <Route
            path="analytics/map"
            element={
              <Suspense fallback={pageFallback}>
                <MySpacesMap />
              </Suspense>
            }
          />
          <Route path="bookings" element={<MyBookings />} />
          <Route path="saved" element={<Saved />} />
          <Route path="profile" element={<Profile />} />
          <Route
            path="search"
            element={
              <Suspense fallback={pageFallback}>
                <FindParking />
              </Suspense>
            }
          />
          <Route
            path="spots/:id"
            element={
              <Suspense fallback={pageFallback}>
                <SpotPage />
              </Suspense>
            }
          />
          <Route path="spots/:id/book" element={<Checkout />} />
        </Route>
        {/* Full-screen flow, outside the dashboard shell */}
        <Route
          path="rent-out"
          element={
            <Suspense fallback={<div className="grid min-h-dvh place-items-center text-mist-500">Loading…</div>}>
              <RentOutWizard />
            </Suspense>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
