import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import SetupWizard from './pages/SetupWizard';

import Dashboard from './pages/admin/Dashboard';
import Members from './pages/admin/Members';
import Goals from './pages/admin/Goals';
import Contributions from './pages/admin/Contributions';
import Penalties from './pages/admin/Penalties';
import Deductions from './pages/admin/Deductions';
import Events from './pages/admin/Events';
import Operations from './pages/admin/Operations';
import Settings from './pages/admin/Settings';
import MemberHome from './pages/member/MemberHome';
import MyContributions from './pages/member/MyContributions';
import Profile from './pages/member/Profile';

function Home() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Dashboard /> : <MemberHome />;
}

export default function App() {
  const { session } = useAuth();

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={session ? <Navigate to="/app" replace /> : <Landing />} />
      <Route path="/login" element={session ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/signup" element={session ? <Navigate to="/app" replace /> : <Signup />} />
      <Route path="/setup" element={<SetupWizard />} />

      {/* Protected app shell */}
      <Route path="/app" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Home />} />
        <Route path="me" element={<Profile />} />
        <Route path="my-contributions" element={<MyContributions />} />
        <Route path="events" element={<Events />} />
        <Route path="operations" element={<Operations />} />

        {/* Admin-only */}
        <Route path="members" element={<ProtectedRoute adminOnly><Members /></ProtectedRoute>} />
        <Route path="goals" element={<ProtectedRoute adminOnly><Goals /></ProtectedRoute>} />
        <Route path="contributions" element={<ProtectedRoute adminOnly><Contributions /></ProtectedRoute>} />
        <Route path="penalties" element={<ProtectedRoute adminOnly><Penalties /></ProtectedRoute>} />
        <Route path="deductions" element={<ProtectedRoute adminOnly><Deductions /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute adminOnly><Settings /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
