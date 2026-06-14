import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingScreen } from './ui';

/**
 * Mirrors the zama login journey:
 *   not signed in        → /login
 *   signed in, no club   → /setup     (create or join a stokvel)
 *   adminOnly + member   → /app       (members can't reach admin pages)
 */
export default function ProtectedRoute({
  children, adminOnly = false,
}: { children: JSX.Element; adminOnly?: boolean }) {
  const { loading, session, memberships, isAdmin } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!session) return <Navigate to="/login" replace />;
  if (memberships.length === 0) return <Navigate to="/setup" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/app" replace />;

  return children;
}
