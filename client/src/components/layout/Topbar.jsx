import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Bell, LogOut, GraduationCap, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Badge from '../ui/Badge';

const ROUTE_TITLES = {
  '/overview': 'Overview',
  '/planner': 'Campaign Planner',
  '/campaigns': 'Campaigns',
  '/studio': 'Draft Studio',
  '/compliance': 'Compliance Center',
  '/launches': 'Launch History',
  '/audit-logs': 'Audit Logs',
  '/settings': 'Settings',
};

export default function Topbar({ onOpenMenu }) {
  const { user, logout, isMarketing } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const segments = location.pathname.split('/').filter(Boolean);
  const basePath = `/${segments[0] || 'overview'}`;
  const pageTitle = ROUTE_TITLES[basePath] || 'Workspace';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 font-semibold text-slate-500">
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            Connected University
          </span>
          <ChevronRight className="hidden sm:block h-4 w-4 text-slate-300 shrink-0" />
          <span className="font-semibold text-slate-900 truncate">{pageTitle}</span>
          {segments[1] && (
            <>
              <ChevronRight className="h-4 w-4 text-slate-300 shrink-0 hidden md:block" />
              <span className="text-slate-500 text-xs font-mono truncate hidden md:inline">
                {segments[1].slice(0, 8)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right: Notification + User + Role + Logout */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => navigate(isMarketing ? '/compliance' : '/settings')}
          className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
          aria-label="Notifications"
          title={isMarketing ? 'View Compliance Center' : 'Account settings'}
        >
          <Bell className="h-4 w-4" />
          {isMarketing && (
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
          )}
        </button>

        <div className="hidden sm:block h-6 w-px bg-slate-200" />

        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {(user?.name || 'U')
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="hidden md:block leading-tight">
            <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
            <p className="text-[11px] text-slate-500">{user?.email}</p>
          </div>
          <Badge tone={isMarketing ? 'indigo' : 'amber'} className="hidden sm:inline-flex">
            {isMarketing ? 'Marketing' : 'Admissions Advisor'}
          </Badge>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-200 transition"
          aria-label="Log out"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
