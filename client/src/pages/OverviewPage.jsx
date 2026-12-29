import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Megaphone,
  Rocket,
  FileEdit,
  Clock,
  DollarSign,
  Users,
  Plus,
  ShieldCheck,
  ArrowRight,
  Info,
  ShieldAlert,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CAMPAIGN_STATUS_META, CHANNEL_META, AUDIT_ACTION_LABELS } from '../lib/constants';
import { formatCurrency, formatNumber, formatDate, formatRelativeTime, humanizeStatus } from '../lib/format';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/Skeleton';

const STATUS_COLORS = {
  DRAFT: '#94a3b8',
  PLAN_APPROVED: '#6366f1',
  ASSETS_IN_REVIEW: '#f59e0b',
  READY_TO_LAUNCH: '#7c3aed',
  LAUNCHED: '#10b981',
};

export default function OverviewPage() {
  const { isMarketing, user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(isMarketing);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isMarketing) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/dashboard/stats');
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, 'Failed to load dashboard overview.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMarketing]);

  if (!isMarketing) {
    return (
      <div className="space-y-6">
        <div className="edmo-card p-8 bg-gradient-to-br from-white via-white to-amber-50/40">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <div>
              <Badge tone="amber" className="mb-2">Admissions Advisor Portal</Badge>
              <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Your Admissions Advisor account does not have permission to access the campaign planner, draft studio, compliance approvals, audit logs, or protected campaign APIs. Requests to restricted endpoints are blocked server-side with HTTP 403.
              </p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Role Enforcement', desc: 'All restricted API endpoints validate JWT claims and enforce MARKETING role server-side.' },
              { title: 'Campaign Isolation', desc: 'Admissions Advisors cannot view briefs, edit budgets, approve assets, or trigger launches.' },
              { title: 'Account Settings', desc: 'Review your profile details, active role badge, and institutional compliance rules in Settings.' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Button variant="secondary" onClick={() => navigate('/settings')}>
              View Settings & Compliance Policy
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <PageSkeleton />;

  if (error) {
    return (
      <div className="edmo-card p-8 text-center">
        <p className="text-sm font-semibold text-rose-600">{error}</p>
        <Button className="mt-4" variant="secondary" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  const stats = data?.stats || {};
  const charts = data?.charts || {};
  const recentCampaigns = data?.recentCampaigns || [];
  const recentlyLaunched = data?.recentlyLaunched || [];
  const recentActivity = data?.recentActivity || [];

  if (stats.totalCampaigns === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard Overview</h1>
            <p className="text-sm text-slate-500 mt-0.5">Connected University campaign planning & approval summary</p>
          </div>
        </div>
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No campaigns created yet"
            description="Start by creating your first event campaign brief. EDMO 360 will generate channel recommendations, contextual assets, and compliance validations automatically."
            action={
              <Button icon={Plus} onClick={() => navigate('/planner')}>
                Create Campaign
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard Overview</h1>
            {stats.hasDemoData && (
              <Badge tone="indigo" className="text-[11px]">
                <Info className="h-3 w-3" />
                Includes Seeded Demo Data
              </Badge>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time metrics pulled directly from Connected University’s MongoDB workspace.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" icon={ShieldCheck} onClick={() => navigate('/compliance')}>
            Compliance Center
          </Button>
          <Button icon={Plus} onClick={() => navigate('/planner')}>
            New Campaign
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total Campaigns" value={formatNumber(stats.totalCampaigns)} icon={Megaphone} accent="indigo" />
        <StatCard label="Active / Launched" value={formatNumber(stats.activeCampaigns)} icon={Rocket} accent="emerald" />
        <StatCard label="Draft Campaigns" value={formatNumber(stats.draftCampaigns)} icon={FileEdit} accent="sky" />
        <StatCard
          label="Pending Approvals"
          value={formatNumber(stats.pendingApprovals)}
          hint={stats.blockedAssets > 0 ? `${stats.blockedAssets} blocked` : 'All compliant'}
          icon={Clock}
          accent={stats.blockedAssets > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          label="Allocated Budget"
          value={formatCurrency(stats.totalAllocatedBudget)}
          hint="Paid channels only"
          icon={DollarSign}
          accent="violet"
        />
        <StatCard
          label="Est. Registrations"
          value={formatNumber(stats.totalEstimatedRegistrations)}
          hint="Assumption-based"
          icon={Users}
          accent="indigo"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Budget Allocation by Campaign"
            subtitle="Planned paid budget vs. currently selected paid channel allocations"
          />
          <CardBody className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.budgetByCampaign || []} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(v, name) => [formatCurrency(v), name === 'paidBudget' ? 'Brief Budget' : 'Allocated']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="paidBudget" name="paidBudget" fill="#e0e7ff" radius={[6, 6, 0, 0]} />
                <Bar dataKey="allocated" name="allocated" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Campaign Status Distribution"
            subtitle="Lifecycle stage across all campaigns"
          />
          <CardBody className="h-[290px] flex flex-col justify-between">
            <div className="h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.statusDistribution || []}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {(charts.statusDistribution || []).map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#6366f1'} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [val, humanizeStatus(name)]}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {(charts.statusDistribution || []).map((entry) => (
                <span key={entry.status} className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 font-medium">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[entry.status] || '#6366f1' }}
                  />
                  {humanizeStatus(entry.status)} ({entry.count})
                </span>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Channel Distribution & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Channel Distribution"
            subtitle="Estimated registrations by selected marketing channel (planning assumptions)"
          />
          <CardBody className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(charts.channelDistribution || []).map((c) => ({
                  ...c,
                  shortLabel: CHANNEL_META[c.channel]?.short || c.label,
                }))}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="shortLabel"
                  type="category"
                  width={98}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(val) => [`${formatNumber(val)} est. regs`, 'Estimated']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="estimatedRegistrations" fill="#7c3aed" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Activity"
            subtitle="Latest immutable audit entries"
            action={
              <button
                type="button"
                onClick={() => navigate('/audit-logs')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all
              </button>
            }
          />
          <CardBody className="p-0">
            <ul className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
              {recentActivity.map((log) => (
                <li key={log._id} className="px-5 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {AUDIT_ACTION_LABELS[log.action] || log.action}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{log.userEmail}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      {/* Recent Campaigns Table + Recently Launched */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader
            title="Recent Campaigns"
            subtitle="Select a campaign to edit plan, review assets, or launch"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/campaigns')}>
                All campaigns <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Campaign</th>
                  <th className="px-4 py-3">Program</th>
                  <th className="px-4 py-3">Event Date</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                  <th className="px-4 py-3">Assets</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentCampaigns.map((c) => {
                  const statusMeta = CAMPAIGN_STATUS_META[c.campaignStatus] || { label: c.campaignStatus, tone: 'slate' };
                  return (
                    <tr
                      key={c._id}
                      onClick={() => navigate(`/campaigns/${c._id}`)}
                      className="hover:bg-slate-50/90 cursor-pointer transition"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{c.title}</span>
                          {c.isDemoData && <Badge tone="slate" className="text-[10px]">Demo</Badge>}
                        </div>
                        <span className="text-xs text-slate-500">{c.eventType}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">{c.program}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDate(c.eventDate)}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-800 text-right">
                        {formatCurrency(c.paidBudget)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {c.totalAssets > 0 ? `${c.approvedAssets}/${c.totalAssets} approved` : 'Not generated'}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge tone={statusMeta.tone} dot>{statusMeta.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recently Launched"
            subtitle="Simulated launch records"
            action={
              <button
                type="button"
                onClick={() => navigate('/launches')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                History
              </button>
            }
          />
          <CardBody className="space-y-3">
            {recentlyLaunched.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No campaigns have been launched yet.</p>
            ) : (
              recentlyLaunched.map((launch) => (
                <div key={launch._id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{launch.campaignTitle}</p>
                    <Badge tone="emerald">Simulated</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {launch.program} • {launch.selectedChannels.length} channels • {launch.approvedAssetCount} assets
                  </p>
                  <div className="flex items-center justify-between mt-2 text-[11px] text-slate-600">
                    <span className="font-semibold">{formatCurrency(launch.allocatedPaidBudget)}</span>
                    <span>{formatRelativeTime(launch.launchedAt)}</span>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
