import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Megaphone, Calendar, DollarSign, Users, ArrowRight } from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { CAMPAIGN_STATUS_META, PLAN_STATUS_META } from '../lib/constants';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/Skeleton';

export default function CampaignsPage() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get('/campaigns', { params });
      setCampaigns(data.campaigns || []);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load campaigns.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchCampaigns, 180);
    return () => clearTimeout(timer);
  }, [fetchCampaigns]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Campaigns</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage briefs, recommendations, assets, approvals, and simulated launches.
          </p>
        </div>
        <Button icon={Plus} onClick={() => navigate('/planner')}>
          Create Campaign Brief
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, program, or event type..."
            className="edmo-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="edmo-input sm:w-56"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PLAN_APPROVED">Plan Approved</option>
          <option value="ASSETS_IN_REVIEW">Assets in Review</option>
          <option value="READY_TO_LAUNCH">Ready to Launch</option>
          <option value="LAUNCHED">Launched</option>
        </select>
      </Card>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <PageSkeleton />
      ) : campaigns.length === 0 ? (
        <Card>
          <EmptyState
            icon={Megaphone}
            title="No matching campaigns found"
            description="Create a new campaign brief or adjust your search and status filters."
            action={
              <Button icon={Plus} onClick={() => navigate('/planner')}>
                Create Campaign
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {campaigns.map((c) => {
            const cStatus = CAMPAIGN_STATUS_META[c.campaignStatus] || { label: c.campaignStatus, tone: 'slate' };
            const pStatus = PLAN_STATUS_META[c.planStatus] || { label: c.planStatus, tone: 'slate' };
            const assetSum = c.assetSummary || { total: 0, approved: 0, blocked: 0 };

            return (
              <Card key={c._id} className="p-5 flex flex-col justify-between hover:shadow-elevated transition">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={cStatus.tone} dot>{cStatus.label}</Badge>
                      <Badge tone={pStatus.tone}>{pStatus.label}</Badge>
                      {c.isDemoData && <Badge tone="slate">Demo</Badge>}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-3 leading-snug">{c.title}</h3>
                  <p className="text-xs font-medium text-indigo-600 mt-0.5">
                    {c.program} • {c.eventType}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                    {c.description || `Targeted for ${c.audience}.`}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> Date
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">{formatDate(c.eventDate)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 flex items-center gap-1">
                        <DollarSign className="h-3 w-3" /> Budget
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">{formatCurrency(c.paidBudget)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 flex items-center gap-1">
                        <Users className="h-3 w-3" /> Goal
                      </span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">{formatNumber(c.registrationGoal)}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{c.selectedChannels?.length || 0} channel(s) selected</span>
                    <span>
                      {assetSum.total > 0
                        ? `${assetSum.approved}/${assetSum.total} assets approved${assetSum.blocked > 0 ? ` (${assetSum.blocked} blocked)` : ''}`
                        : 'No assets yet'}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 pt-4 border-t border-slate-100">
                  <Button
                    variant="subtle"
                    size="sm"
                    className="flex-1"
                    onClick={() => navigate(`/campaigns/${c._id}`)}
                  >
                    Open Workspace <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                  {c.planStatus === 'APPROVED' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/studio?campaignId=${c._id}`)}
                    >
                      Studio
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
