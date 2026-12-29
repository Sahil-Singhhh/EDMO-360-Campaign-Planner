import { useEffect, useState } from 'react';
import { ShieldCheck, Cpu, User, CheckCircle2, XCircle } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import { Card, CardHeader, CardBody } from '../components/ui/Card';

export default function SettingsPage() {
  const { user, isMarketing } = useAuth();
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/settings/meta');
        setMeta(data);
      } catch {
        // non-blocking metadata preview
      }
    })();
  }, []);

  const gen = meta?.generatorStatus;
  const policy = meta?.compliancePolicy;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Settings & System Policy</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Account role summary, content generator provider configuration, and active compliance rules.
        </p>
      </div>

      {/* Account Profile */}
      <Card>
        <CardHeader
          title={
            <span className="inline-flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-600" />
              Current Account & RBAC Permissions
            </span>
          }
        />
        <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2">
            <p className="text-xs text-slate-500">Full Name</p>
            <p className="font-semibold text-slate-900">{user?.name}</p>
            <p className="text-xs text-slate-500 pt-2">University Email</p>
            <p className="font-semibold text-slate-900">{user?.email}</p>
            <p className="text-xs text-slate-500 pt-2">Assigned Role</p>
            <Badge tone={isMarketing ? 'indigo' : 'amber'}>{user?.role}</Badge>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Permissions Matrix</p>
            {[
              { label: 'Access Campaign Planner & Create Briefs', allowed: isMarketing },
              { label: 'Generate & Edit Assets in Draft Studio', allowed: isMarketing },
              { label: 'Approve Plans, Assets & Trigger Simulated Launch', allowed: isMarketing },
              { label: 'Inspect Immutable Audit Logs', allowed: isMarketing },
            ].map((perm) => (
              <div key={perm.label} className="flex items-center gap-2 text-xs">
                {perm.allowed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                )}
                <span className={perm.allowed ? 'text-slate-800' : 'text-slate-400'}>{perm.label}</span>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Content Generator Provider */}
      {gen && (
        <Card>
          <CardHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Cpu className="h-4 w-4 text-violet-600" />
                Content Generation Provider
              </span>
            }
            subtitle="Configured via backend environment variables behind the unified TextGenerator interface"
          />
          <CardBody className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500 uppercase font-semibold text-[10px]">Active Provider</p>
              <p className="text-sm font-bold text-indigo-700 mt-1">{gen.activeProvider}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500 uppercase font-semibold text-[10px]">Gemini API Key</p>
              <p className="text-sm font-bold text-slate-900 mt-1">
                {gen.geminiKeyConfigured ? 'Configured' : 'Not Configured (Offline)'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-slate-500 uppercase font-semibold text-[10px]">Fallback Safety</p>
              <p className="text-sm font-bold text-emerald-700 mt-1">TemplateGenerator Enabled</p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Active Compliance Policy */}
      {policy && (
        <Card>
          <CardHeader
            title={
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Active Compliance Policy Rules
              </span>
            }
            subtitle="Enforced centrally on the server during validation, asset approval, and launch."
          />
          <CardBody className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-3">
              <Badge tone="indigo">Google Headline Max: {policy.googleSearchLimits?.headlineMax} chars</Badge>
              <Badge tone="indigo">Google Description Max: {policy.googleSearchLimits?.descriptionMax} chars</Badge>
              <Badge tone="emerald">Email Consent: Optional & Unchecked by Default</Badge>
            </div>

            <div>
              <p className="font-semibold text-slate-700 mb-1.5">Prohibited Admission Promises</p>
              <div className="flex flex-wrap gap-1.5">
                {policy.prohibitedAdmissionPhrases.map((p) => (
                  <span key={p} className="rounded-lg bg-rose-50 border border-rose-100 text-rose-700 px-2 py-0.5">
                    {p}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <p className="font-semibold text-slate-700 mb-1.5">Prohibited Employment / Outcome Promises</p>
              <div className="flex flex-wrap gap-1.5">
                {policy.prohibitedOutcomePhrases.map((p) => (
                  <span key={p} className="rounded-lg bg-amber-50 border border-amber-100 text-amber-800 px-2 py-0.5">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
