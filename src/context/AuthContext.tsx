import {
  createContext, useContext, useEffect, useState, useCallback, type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { getMyMemberships } from '../lib/clubs';
import { setActiveCurrency } from '../lib/currency';
import { isSuperAdmin as checkSuperAdmin } from '../lib/superAdmin';
import type { Membership, AccessRole } from '../lib/types';

const ACTIVE_CLUB_KEY = 'stokvelsaka.activeClubId';

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  memberships: Membership[];
  activeMembership: Membership | null;
  role: AccessRole | null;
  isAdmin: boolean;          // effective: admin AND not previewing as member
  isClubAdmin: boolean;      // the member's actual access role for this club
  isSuperAdmin: boolean;     // platform operator (allowlisted email) — sees operator tools
  viewAsMember: boolean;
  setViewAsMember: (v: boolean) => void;
  setActiveClub: (clubId: string) => void;
  refreshMemberships: () => Promise<Membership[]>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeClubId, setActiveClubId] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_CLUB_KEY)
  );
  const [viewAsMember, setViewAsMember] = useState(false);

  const loadMemberships = useCallback(async () => {
    const ms = await getMyMemberships();
    setMemberships(ms);
    setActiveClubId((prev) => {
      if (prev && ms.some((m) => m.club_id === prev)) return prev;
      const next = ms[0]?.club_id ?? null;
      if (next) localStorage.setItem(ACTIVE_CLUB_KEY, next);
      return next;
    });
    return ms;
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await loadMemberships();
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_e, s) => {
      setSession(s);
      if (s) {
        // Keep the loading screen up until memberships resolve, otherwise the
        // router briefly sees session + empty memberships and flashes /setup.
        setLoading(true);
        await loadMemberships();
      } else {
        setMemberships([]);
        setActiveClubId(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadMemberships]);

  const setActiveClub = useCallback((clubId: string) => {
    localStorage.setItem(ACTIVE_CLUB_KEY, clubId);
    setActiveClubId(clubId);
    setViewAsMember(false); // role may differ in the new club
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    localStorage.removeItem(ACTIVE_CLUB_KEY);
  }, []);

  const activeMembership =
    memberships.find((m) => m.club_id === activeClubId) ?? memberships[0] ?? null;

  // Keep the app-wide money formatter aligned with the active club's currency.
  setActiveCurrency(activeMembership?.club?.default_currency);

  const isClubAdmin = activeMembership?.role === 'admin';

  const value: AuthState = {
    session,
    user: session?.user ?? null,
    loading,
    memberships,
    activeMembership,
    role: activeMembership?.role ?? null,
    isAdmin: isClubAdmin && !viewAsMember,
    isClubAdmin,
    isSuperAdmin: checkSuperAdmin(session?.user?.email),
    viewAsMember,
    setViewAsMember,
    setActiveClub,
    refreshMemberships: loadMemberships,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
