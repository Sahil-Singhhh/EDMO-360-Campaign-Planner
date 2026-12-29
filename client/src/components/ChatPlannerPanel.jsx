import { useState } from 'react';
import { MessageSquarePlus, Send, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import Button from './ui/Button';
import Badge from './ui/Badge';
import { useToast } from '../context/ToastContext';

export default function ChatPlannerPanel({ onApplyExtracted }) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const toast = useToast();

  const handleParse = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.post('/chat/parse-brief', { message });
      setResult(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not parse your prompt.'));
    } finally {
      setLoading(false);
    }
  };

  const applyToForm = () => {
    if (!result?.extracted) return;
    onApplyExtracted(result.extracted);
    toast.info('Extracted fields applied to brief form. Please review and confirm before saving.');
  };

  return (
    <div className="edmo-card p-5 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/40 border-indigo-100">
      <div className="flex items-start gap-3 mb-3">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0">
          <MessageSquarePlus className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Quick Natural-Language Brief Assistant</h3>
            <Badge tone="indigo">Optional</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Describe your event in plain English to pre-fill the brief. Nothing is created, approved, or launched without your explicit confirmation.
          </p>
        </div>
      </div>

      <form onSubmit={handleParse} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder='e.g. "Plan a webinar for the Online MBA on January 14 for working professionals at 6pm with a $4,000 budget and 150 registrations"'
          className="edmo-input flex-1"
        />
        <Button type="submit" icon={Send} loading={loading} size="md">
          Extract Brief
        </Button>
      </form>

      {result && (
        <div className="mt-4 rounded-xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-start gap-2">
            {result.missingFields.length > 0 ? (
              <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            )}
            <p className="text-xs text-slate-700 font-medium">{result.note}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {Object.entries(result.extracted)
              .filter(([, val]) => val !== null && val !== undefined && val !== '')
              .map(([k, val]) => (
                <div key={k} className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    {k}
                  </span>
                  <span className="text-slate-800 font-semibold truncate block">{String(val)}</span>
                </div>
              ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              Preview only — requires your confirmation in the form below.
            </span>
            <Button size="sm" variant="subtle" icon={Sparkles} onClick={applyToForm}>
              Populate Brief Form
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
