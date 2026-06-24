import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingScreen } from './ui';

/**
 * Mirrors the zama login journey:
 *   not signed in          → /login
 *   signed in, no club     → /setup     (create or join a stokvel)
 *   adminOnly + member     → /app       (members can't reach admin pages)
 *   superAdminOnly + !ops  → /app       (operator-only tools; no club required)
 */
export default function ProtectedRoute({
  children, adminOnly = false, superAdminOnly = false,
}: { children: JSX.Element; adminOnly?: boolean; superAdminOnly?: boolean }) {
  const { loading, session, memberships, isAdmin, isSuperAdmin } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!session) return <Navigate to="/login" replace />;

  // Operator tools (e.g. the email test console) don't require a club membership.
  if (superAdminOnly) {
    return isSuperAdmin ? children : <Navigate to="/app" replace />;
  }

  if (memberships.length === 0) return <Navigate to="/setup" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/app" replace />;

  return children;
}
