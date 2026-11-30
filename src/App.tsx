import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';

import Landing from './pages/Landing';
import OpenSource from './pages/OpenSource';
import Login from './pages/Login';
import Signup from './pages/Signup';
import SetupWizard from './pages/SetupWizard';
import ChooseClub, { CLUB_CHOSEN_KEY } from './pages/ChooseClub';

import Dashboard from './pages/admin/Dashboard';
import Members from './pages/admin/Members';
import Goals from './pages/admin/Goals';
import Contributions from './pages/admin/Contributions';
import Penalties from './pages/admin/Penalties';
import Deductions from './pages/admin/Deductions';
import Analytics from './pages/admin/Analytics';
import Events from './pages/admin/Events';
import Operations from './pages/admin/Operations';
import Settings from './pages/admin/Settings';
import EmailTest from './pages/admin/EmailTest';
import Documents from './pages/Documents';
import MemberHome from './pages/member/MemberHome';
import MyContributions from './pages/member/MyContributions';
import Profile from './pages/member/Profile';

function Home() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Dashboard /> : <MemberHome />;
}

/** Force multi-club users to pick a club once per browser session. */
function ChooseClubGate() {
  const { memberships } = useAuth();
  const chosen = sessionStorage.getItem(CLUB_CHOSEN_KEY);
  if (memberships.length > 1 && !chosen) return <Navigate to="/choose-club" replace />;
  return <AppLayout />;
}

export default function App() {
  const { session } = useAuth();

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={session ? <Navigate to="/app" replace /> : <Landing />} />
      <Route path="/open-source" element={<OpenSource />} />
      {/* Old subscription pricing page was retired — keep old links working. */}
      <Route path="/pricing" element={<Navigate to="/open-source" replace />} />
      <Route path="/login" element={session ? <Navigate to="/app" replace /> : <Login />} />
      <Route path="/signup" element={session ? <Navigate to="/app" replace /> : <Signup />} />
      <Route path="/setup" element={<SetupWizard />} />
      <Route path="/choose-club" element={<ProtectedRoute><ChooseClub /></ProtectedRoute>} />

      {/* Protected app shell */}
      <Route path="/app" element={<ProtectedRoute><ChooseClubGate /></ProtectedRoute>}>
        <Route index element={<Home />} />
        <Route path="me" element={<Profile />} />
        <Route path="my-contributions" element={<MyContributions />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="documents" element={<Documents />} />
        <Route path="events" element={<Events />} />
        <Route path="operations" element={<Operations />} />

        {/* Admin-only */}
        <Route path="members" element={<ProtectedRoute adminOnly><Members /></ProtectedRoute>} />
        <Route path="goals" element={<ProtectedRoute adminOnly><Goals /></ProtectedRoute>} />
        <Route path="contributions" element={<ProtectedRoute adminOnly><Contributions /></ProtectedRoute>} />
        <Route path="penalties" element={<ProtectedRoute adminOnly><Penalties /></ProtectedRoute>} />
        <Route path="deductions" element={<ProtectedRoute adminOnly><Deductions /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute adminOnly><Settings /></ProtectedRoute>} />

        {/* Super-admin operator tools */}
        <Route path="email-test" element={<ProtectedRoute superAdminOnly><EmailTest /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
