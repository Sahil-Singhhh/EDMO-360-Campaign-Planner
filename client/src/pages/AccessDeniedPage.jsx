import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

export default function AccessDeniedPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="max-w-xl mx-auto py-16">
      <div className="edmo-card p-8 text-center">
        <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <Badge tone="amber" className="mb-3">
          HTTP 403 — Role Restricted
        </Badge>
        <h1 className="text-2xl font-bold text-slate-900">Access Restricted</h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Your account (<span className="font-semibold text-slate-800">{user?.email}</span>) has the{' '}
          <span className="font-semibold text-slate-800">Admissions Advisor</span> role. Campaign planning, asset editing, approval gates, audit logs, and protected campaign APIs are strictly limited to the <span className="font-semibold text-indigo-700">Marketing</span> role and enforced on the backend.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/overview')}>
            Return to Overview
          </Button>
          <Button variant="subtle" onClick={() => navigate('/settings')}>
            Account Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
