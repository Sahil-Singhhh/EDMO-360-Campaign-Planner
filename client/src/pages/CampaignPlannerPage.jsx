import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Save,
  Share2,
  Linkedin,
  Search,
  RefreshCw,
  Globe,
  Mail,
  CheckSquare,
  Square,
  Info,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { EVENT_TYPES, PROGRAMS, TARGET_AUDIENCES, TIMEZONES, CHANNEL_META } from '../lib/constants';
import { formatCurrency, formatNumber } from '../lib/format';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import ChatPlannerPanel from '../components/ChatPlannerPanel';

const CHANNEL_ICONS = {
  meta: Share2,
  linkedin: Linkedin,
  google_search: Search,
  retargeting: RefreshCw,
  organic_social: Globe,
  email: Mail,
};

export default function CampaignPlannerPage() {
  const [searchParams] = useSearchParams();
  const editCampaignId = searchParams.get('campaignId');
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState(1); // 1 = Brief, 2 = Recommendations
  const [campaign, setCampaign] = useState(null);
  const [recs, setRecs] = useState([]);
  const [savingBrief, setSavingBrief] = useState(false);
  const [generatingRecs, setGeneratingRecs] = useState(false);
  const [approvingPlan, setApprovingPlan] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      eventType: 'Webinar',
      program: 'Online MBA',
      eventDate: '2027-01-14',
      eventTime: '18:00',
      timezone: 'America/New_York',
      audience: 'Working Professionals',
      registrationGoal: 150,
      paidBudget: 4000,
      description: '',
      registrationUrl: '',
      additionalInstructions: '',
    },
  });

  useEffect(() => {
    if (!editCampaignId) return;
    (async () => {
      try {
        const { data } = await api.get(`/campaigns/${editCampaignId}`);
        const c = data.campaign;
        setCampaign(c);
        reset({
          title: c.title,
          eventType: c.eventType,
          program: c.program,
          eventDate: c.eventDate,
          eventTime: c.eventTime,
          timezone: c.timezone,
          audience: c.audience,
          registrationGoal: c.registrationGoal,
          paidBudget: c.paidBudget,
          description: c.description || '',
          registrationUrl: c.registrationUrl || '',
          additionalInstructions: c.additionalInstructions || '',
        });
        if (c.recommendations?.length > 0) {
          setRecs(c.recommendations);
          if (searchParams.get('step') === '2') setStep(2);
        }
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not load campaign.'));
      }
    })();
  }, [editCampaignId, reset, searchParams, toast]);

  const applyChatExtracted = (extracted) => {
    Object.entries(extracted).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') {
        setValue(k, v, { shouldValidate: true });
      }
    });
  };

  const saveBrief = async (values, proceedToRecs = false) => {
    setSavingBrief(true);
    try {
      const payload = {
        ...values,
        registrationGoal: Number(values.registrationGoal),
        paidBudget: Number(values.paidBudget),
      };

      let savedCampaign;
      if (campaign?._id) {
        const { data } = await api.put(`/campaigns/${campaign._id}`, payload);
        savedCampaign = data.campaign;
        toast.success('Campaign brief updated.');
      } else {
        const { data } = await api.post('/campaigns', payload);
        savedCampaign = data.campaign;
        toast.success('Campaign brief saved as draft.');
      }
      setCampaign(savedCampaign);

      if (proceedToRecs) {
        setGeneratingRecs(true);
        const recRes = await api.post(`/campaigns/${savedCampaign._id}/recommendations`);
        setCampaign(recRes.data.campaign);
        setRecs(recRes.data.recommendations || []);
        setStep(2);
        toast.success('Channel recommendations generated.');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not save campaign brief.'));
    } finally {
      setSavingBrief(false);
      setGeneratingRecs(false);
    }
  };

  const updateRecBudget = (channel, rawValue) => {
    const budget = Math.max(0, Math.round(Number(rawValue) || 0));
    setRecs((prev) =>
      prev.map((r) => {
        if (r.channel !== channel) return r;
        if (r.classification !== 'PAID') return r;
        return {
          ...r,
          budget,
          estimatedRegistrations: Math.floor(budget / r.costPerRegistration),
        };
      })
    );
  };

  const toggleRecChannel = (channel) => {
    setRecs((prev) =>
      prev.map((r) => (r.channel === channel ? { ...r, selected: !r.selected } : r))
    );
  };

  const selectAll = () => setRecs((prev) => prev.map((r) => ({ ...r, selected: true })));
  const clearAll = () => setRecs((prev) => prev.map((r) => ({ ...r, selected: false })));

  // Live frontend calculations (backend always recalculates independently on approval!)
  const liveSummary = useMemo(() => {
    const totalPaidBudget = Number(campaign?.paidBudget || 0);
    const goal = Math.max(1, Number(campaign?.registrationGoal || 1));
    let allocatedPaid = 0;
    let estRegs = 0;
    let selectedCount = 0;

    for (const r of recs) {
      if (!r.selected) continue;
      selectedCount += 1;
      if (r.classification === 'PAID') allocatedPaid += Number(r.budget || 0);
      estRegs += Number(r.estimatedRegistrations || 0);
    }

    const remaining = totalPaidBudget - allocatedPaid;
    const overAllocated = allocatedPaid > totalPaidBudget;
    const progress = Math.round((estRegs / goal) * 100);
    const gap = Math.max(0, goal - estRegs);

    return { totalPaidBudget, allocatedPaid, remaining, overAllocated, estRegs, goal, progress, gap, selectedCount };
  }, [recs, campaign]);

  const handleApprovePlan = async () => {
    if (!campaign?._id) return;
    if (liveSummary.selectedCount === 0) {
      toast.warning('Please select at least one channel before approving the plan.');
      return;
    }
    if (liveSummary.overAllocated) {
      toast.error('Selected paid budgets exceed the campaign paid budget. Reduce allocations first.');
      return;
    }

    setApprovingPlan(true);
    try {
      const { data } = await api.post(`/campaigns/${campaign._id}/approve-plan`, {
        recommendations: recs.map((r) => ({
          channel: r.channel,
          budget: r.budget,
          selected: r.selected,
        })),
      });
      setCampaign(data.campaign);
      setRecs(data.campaign.recommendations || []);
      toast.success('Campaign plan approved and recorded in audit log!');
      navigate(`/studio?campaignId=${campaign._id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to approve campaign plan.'));
    } finally {
      setApprovingPlan(false);
    }
  };

  const chartData = recs
    .filter((r) => r.classification === 'PAID')
    .map((r) => ({
      name: CHANNEL_META[r.channel]?.short || r.label,
      budget: r.selected ? r.budget : 0,
      recommended: r.recommendedBudget,
    }));

  return (
    <div className="space-y-6">
      {/* Header + Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Campaign Planner</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Define your event brief, configure recommended channels, and approve the budget plan.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white border border-slate-200 p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
              step === 1 ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            1. Campaign Brief
          </button>
          <button
            type="button"
            disabled={!campaign || recs.length === 0}
            onClick={() => setStep(2)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition disabled:opacity-40 ${
              step === 2 ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            2. Channel Recommendations
          </button>
        </div>
      </div>

      {/* STEP 1: BRIEF CREATION */}
      {step === 1 && (
        <div className="space-y-5">
          {!campaign && <ChatPlannerPanel onApplyExtracted={applyChatExtracted} />}

          <Card>
            <CardHeader
              title={campaign ? `Edit Brief: ${campaign.title}` : 'Create Event Campaign Brief'}
              subtitle="All required fields are validated both client-side and server-side with Zod."
            />
            <CardBody>
              <form className="space-y-5" onSubmit={handleSubmit((v) => saveBrief(v, true))} noValidate>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label htmlFor="title" className="edmo-label">Event Title *</label>
                    <input
                      id="title"
                      type="text"
                      placeholder="e.g., Online MBA Executive Webinar"
                      className="edmo-input"
                      {...register('title', {
                        required: 'Event title is required.',
                        minLength: { value: 4, message: 'Title must be at least 4 characters.' },
                        maxLength: { value: 140, message: 'Title cannot exceed 140 characters.' },
                      })}
                    />
                    {errors.title && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.title.message}</p>}
                  </div>

                  <div>
                    <label htmlFor="eventType" className="edmo-label">Event Type *</label>
                    <select id="eventType" className="edmo-input" {...register('eventType', { required: true })}>
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="program" className="edmo-label">Program *</label>
                    <select id="program" className="edmo-input" {...register('program', { required: true })}>
                      {PROGRAMS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="eventDate" className="edmo-label">Event Date *</label>
                    <input
                      id="eventDate"
                      type="date"
                      className="edmo-input"
                      {...register('eventDate', { required: 'Event date is required.' })}
                    />
                    {errors.eventDate && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.eventDate.message}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="eventTime" className="edmo-label">Event Time *</label>
                      <input
                        id="eventTime"
                        type="time"
                        className="edmo-input"
                        {...register('eventTime', { required: 'Event time is required.' })}
                      />
                    </div>
                    <div>
                      <label htmlFor="timezone" className="edmo-label">Time Zone *</label>
                      <select id="timezone" className="edmo-input" {...register('timezone', { required: true })}>
                        {TIMEZONES.map((tz) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="audience" className="edmo-label">Target Audience *</label>
                    <select id="audience" className="edmo-input" {...register('audience', { required: true })}>
                      {TARGET_AUDIENCES.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="registrationGoal" className="edmo-label">Registration Goal *</label>
                      <input
                        id="registrationGoal"
                        type="number"
                        min={1}
                        className="edmo-input"
                        {...register('registrationGoal', {
                          required: 'Required',
                          min: { value: 1, message: 'Must be at least 1.' },
                        })}
                      />
                      {errors.registrationGoal && (
                        <p className="mt-1 text-xs text-rose-600 font-medium">{errors.registrationGoal.message}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="paidBudget" className="edmo-label">Total Paid Budget ($) *</label>
                      <input
                        id="paidBudget"
                        type="number"
                        min={0}
                        step={50}
                        className="edmo-input"
                        {...register('paidBudget', {
                          required: 'Required',
                          min: { value: 0, message: 'Cannot be negative.' },
                        })}
                      />
                      {errors.paidBudget && (
                        <p className="mt-1 text-xs text-rose-600 font-medium">{errors.paidBudget.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="description" className="edmo-label">Event Description (Optional)</label>
                    <textarea
                      id="description"
                      rows={3}
                      placeholder="Summarize what prospective students will learn during the session..."
                      className="edmo-input"
                      {...register('description')}
                    />
                  </div>

                  <div>
                    <label htmlFor="registrationUrl" className="edmo-label">Registration URL (Optional)</label>
                    <input
                      id="registrationUrl"
                      type="url"
                      placeholder="https://connected.example.edu/events/..."
                      className="edmo-input"
                      {...register('registrationUrl')}
                    />
                  </div>

                  <div>
                    <label htmlFor="additionalInstructions" className="edmo-label">Additional Instructions (Optional)</label>
                    <input
                      id="additionalInstructions"
                      type="text"
                      placeholder="Messaging emphasis, faculty names, deadlines..."
                      className="edmo-input"
                      {...register('additionalInstructions')}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="secondary"
                    icon={Save}
                    loading={savingBrief && !generatingRecs}
                    onClick={handleSubmit((v) => saveBrief(v, false))}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    type="submit"
                    icon={Sparkles}
                    loading={savingBrief || generatingRecs}
                  >
                    Continue to Recommendations
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      )}

      {/* STEP 2: RECOMMENDATION ENGINE */}
      {step === 2 && campaign && (
        <div className="space-y-5">
          {/* Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="edmo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Paid Budget</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(liveSummary.totalPaidBudget)}</p>
            </div>
            <div className="edmo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Selected Paid Spend</p>
              <p className={`text-xl font-bold mt-1 ${liveSummary.overAllocated ? 'text-rose-600' : 'text-indigo-700'}`}>
                {formatCurrency(liveSummary.allocatedPaid)}
              </p>
            </div>
            <div className="edmo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Remaining Budget</p>
              <p className={`text-xl font-bold mt-1 ${liveSummary.remaining < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {formatCurrency(liveSummary.remaining)}
              </p>
            </div>
            <div className="edmo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Est. Registrations</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatNumber(liveSummary.estRegs)}
                <span className="text-xs font-medium text-slate-400"> / {formatNumber(liveSummary.goal)}</span>
              </p>
            </div>
            <div className="edmo-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Goal Progress</p>
              <p className="text-xl font-bold text-violet-700 mt-1">{liveSummary.progress}%</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {liveSummary.gap > 0 ? `Goal gap: ${formatNumber(liveSummary.gap)}` : 'Target covered'}
              </p>
            </div>
          </div>

          {liveSummary.overAllocated && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-700">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Budget over-allocation warning</p>
                <p className="text-xs mt-0.5">
                  Selected paid channel budgets exceed your brief’s paid budget by{' '}
                  <span className="font-bold">{formatCurrency(Math.abs(liveSummary.remaining))}</span>. Approval is blocked both here and on the backend until resolved.
                </p>
              </div>
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" icon={CheckSquare} onClick={selectAll}>
                Select All
              </Button>
              <Button variant="secondary" size="sm" icon={Square} onClick={clearAll}>
                Clear Selection
              </Button>
            </div>
            <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-indigo-500" />
              All registration estimates are conservative planning assumptions (paid = floor(budget / CPR); organic/email use non-paid baseline models).
            </p>
          </div>

          {/* Recommendations Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {recs.map((rec) => {
              const Icon = CHANNEL_ICONS[rec.channel] || Share2;
              const isPaid = rec.classification === 'PAID';
              const meta = CHANNEL_META[rec.channel] || {};

              return (
                <div
                  key={rec.channel}
                  className={`edmo-card p-5 transition border-2 ${
                    rec.selected ? 'border-indigo-500/80 shadow-elevated' : 'border-transparent opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={rec.selected}
                        onChange={() => toggleRecChannel(rec.channel)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        aria-label={`Select ${rec.label}`}
                      />
                      <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${meta.bg || 'bg-slate-100 text-slate-600'}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{rec.label}</h3>
                          <Badge tone={isPaid ? 'indigo' : 'emerald'}>{isPaid ? 'Paid' : 'Organic / Owned'}</Badge>
                        </div>
                        <p className="text-[11px] font-medium text-slate-500 mt-0.5">Audience: {rec.audience}</p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 mt-3 leading-relaxed">{rec.rationale}</p>

                  <div className="mt-4 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 items-end">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        {isPaid ? 'Budget ($)' : 'Paid Spend'}
                      </label>
                      {isPaid ? (
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={rec.budget}
                          onChange={(e) => updateRecBudget(rec.channel, e.target.value)}
                          className="edmo-input py-1.5 text-xs font-semibold"
                        />
                      ) : (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          $0 (Owned)
                        </div>
                      )}
                      {isPaid && (
                        <p className="text-[10px] text-slate-400 mt-1">
                          Rec: {formatCurrency(rec.recommendedBudget)}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        CPR Assumption
                      </span>
                      <p className="text-sm font-bold text-slate-800 py-1.5">
                        {isPaid ? `$${rec.costPerRegistration}` : '$0'}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
                        Est. Regs
                      </span>
                      <p className="text-sm font-bold text-indigo-700 py-1.5">
                        {formatNumber(rec.estimatedRegistrations)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2">{rec.estimateBasis}</p>
                </div>
              );
            })}
          </div>

          {/* Allocation Chart */}
          <Card>
            <CardHeader
              title="Paid Budget Allocation vs. Recommended"
              subtitle="Organic Social Media and Email Marketing consume $0 of your paid budget."
            />
            <CardBody className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    formatter={(val, name) => [formatCurrency(val), name === 'budget' ? 'Selected Budget' : 'Recommended']}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="recommended" fill="#e0e7ff" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="budget" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>
              Back to Brief
            </Button>
            <Button
              size="lg"
              icon={CheckCircle2}
              loading={approvingPlan}
              disabled={liveSummary.overAllocated || liveSummary.selectedCount === 0}
              onClick={handleApprovePlan}
            >
              Approve Campaign Plan & Open Draft Studio
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
