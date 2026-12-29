import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Rocket,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  History,
  PartyPopper,
  FileText,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { CHANNEL_META } from '../lib/constants';
import { formatCurrency, formatNumber, formatDateTime, formatDate } from '../lib/format';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/Skeleton';

export default function LaunchCenterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [launches, setLaunches] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('campaignId') || '');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [justLaunched, setJustLaunched] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [campRes, launchRes] = await Promise.all([
        api.get('/campaigns'),
        api.get('/launches'),
      ]);
      const list = campRes.data.campaigns || [];
      setCampaigns(list);
      setLaunches(launchRes.data.launches || []);
      if (!selectedId && list.length > 0) {
        const candidate = list.find((c) => c.campaignStatus !== 'LAUNCHED') || list[0];
        setSelectedId(candidate._id);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load launch center.'));
    } finally {
      setLoading(false);
    }
  }, [selectedId, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get(`/campaigns/${selectedId}`);
        setDetail(data);
      } catch {
        setDetail(null);
      }
    })();
  }, [selectedId]);

  const handleConfirmLaunch = async () => {
    if (!selectedId) return;
    setLaunching(true);
    try {
      const { data } = await api.post(`/campaigns/${selectedId}/launch`, { confirmed: true });
      setConfirmOpen(false);
      setJustLaunched(data.launchRecord);
      toast.success('Simulated campaign launch completed!');
      await loadAll();
      const refreshed = await api.get(`/campaigns/${selectedId}`);
      setDetail(refreshed.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Launch gate blocked this campaign.'));
    } finally {
      setLaunching(false);
    }
  };

  if (loading) return <PageSkeleton />;

  const c = detail?.campaign;
  const assets = detail?.assets || [];

  const requiredChannels = c?.selectedChannels || [];
  const hasAllAds = requiredChannels.every((ch) => assets.some((a) => a.type === 'AD_COPY' && a.channel === ch));
  const hasLp = assets.some((a) => a.type === 'LANDING_PAGE');
  const hasForm = assets.some((a) => a.type === 'REGISTRATION_FORM');
  const allAssetsApproved = assets.length > 0 && assets.every((a) => a.status === 'APPROVED');
  const allAssetsCompliant = assets.length > 0 && assets.every((a) => a.complianceResults?.isCompliant);
  const notLaunched = c && c.campaignStatus !== 'LAUNCHED';

  const gates = c
    ? [
        { label: 'Campaign brief exists', pass: true },
        { label: 'Campaign plan approved', pass: c.planStatus === 'APPROVED' },
        { label: 'At least one channel selected', pass: requiredChannels.length > 0 },
        { label: 'All required assets exist (Ad Copy, Landing Page, Registration Form)', pass: hasAllAds && hasLp && hasForm },
        { label: 'Every asset is explicitly approved', pass: allAssetsApproved },
        { label: 'Every asset passes backend compliance validation', pass: allAssetsCompliant },
        { label: 'Campaign has not already been launched', pass: notLaunched },
      ]
    : [];

  const canLaunch = gates.length > 0 && gates.every((g) => g.pass);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Launch Center & History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Simulated campaign launch protected by 7 server-side pre-flight approval gates.
          </p>
        </div>
        {campaigns.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setJustLaunched(null);
            }}
            className="edmo-input sm:w-80"
          >
            {campaigns.map((camp) => (
              <option key={camp._id} value={camp._id}>
                {camp.title} ({camp.campaignStatus})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Success screen after simulated launch */}
      {justLaunched && (
        <Card className="p-6 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-indigo-50/40">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <PartyPopper className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">Simulated Launch Successful</h2>
                <Badge tone="emerald">Simulated — No Real Ads Published</Badge>
              </div>
              <p className="text-sm text-slate-600 mt-1">
                <strong>{justLaunched.campaignTitle}</strong> passed all compliance checks and was recorded at{' '}
                {formatDateTime(justLaunched.launchedAt)}.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(justLaunched.launchedAssets || []).map((a) => (
                  <div key={a.assetId} className="rounded-xl bg-white border border-emerald-100 px-3 py-2 text-xs flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-medium text-slate-800 truncate">{a.title}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Pre-flight panel */}
      {c && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2">
            <CardHeader
              title={`Launch Readiness: ${c.title}`}
              subtitle="All checks are independently re-verified by the backend on launch."
              action={
                canLaunch ? (
                  <Badge tone="emerald">Ready to Launch</Badge>
                ) : c.campaignStatus === 'LAUNCHED' ? (
                  <Badge tone="indigo">Already Launched</Badge>
                ) : (
                  <Badge tone="amber">Blocked by Gates</Badge>
                )
              }
            />
            <CardBody className="space-y-2.5">
              {gates.map((gate) => (
                <div
                  key={gate.label}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${
                    gate.pass
                      ? 'border-emerald-100 bg-emerald-50/50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50/60 text-rose-900'
                  }`}
                >
                  {gate.pass ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  )}
                  <span className="font-medium text-xs sm:text-sm">{gate.label}</span>
                </div>
              ))}

              <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  {c.planStatus === 'APPROVED' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={FileText}
                      onClick={() => navigate(`/studio?campaignId=${c._id}`)}
                    >
                      Review in Draft Studio
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" icon={ShieldCheck} onClick={() => navigate('/compliance')}>
                    Compliance Center
                  </Button>
                </div>
                <Button
                  size="lg"
                  icon={Rocket}
                  disabled={!canLaunch}
                  onClick={() => setConfirmOpen(true)}
                >
                  Launch Campaign (Simulated)
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Launch Snapshot" subtitle="Summary of what will go live" />
            <CardBody className="space-y-4 text-sm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Allocated Paid Budget</p>
                <p className="text-xl font-bold text-slate-900">{formatCurrency(c.planSummary?.allocatedPaidBudget || 0)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Estimated Registrations</p>
                <p className="text-xl font-bold text-indigo-700">{formatNumber(c.planSummary?.selectedEstimatedRegistrations || 0)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Selected Channels</p>
                <div className="flex flex-wrap gap-1.5">
                  {requiredChannels.length === 0 ? (
                    <span className="text-xs text-slate-400">None</span>
                  ) : (
                    requiredChannels.map((ch) => (
                      <Badge key={ch} tone="indigo">
                        {CHANNEL_META[ch]?.short || ch}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Approved Assets</p>
                <p className="text-sm font-bold text-slate-900">
                  {assets.filter((a) => a.status === 'APPROVED').length} / {assets.length}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
                Note: EDMO 360 performs a simulated launch only. No live advertising accounts are charged and no external ads are published.
              </p>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Launch History Table */}
      <Card className="overflow-hidden">
        <CardHeader
          title={
            <span className="inline-flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-600" />
              Simulated Launch History
            </span>
          }
          subtitle="Immutable record of completed simulated launches"
        />
        <div className="overflow-x-auto">
          {launches.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10">No campaigns have been launched yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Campaign</th>
                  <th className="px-4 py-3">Event Date</th>
                  <th className="px-4 py-3">Channels</th>
                  <th className="px-4 py-3 text-right">Paid Budget</th>
                  <th className="px-4 py-3 text-right">Est. Regs</th>
                  <th className="px-4 py-3">Assets</th>
                  <th className="px-4 py-3">Launched By</th>
                  <th className="px-6 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {launches.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{l.campaignTitle}</span>
                        {l.isDemoData && <Badge tone="slate" className="text-[10px]">Demo</Badge>}
                      </div>
                      <span className="text-xs text-slate-500">{l.program}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDate(l.eventDate)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {l.selectedChannels.map((ch) => (
                          <Badge key={ch} tone="indigo" className="text-[10px]">
                            {CHANNEL_META[ch]?.short || ch}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-right">{formatCurrency(l.allocatedPaidBudget)}</td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-right text-indigo-700">
                      {formatNumber(l.estimatedRegistrations)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{l.approvedAssetCount} approved</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{l.launchedByEmail}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(l.launchedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Explicit Confirmation Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmLaunch}
        loading={launching}
        title="Confirm Simulated Campaign Launch"
        subtitle="Please review the details carefully before launching."
        confirmLabel="Confirm & Launch Campaign"
        confirmVariant="primary"
      >
        {c && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Campaign Title</span>
                <span className="font-bold text-slate-900 text-right">{c.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Selected Channels</span>
                <span className="font-semibold text-slate-800 text-right">
                  {requiredChannels.map((ch) => CHANNEL_META[ch]?.short || ch).join(', ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Allocated Paid Budget</span>
                <span className="font-bold text-slate-900">{formatCurrency(c.planSummary?.allocatedPaidBudget || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Registrations</span>
                <span className="font-bold text-indigo-700">{formatNumber(c.planSummary?.selectedEstimatedRegistrations || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Approved Assets</span>
                <span className="font-bold text-emerald-700">{assets.length}</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              This triggers a <strong>simulated launch</strong>. The campaign will be locked against edits, a launch record will be saved, and both confirmation and launch events will be appended to the immutable audit log.
            </p>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
