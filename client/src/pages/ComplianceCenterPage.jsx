import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { ASSET_STATUS_META } from '../lib/constants';
import { formatDateTime } from '../lib/format';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/Skeleton';

export default function ComplianceCenterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState({ total: 0, approved: 0, blocked: 0, needsReview: 0 });
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [revalidatingId, setRevalidatingId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const { data } = await api.get('/assets');
      setAssets(data.assets || []);
      setSummary(data.summary || { total: 0, approved: 0, blocked: 0, needsReview: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load compliance records.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRevalidate = async (assetId) => {
    setRevalidatingId(assetId);
    try {
      const { data } = await api.post(`/assets/${assetId}/validate`);
      await loadData();
      if (data.complianceResults.isCompliant) {
        toast.success('Compliance check passed.');
      } else {
        toast.error(`Compliance check failed (${data.complianceResults.failedChecks.length} issue(s)).`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Revalidation failed.'));
    } finally {
      setRevalidatingId(null);
    }
  };

  if (loading) return <PageSkeleton />;

  const filtered = assets.filter((a) => {
    if (filter === 'BLOCKED') return a.status === 'BLOCKED' || !a.complianceResults?.isCompliant;
    if (filter === 'NEEDS_REVIEW') return a.status === 'NEEDS_REVIEW';
    if (filter === 'APPROVED') return a.status === 'APPROVED';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Compliance Center</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Centralized server-side policy verification for Google limits, prohibited claims, email consent, and completeness.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {['ALL', 'BLOCKED', 'NEEDS_REVIEW', 'APPROVED'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === f
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f === 'ALL' ? 'All' : f.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Assets" value={summary.total} icon={ShieldCheck} accent="indigo" />
        <StatCard label="Approved" value={summary.approved} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Blocked Violations" value={summary.blocked} icon={XCircle} accent="rose" />
        <StatCard label="Needs Review" value={summary.needsReview} icon={AlertTriangle} accent="amber" />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShieldCheck}
            title="No assets match this compliance filter"
            description="Generate assets from Draft Studio or switch filters to review other items."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((asset) => {
            const comp = asset.complianceResults || {};
            const aMeta = ASSET_STATUS_META[asset.status] || { label: asset.status, tone: 'slate' };
            const campaign = asset.campaignId || {};

            return (
              <Card key={asset._id} className="overflow-hidden">
                <CardHeader
                  title={
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{asset.title}</span>
                      <Badge tone={aMeta.tone} dot>{aMeta.label}</Badge>
                      {comp.isCompliant ? (
                        <Badge tone="emerald">Checks Passed</Badge>
                      ) : (
                        <Badge tone="rose">{comp.failedChecks?.length || 0} Failed Check(s)</Badge>
                      )}
                    </div>
                  }
                  subtitle={`Campaign: ${campaign.title || '—'} • Last validated: ${formatDateTime(comp.validatedAt)}`}
                  action={
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={RefreshCw}
                        loading={revalidatingId === asset._id}
                        onClick={() => handleRevalidate(asset._id)}
                      >
                        Revalidate
                      </Button>
                      {campaign._id && (
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={ExternalLink}
                          onClick={() => navigate(`/studio?campaignId=${campaign._id}`)}
                        >
                          Edit in Studio
                        </Button>
                      )}
                    </div>
                  }
                />
                <CardBody className="space-y-3">
                  {(comp.failedChecks || []).length > 0 && (
                    <div className="space-y-2">
                      {comp.failedChecks.map((fc, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                          <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">{fc.label}</span>
                            {fc.field && (
                              <span className="ml-1.5 font-mono text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">
                                {fc.field}
                              </span>
                            )}
                            <p className="mt-0.5">{fc.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {(comp.warnings || []).length > 0 && (
                    <div className="space-y-2">
                      {comp.warnings.map((w, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          <span><strong>{w.label}:</strong> {w.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {(comp.passedChecks || []).map((pc, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-100 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {pc.label}
                      </span>
                    ))}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
