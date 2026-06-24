import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './ui';
import { ThemeToggle } from './ThemeToggle';
import { listBeneficiaries } from '../lib/api';
import {
  LayoutDashboard, Users, Target, Wallet, AlertTriangle, MinusCircle,
  CalendarHeart, ClipboardList, Settings, LogOut, Menu, X, UserCircle, ChevronDown,
  LineChart, Eye, Shield, AlertCircle, FileText, MailCheck,
} from 'lucide-react';

interface NavDef { to: string; label: string; icon: any; end?: boolean; badge?: string; }

const ADMIN_NAV: NavDef[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/members', label: 'Members', icon: Users },
  { to: '/app/goals', label: 'Goals', icon: Target },
  { to: '/app/contributions', label: 'Contributions', icon: Wallet },
  { to: '/app/penalties', label: 'Penalties', icon: AlertTriangle },
  { to: '/app/deductions', label: 'Deductions', icon: MinusCircle },
  { to: '/app/analytics', label: 'Analytics', icon: LineChart, badge: 'Alpha' },
  { to: '/app/events', label: 'Events', icon: CalendarHeart },
  { to: '/app/operations', label: 'Meetings', icon: ClipboardList },
  { to: '/app/documents', label: 'Documents', icon: FileText },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const MEMBER_NAV: NavDef[] = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/my-contributions', label: 'My contributions', icon: Wallet },
  { to: '/app/analytics', label: 'Analytics', icon: LineChart, badge: 'Alpha' },
  { to: '/app/events', label: 'Events', icon: CalendarHeart },
  { to: '/app/operations', label: 'Meetings', icon: ClipboardList },
  { to: '/app/documents', label: 'Documents', icon: FileText },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const { activeMembership, memberships, setActiveClub, isAdmin, isClubAdmin, isSuperAdmin, viewAsMember, setViewAsMember, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = [
    ...(isAdmin ? ADMIN_NAV : MEMBER_NAV),
    ...(isSuperAdmin ? [{ to: '/app/email-test', label: 'Email test', icon: MailCheck, badge: 'Ops' } as NavDef] : []),
  ];
  const club = activeMembership?.club;

  // Profile completeness — drives the badge on "My profile".
  const personalIncomplete = !!activeMembership && (
    !activeMembership.last_name || !activeMembership.email ||
    !activeMembership.phone || !activeMembership.id_number
  );
  const [benCount, setBenCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    if (activeMembership) {
      listBeneficiaries(activeMembership.club_id, activeMembership.id)
        .then((b) => active && setBenCount(b.length))
        .catch(() => active && setBenCount(0));
    }
    return () => { active = false; };
  }, [activeMembership?.id]);
  const profileFlag = personalIncomplete || benCount === 0;

  const NavItems = () => (
    <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
          className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <n.icon className="w-4.5 h-4.5 shrink-0" style={{ width: 18, height: 18 }} />
          <span className="flex-1">{n.label}</span>
          {n.badge && <span className="badge badge-amber">{n.badge}</span>}
        </NavLink>
      ))}
    </nav>
  );

  const sidebarBody = (
    <>
      <ClubSwitcher club={club?.name} logoUrl={club?.logo_url} memberships={memberships} onSwitch={setActiveClub} isAdmin={isAdmin} />
      {isClubAdmin && (
        <RoleSwitch viewAsMember={viewAsMember} onChange={(v) => { setViewAsMember(v); navigate('/app'); }} />
      )}
      <NavItems />
      <Footer
        onSignOut={() => signOut().then(() => navigate('/login'))}
        name={activeMembership?.first_name}
        profileFlag={profileFlag}
      />
    </>
  );

  return (
    <div className="min-h-screen flex bg-surface-raised dark:bg-gray-900">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 py-5">
        <div className="px-5 mb-6"><Logo /></div>
        {sidebarBody}
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-50 flex items-center justify-between px-4 h-14 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
        <Logo className="text-base" />
        <button onClick={() => setOpen(true)} className="btn btn-sm btn-ghost"><Menu className="w-5 h-5" /></button>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-[80] flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="relative w-64 flex flex-col bg-white dark:bg-gray-900 py-5 animate-slide-left">
            <div className="px-5 mb-6 flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pt-20 lg:pt-8 max-w-8xl mx-auto w-full">
        <Outlet />
      </main>
    </div>
  );
}

function ClubSwitcher({ club, logoUrl, memberships, onSwitch, isAdmin }: {
  club?: string; logoUrl?: string | null; memberships: any[]; onSwitch: (id: string) => void; isAdmin: boolean;
}) {
  return (
    <div className="px-3 mb-4">
      <div className="card p-3">
        <div className="flex items-center gap-2">
          {logoUrl ? (
            <img src={logoUrl} alt={`${club ?? 'Club'} logo`}
              className="w-8 h-8 rounded-lg object-contain bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shrink-0" />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
              {club?.[0]?.toUpperCase() ?? 'S'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{club ?? 'My stokvel'}</p>
            <span className={`badge ${isAdmin ? 'badge-brand' : 'badge-gray'}`}>{isAdmin ? 'Admin' : 'Member'}</span>
          </div>
        </div>
        {memberships.length > 1 && (
          <div className="relative mt-2">
            <select
              className="input input-sm pr-7 appearance-none"
              value={memberships.find((m) => m.club?.name === club)?.club_id}
              onChange={(e) => onSwitch(e.target.value)}>
              {memberships.map((m) => (
                <option key={m.club_id} value={m.club_id}>{m.club?.name}</option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Admins can preview the member experience without losing their access. */
function RoleSwitch({ viewAsMember, onChange }: { viewAsMember: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="px-3 mb-3">
      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-xs font-medium">
        <button
          onClick={() => onChange(false)}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors ${
            !viewAsMember ? 'bg-white dark:bg-gray-700 text-brand-600 dark:text-brand-300 shadow-xs' : 'text-gray-500'
          }`}>
          <Shield className="w-3.5 h-3.5" /> Admin
        </button>
        <button
          onClick={() => onChange(true)}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors ${
            viewAsMember ? 'bg-white dark:bg-gray-700 text-brand-600 dark:text-brand-300 shadow-xs' : 'text-gray-500'
          }`}>
          <Eye className="w-3.5 h-3.5" /> Member
        </button>
      </div>
    </div>
  );
}

function Footer({ onSignOut, name, profileFlag }: { onSignOut: () => void; name?: string; profileFlag: boolean }) {
  return (
    <div className="px-3 pt-3 mt-2 border-t border-gray-100 dark:border-gray-800 space-y-1">
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-2xs font-medium uppercase tracking-wider text-gray-400">Theme</span>
        <ThemeToggle />
      </div>
      <NavLink to="/app/me" className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
        <UserCircle className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
        <span className="flex-1">{name ?? 'My profile'}</span>
        {profileFlag && (
          <span className="badge badge-amber" title="Some profile details are missing">
            <AlertCircle className="w-3 h-3" /> Incomplete
          </span>
        )}
      </NavLink>
      <button onClick={onSignOut} className="nav-item w-full text-left">
        <LogOut className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} /> Sign out
      </button>
    </div>
  );
}
