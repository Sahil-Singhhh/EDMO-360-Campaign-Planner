import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Sparkles,
  FileText,
  Rocket,
  CheckCircle2,
  Calendar,
  Users,
  DollarSign,
  Target,
  ShieldCheck,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import {
  CAMPAIGN_STATUS_META,
  PLAN_STATUS_META,
  ASSET_STATUS_META,
  CHANNEL_META,
} from '../lib/constants';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/Skeleton';

export default function CampaignDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [campaign, setCampaign] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/campaigns/${id}`);
        setCampaign(data.campaign);
        setAssets(data.assets || []);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load campaign workspace.'));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <PageSkeleton />;
  if (error || !campaign) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold text-rose-600">{error || 'Campaign not found.'}</p>
        <Button className="mt-4" variant="secondary" onClick={() => navigate('/campaigns')}>
          Back to Campaigns
        </Button>
      </Card>
    );
  }

  const cStatus = CAMPAIGN_STATUS_META[campaign.campaignStatus] || { label: campaign.campaignStatus, tone: 'slate' };
  const pStatus = PLAN_STATUS_META[campaign.planStatus] || { label: campaign.planStatus, tone: 'slate' };
  const isLaunched = campaign.campaignStatus === 'LAUNCHED';
  const approvedAssets = assets.filter((a) => a.status === 'APPROVED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/campaigns')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Campaigns
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{campaign.title}</h1>
            <Badge tone={cStatus.tone} dot>{cStatus.label}</Badge>
            <Badge tone={pStatus.tone}>{pStatus.label}</Badge>
            {campaign.isDemoData && <Badge tone="slate">Demo Data</Badge>}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            {campaign.program} • {campaign.eventType} • Targeted for {campaign.audience}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isLaunched && (
            <Button
              variant="secondary"
              icon={Edit3}
              onClick={() => navigate(`/planner?campaignId=${campaign._id}`)}
            >
              Edit Brief / Plan
            </Button>
          )}
          {campaign.planStatus === 'APPROVED' && (
            <Button
              variant="subtle"
              icon={FileText}
              onClick={() => navigate(`/studio?campaignId=${campaign._id}`)}
            >
              Draft Studio
            </Button>
          )}
          {campaign.planStatus === 'APPROVED' && !isLaunched && (
            <Button icon={Rocket} onClick={() => navigate(`/launches?campaignId=${campaign._id}`)}>
              Launch Center
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Event Date</p>
            <p className="text-sm font-bold text-slate-900">{formatDate(campaign.eventDate)}</p>
            <p className="text-[11px] text-slate-500">{campaign.eventTime} ({campaign.timezone})</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <DollarSign className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Paid Budget</p>
            <p className="text-sm font-bold text-slate-900">{formatCurrency(campaign.paidBudget)}</p>
            <p className="text-[11px] text-slate-500">
              {formatCurrency(campaign.planSummary?.allocatedPaidBudget || 0)} allocated
            </p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Registration Goal</p>
            <p className="text-sm font-bold text-slate-900">{formatNumber(campaign.registrationGoal)}</p>
            <p className="text-[11px] text-slate-500">
              {formatNumber(campaign.planSummary?.selectedEstimatedRegistrations || 0)} est. ({campaign.planSummary?.goalProgressPercent || 0}%)
            </p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Asset Approvals</p>
            <p className="text-sm font-bold text-slate-900">
              {approvedAssets} / {assets.length} Approved
            </p>
            <p className="text-[11px] text-slate-500">{campaign.selectedChannels?.length || 0} selected channels</p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Selected Channels */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Channel Plan & Budget Breakdown"
            subtitle="Server-verified recommendation calculations"
          />
          <CardBody className="p-0 overflow-x-auto">
            {campaign.recommendations?.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-500 mb-3">No channel recommendations generated yet.</p>
                <Button size="sm" icon={Sparkles} onClick={() => navigate(`/planner?campaignId=${campaign._id}`)}>
                  Generate Recommendations
                </Button>
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3">Channel</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Budget</th>
                    <th className="px-4 py-3 text-right">CPR</th>
                    <th className="px-4 py-3 text-right">Est. Regs</th>
                    <th className="px-6 py-3">Selected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {campaign.recommendations.map((rec) => (
                    <tr key={rec.channel} className={rec.selected ? 'bg-white' : 'bg-slate-50/40 text-slate-400'}>
                      <td className="px-6 py-3 font-semibold text-slate-900">
                        {CHANNEL_META[rec.channel]?.label || rec.label}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={rec.classification === 'PAID' ? 'indigo' : 'emerald'}>
                          {rec.classification}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{formatCurrency(rec.budget)}</td>
                      <td className="px-4 py-3 text-right">{rec.classification === 'PAID' ? `$${rec.costPerRegistration}` : '$0'}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatNumber(rec.estimatedRegistrations)}</td>
                      <td className="px-6 py-3">
                        {rec.selected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                          </span>
                        ) : (
                          <span className="text-xs">Skipped</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardBody>
        </Card>

        {/* Assets Summary */}
        <Card>
          <CardHeader
            title="Campaign Assets"
            subtitle="Status & compliance"
            action={
              campaign.planStatus === 'APPROVED' && (
                <button
                  type="button"
                  onClick={() => navigate(`/studio?campaignId=${campaign._id}`)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Open Studio
                </button>
              )
            }
          />
          <CardBody className="space-y-2.5">
            {assets.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {campaign.planStatus === 'APPROVED'
                  ? 'Ready to generate assets in Draft Studio.'
                  : 'Approve the campaign plan to unlock asset generation.'}
              </p>
            ) : (
              assets.map((asset) => {
                const aMeta = ASSET_STATUS_META[asset.status] || { label: asset.status, tone: 'slate' };
                return (
                  <div key={asset._id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{asset.title}</p>
                      <p className="text-[11px] text-slate-500">{asset.generatedBy}</p>
                    </div>
                    <Badge tone={aMeta.tone}>{aMeta.label}</Badge>
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>
      </div>

      {/* Brief details */}
      <Card>
        <CardHeader title="Brief Details" subtitle="Context used by the recommendation engine and content generator" />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Description</p>
            <p className="text-slate-700 leading-relaxed">{campaign.description || 'No description provided.'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Additional Instructions</p>
            <p className="text-slate-700 leading-relaxed">
              {campaign.additionalInstructions || 'No additional instructions provided.'}
            </p>
            {campaign.registrationUrl && (
              <p className="text-xs text-indigo-600 mt-3 truncate">URL: {campaign.registrationUrl}</p>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
