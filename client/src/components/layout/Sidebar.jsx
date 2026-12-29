import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Megaphone,
  FileText,
  ShieldCheck,
  Rocket,
  History,
  Settings,
  GraduationCap,
  X,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard, marketingOnly: false },
  { to: '/planner', label: 'Campaign Planner', icon: Sparkles, marketingOnly: true },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone, marketingOnly: true },
  { to: '/studio', label: 'Draft Studio', icon: FileText, marketingOnly: true },
  { to: '/compliance', label: 'Compliance Center', icon: ShieldCheck, marketingOnly: true },
  { to: '/launches', label: 'Launch History', icon: Rocket, marketingOnly: true },
  { to: '/audit-logs', label: 'Audit Logs', icon: History, marketingOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings, marketingOnly: false },
];

export default function Sidebar({ open, onClose }) {
  const { isMarketing } = useAuth();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-950 text-slate-300 flex flex-col border-r border-slate-800/80 transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-900/40 shrink-0">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white tracking-tight truncate">EDMO 360</p>
              <p className="text-[11px] text-slate-400 truncate">Connected University</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const restricted = item.marketingOnly && !isMarketing;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600/90 to-violet-600/80 text-white shadow-sm'
                      : restricted
                      ? 'text-slate-500 hover:bg-slate-900 hover:text-slate-400'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {restricted && <Lock className="h-3.5 w-3.5 text-slate-600 shrink-0" />}
              </NavLink>
            );
          })}
        </nav>

        {/* Institution Footer */}
        <div className="p-4 border-t border-slate-800/80">
          <div className="rounded-xl bg-navy-900 border border-slate-800 p-3">
            <p className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider">
              Governance Mode
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Server-side RBAC, compliance gates & simulated launch active.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
