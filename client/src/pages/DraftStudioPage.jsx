import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Save,
  AlertTriangle,
  FileText,
  Globe,
  ClipboardList,
  Rocket,
  Cpu,
  XCircle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { ASSET_STATUS_META, CHANNEL_META } from '../lib/constants';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/Skeleton';

function CharCounter({ value = '', max }) {
  const len = String(value || '').trim().length;
  const over = len > max;
  return (
    <span className={`text-[11px] font-semibold ${over ? 'text-rose-600' : len >= max - 3 ? 'text-amber-600' : 'text-slate-400'}`}>
      {len}/{max}
    </span>
  );
}

export default function DraftStudioPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState(searchParams.get('campaignId') || '');
  const [campaignMeta, setCampaignMeta] = useState(null);
  const [assets, setAssets] = useState([]);
  const [activeAssetId, setActiveAssetId] = useState(null);
  const [draftContent, setDraftContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/campaigns');
        const list = (data.campaigns || []).filter((c) => c.planStatus === 'APPROVED');
        setCampaigns(list);
        if (!selectedCampaignId && list.length > 0) {
          setSelectedCampaignId(list[0]._id);
        }
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to load approved campaigns.'));
      } finally {
        setLoading(false);
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadAssets = useCallback(async (campId) => {
    if (!campId) {
      setAssets([]);
      setCampaignMeta(null);
      return;
    }
    try {
      const { data } = await api.get(`/campaigns/${campId}/assets`);
      setCampaignMeta(data.campaign);
      const list = data.assets || [];
      setAssets(list);
      setActiveAssetId((prev) => {
        const exists = list.find((a) => a._id === prev);
        return exists ? prev : list[0]?._id || null;
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load campaign assets.'));
    }
  }, [toast]);

  useEffect(() => {
    if (selectedCampaignId) {
      setSearchParams({ campaignId: selectedCampaignId }, { replace: true });
      loadAssets(selectedCampaignId);
    }
  }, [selectedCampaignId, loadAssets, setSearchParams]);

  const activeAsset = assets.find((a) => a._id === activeAssetId) || null;

  useEffect(() => {
    if (activeAsset) {
      setDraftContent(JSON.parse(JSON.stringify(activeAsset.content || {})));
    } else {
      setDraftContent(null);
    }
  }, [activeAsset?._id, activeAsset?.revision]); // eslint-disable-line react-hooks/exhaustive-deps

  const replaceAsset = (updated) => {
    setAssets((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
  };

  const handleGenerateAll = async () => {
    if (!selectedCampaignId) return;
    setBusyAction('generate');
    try {
      const { data } = await api.post(`/campaigns/${selectedCampaignId}/generate-assets`);
      setAssets(data.assets || []);
      if (data.assets?.length) setActiveAssetId(data.assets[0]._id);
      toast.success('Contextual assets generated and validated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to generate assets.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleSave = async () => {
    if (!activeAsset || !draftContent) return;
    setBusyAction('save');
    try {
      const { data } = await api.put(`/assets/${activeAsset._id}`, { content: draftContent });
      replaceAsset(data.asset);
      setDraftContent(JSON.parse(JSON.stringify(data.asset.content)));
      if (data.approvalRevoked) {
        toast.warning('Changes saved. Previous approval was revoked — asset marked NEEDS_REVIEW.');
      } else {
        toast.success('Asset changes saved and checked for compliance.');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not save asset changes.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleRegenerate = async () => {
    if (!activeAsset) return;
    setBusyAction('regenerate');
    try {
      const { data } = await api.post(`/assets/${activeAsset._id}/regenerate`);
      replaceAsset(data.asset);
      setDraftContent(JSON.parse(JSON.stringify(data.asset.content)));
      toast.info(
        data.approvalRevoked
          ? 'Asset regenerated. Previous approval revoked — review and re-approve required.'
          : 'Asset regenerated using active content provider.'
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to regenerate asset.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleValidate = async () => {
    if (!activeAsset) return;
    setBusyAction('validate');
    try {
      const { data } = await api.post(`/assets/${activeAsset._id}/validate`);
      replaceAsset(data.asset);
      if (data.complianceResults.isCompliant) {
        toast.success('All server-side compliance checks passed!');
      } else {
        toast.error(`Compliance failed (${data.complianceResults.failedChecks.length} issue(s)).`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Validation failed.'));
    } finally {
      setBusyAction('');
    }
  };

  const handleApprove = async () => {
    if (!activeAsset) return;
    setBusyAction('approve');
    try {
      const { data } = await api.post(`/assets/${activeAsset._id}/approve`);
      replaceAsset(data.asset);
      toast.success('Asset approved! Recorded in immutable audit log.');
    } catch (err) {
      if (err.response?.data?.asset) replaceAsset(err.response.data.asset);
      toast.error(getApiErrorMessage(err, 'Approval rejected due to compliance issues.'));
    } finally {
      setBusyAction('');
    }
  };

  const updateField = (key, value) => {
    setDraftContent((prev) => ({ ...prev, [key]: value }));
  };

  const updateBenefit = (idx, value) => {
    setDraftContent((prev) => {
      const benefits = Array.isArray(prev.benefits) ? [...prev.benefits] : [];
      benefits[idx] = value;
      return { ...prev, benefits };
    });
  };

  const updateEmailConsent = (key, value) => {
    setDraftContent((prev) => ({
      ...prev,
      emailConsent: {
        ...(prev.emailConsent || {}),
        [key]: value,
      },
    }));
  };

  if (loading) return <PageSkeleton />;

  const isLaunched = campaignMeta?.campaignStatus === 'LAUNCHED';
  const allApproved = assets.length > 0 && assets.every((a) => a.status === 'APPROVED');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Draft Studio</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate, edit, validate, and approve contextual channel copy, landing pages, and registration forms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {campaigns.length > 0 && (
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="edmo-input sm:w-72"
            >
              {campaigns.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title} ({c.campaignStatus})
                </option>
              ))}
            </select>
          )}
          {selectedCampaignId && !isLaunched && assets.length === 0 && (
            <Button icon={Sparkles} loading={busyAction === 'generate'} onClick={handleGenerateAll}>
              Generate Assets
            </Button>
          )}
          {selectedCampaignId && allApproved && !isLaunched && (
            <Button variant="success" icon={Rocket} onClick={() => navigate(`/launches?campaignId=${selectedCampaignId}`)}>
              Ready to Launch
            </Button>
          )}
        </div>
      </div>

      {campaigns.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No approved campaign plans yet"
            description="Create a campaign brief and approve its channel plan in Campaign Planner before generating assets."
            action={<Button onClick={() => navigate('/planner')}>Open Campaign Planner</Button>}
          />
        </Card>
      ) : assets.length === 0 ? (
        <Card>
          <EmptyState
            icon={Sparkles}
            title="Ready to generate campaign assets"
            description="EDMO 360 will generate tailored ad copy for each selected channel, a complete landing page, and a consent-compliant registration form."
            action={
              <Button icon={Sparkles} loading={busyAction === 'generate'} onClick={handleGenerateAll}>
                Generate All Required Assets
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Asset List */}
          <Card className="lg:col-span-4 xl:col-span-3 h-fit overflow-hidden">
            <CardHeader
              title="Campaign Assets"
              subtitle={`${assets.filter((a) => a.status === 'APPROVED').length}/${assets.length} approved`}
            />
            <div className="divide-y divide-slate-100">
              {assets.map((asset) => {
                const aMeta = ASSET_STATUS_META[asset.status] || { label: asset.status, tone: 'slate' };
                const active = asset._id === activeAssetId;
                const Icon =
                  asset.type === 'LANDING_PAGE'
                    ? Globe
                    : asset.type === 'REGISTRATION_FORM'
                    ? ClipboardList
                    : FileText;
                return (
                  <button
                    key={asset._id}
                    type="button"
                    onClick={() => setActiveAssetId(asset._id)}
                    className={`w-full text-left px-4 py-3.5 flex items-start justify-between gap-2 transition ${
                      active ? 'bg-indigo-50/80 border-l-4 border-indigo-600' : 'hover:bg-slate-50 border-l-4 border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{asset.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {asset.channel ? CHANNEL_META[asset.channel]?.short || asset.channel : asset.type.replace('_', ' ')}
                        </p>
                      </div>
                    </div>
                    <Badge tone={aMeta.tone} className="shrink-0 text-[10px]">
                      {aMeta.label}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Editor & Compliance */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            {activeAsset && draftContent && (
              <>
                <Card>
                  <CardHeader
                    title={activeAsset.title}
                    subtitle={
                      <span className="inline-flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Cpu className="h-3.5 w-3.5 text-indigo-500" />
                          Provider: <strong>{activeAsset.generatedBy}</strong>
                          {activeAsset.fallbackUsed && ' (Fallback)'}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span>Rev {activeAsset.revision || 1}</span>
                      </span>
                    }
                    action={
                      <Badge tone={ASSET_STATUS_META[activeAsset.status]?.tone || 'slate'} dot>
                        {ASSET_STATUS_META[activeAsset.status]?.label || activeAsset.status}
                      </Badge>
                    }
                  />
                  <CardBody className="space-y-5">
                    {isLaunched && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                        This campaign has already been launched. Assets are locked in read-only mode.
                      </div>
                    )}

                    {/* AD COPY EDITOR */}
                    {activeAsset.type === 'AD_COPY' && (
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="edmo-label mb-0">Headline</label>
                            {activeAsset.channel === 'google_search' && (
                              <CharCounter value={draftContent.headline} max={30} />
                            )}
                          </div>
                          <input
                            type="text"
                            disabled={isLaunched}
                            value={draftContent.headline || ''}
                            onChange={(e) => updateField('headline', e.target.value)}
                            className="edmo-input"
                          />
                          {activeAsset.channel === 'google_search' && (
                            <p className="text-[11px] text-slate-400 mt-1">
                              Google Search requires headlines of 30 characters or fewer.
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="edmo-label mb-0">Description</label>
                            {activeAsset.channel === 'google_search' && (
                              <CharCounter value={draftContent.description} max={90} />
                            )}
                          </div>
                          <textarea
                            rows={2}
                            disabled={isLaunched}
                            value={draftContent.description || ''}
                            onChange={(e) => updateField('description', e.target.value)}
                            className="edmo-input"
                          />
                        </div>

                        <div>
                          <label className="edmo-label">Primary Text</label>
                          <textarea
                            rows={5}
                            disabled={isLaunched}
                            value={draftContent.primaryText || ''}
                            onChange={(e) => updateField('primaryText', e.target.value)}
                            className="edmo-input"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="edmo-label">Call to Action</label>
                            <input
                              type="text"
                              disabled={isLaunched}
                              value={draftContent.callToAction || ''}
                              onChange={(e) => updateField('callToAction', e.target.value)}
                              className="edmo-input"
                            />
                          </div>
                          <div>
                            <label className="edmo-label">Target Audience</label>
                            <input
                              type="text"
                              disabled
                              value={draftContent.targetAudience || ''}
                              className="edmo-input"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* LANDING PAGE EDITOR */}
                    {activeAsset.type === 'LANDING_PAGE' && (
                      <div className="space-y-4">
                        <div>
                          <label className="edmo-label">Hero Heading</label>
                          <input
                            type="text"
                            disabled={isLaunched}
                            value={draftContent.heroHeading || ''}
                            onChange={(e) => updateField('heroHeading', e.target.value)}
                            className="edmo-input"
                          />
                        </div>
                        <div>
                          <label className="edmo-label">Subheading</label>
                          <textarea
                            rows={2}
                            disabled={isLaunched}
                            value={draftContent.subheading || ''}
                            onChange={(e) => updateField('subheading', e.target.value)}
                            className="edmo-input"
                          />
                        </div>
                        <div>
                          <label className="edmo-label">Program Introduction</label>
                          <textarea
                            rows={4}
                            disabled={isLaunched}
                            value={draftContent.programIntroduction || ''}
                            onChange={(e) => updateField('programIntroduction', e.target.value)}
                            className="edmo-input"
                          />
                        </div>
                        <div>
                          <label className="edmo-label">Benefits of Attending</label>
                          <div className="space-y-2">
                            {(draftContent.benefits || []).map((b, idx) => (
                              <input
                                key={idx}
                                type="text"
                                disabled={isLaunched}
                                value={b}
                                onChange={(e) => updateBenefit(idx, e.target.value)}
                                className="edmo-input"
                              />
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="edmo-label">Registration CTA Label</label>
                            <input
                              type="text"
                              disabled={isLaunched}
                              value={draftContent.ctaLabel || ''}
                              onChange={(e) => updateField('ctaLabel', e.target.value)}
                              className="edmo-input"
                            />
                          </div>
                          <div>
                            <label className="edmo-label">Footer</label>
                            <input
                              type="text"
                              disabled={isLaunched}
                              value={draftContent.footer || ''}
                              onChange={(e) => updateField('footer', e.target.value)}
                              className="edmo-input"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* REGISTRATION FORM EDITOR */}
                    {activeAsset.type === 'REGISTRATION_FORM' && (
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="edmo-label">Form Title</label>
                            <input
                              type="text"
                              disabled={isLaunched}
                              value={draftContent.formTitle || ''}
                              onChange={(e) => updateField('formTitle', e.target.value)}
                              className="edmo-input"
                            />
                          </div>
                          <div>
                            <label className="edmo-label">Submit Button Label</label>
                            <input
                              type="text"
                              disabled={isLaunched}
                              value={draftContent.submitLabel || ''}
                              onChange={(e) => updateField('submitLabel', e.target.value)}
                              className="edmo-input"
                            />
                          </div>
                        </div>

                        <div>
                          <p className="edmo-label">Required Visitor Fields</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(draftContent.fields || []).map((f) => (
                              <div key={f.name} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-800">{f.label}</span>
                                <Badge tone="slate">{f.type}{f.required ? ' • req' : ''}</Badge>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                          <p className="text-xs font-bold text-indigo-900">
                            Explicit Email Marketing Consent (Compliance-Critical)
                          </p>
                          <textarea
                            rows={2}
                            disabled={isLaunched}
                            value={draftContent.emailConsent?.consentLanguage || ''}
                            onChange={(e) => updateEmailConsent('consentLanguage', e.target.value)}
                            className="edmo-input bg-white"
                          />
                          <div className="flex flex-wrap gap-5 text-xs">
                            <label className="inline-flex items-center gap-2 text-slate-700">
                              <input
                                type="checkbox"
                                disabled={isLaunched}
                                checked={Boolean(draftContent.emailConsent?.required)}
                                onChange={(e) => updateEmailConsent('required', e.target.checked)}
                                className="rounded border-slate-300 text-indigo-600"
                              />
                              Required (must be unchecked to pass compliance)
                            </label>
                            <label className="inline-flex items-center gap-2 text-slate-700">
                              <input
                                type="checkbox"
                                disabled={isLaunched}
                                checked={Boolean(draftContent.emailConsent?.defaultChecked)}
                                onChange={(e) => updateEmailConsent('defaultChecked', e.target.checked)}
                                className="rounded border-slate-300 text-indigo-600"
                              />
                              Pre-checked by default (must be unchecked to pass compliance)
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    {!isLaunched && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={Save}
                            loading={busyAction === 'save'}
                            onClick={handleSave}
                          >
                            Save Changes
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={RefreshCw}
                            loading={busyAction === 'regenerate'}
                            onClick={handleRegenerate}
                          >
                            Regenerate
                          </Button>
                          <Button
                            variant="subtle"
                            size="sm"
                            icon={ShieldCheck}
                            loading={busyAction === 'validate'}
                            onClick={handleValidate}
                          >
                            Revalidate
                          </Button>
                        </div>

                        <Button
                          variant="success"
                          size="sm"
                          icon={CheckCircle2}
                          loading={busyAction === 'approve'}
                          onClick={handleApprove}
                        >
                          Approve Asset
                        </Button>
                      </div>
                    )}
                  </CardBody>
                </Card>

                {/* Live Server Compliance Result Panel */}
                <Card>
                  <CardHeader
                    title="Server-Side Compliance Verification"
                    subtitle="Authoritative results computed by the backend compliance service"
                    action={
                      activeAsset.complianceResults?.isCompliant ? (
                        <Badge tone="emerald">Compliant</Badge>
                      ) : (
                        <Badge tone="rose">Action Required</Badge>
                      )
                    }
                  />
                  <CardBody className="space-y-3">
                    {(activeAsset.complianceResults?.failedChecks || []).map((check, i) => (
                      <div key={i} className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">{check.label}:</span> {check.message}
                        </div>
                      </div>
                    ))}
                    {(activeAsset.complianceResults?.warnings || []).map((warn, i) => (
                      <div key={i} className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">{warn.label}:</span> {warn.message}
                        </div>
                      </div>
                    ))}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(activeAsset.complianceResults?.passedChecks || []).map((check, i) => (
                        <div key={i} className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{check.label}</span>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
