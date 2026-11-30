import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from '@/lib/session'
import AppShell from '@/layouts/AppShell'
import Login from '@/modules/Login'
import Dashboard from '@/modules/Dashboard'
import Studies from '@/modules/Studies'
import Participants from '@/modules/Participants'
import Instruments from '@/modules/Instruments'
import Collect from '@/modules/Collect'
import Interviews from '@/modules/Interviews'
import Photovoice from '@/modules/Photovoice'
import Lab from '@/modules/Lab'
import Inventory from '@/modules/Inventory'
import Organisation from '@/modules/Organisation'
import Analysis from '@/modules/Analysis'
import Indicators from '@/modules/Indicators'

function Guard() {
  const { user, loading } = useSession()
  if (loading) return <div className="empty"><p>Loading…</p></div>
  if (!user) return <Navigate to="/login" replace />
  return <AppShell />
}

export default function App() {
  return (
    <SessionProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Guard />}>
            <Route index element={<Dashboard />} />
            <Route path="studies" element={<Studies />} />
            <Route path="participants" element={<Participants />} />
            <Route path="instruments" element={<Instruments />} />
            <Route path="collect" element={<Collect />} />
            <Route path="interviews" element={<Interviews />} />
            <Route path="photovoice" element={<Photovoice />} />
            <Route path="lab" element={<Lab />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="organisation" element={<Organisation />} />
            <Route path="analysis" element={<Analysis />} />
            <Route path="indicators" element={<Indicators />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </SessionProvider>
  )
}
