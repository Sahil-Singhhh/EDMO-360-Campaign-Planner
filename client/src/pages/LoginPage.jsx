import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  GraduationCap,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Lock,
  AlertCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../lib/api';
import Button from '../components/ui/Button';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [authError, setAuthError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '', password: '' },
  });

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  const onSubmit = async (values) => {
    setAuthError('');
    try {
      const user = await login({ email: values.email, password: values.password, remember });
      toast.success(`Welcome back, ${user.name}!`);
      const destination = location.state?.from?.pathname || '/overview';
      navigate(destination, { replace: true });
    } catch (err) {
      setAuthError(getApiErrorMessage(err, 'Invalid email or password.'));
    }
  };

  const fillDemo = (email) => {
    setValue('email', email, { shouldValidate: true });
    setAuthError('');
  };

  return (
    <div className="min-h-screen flex bg-[#f6f8fc]">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] bg-navy-950 text-white flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">EDMO 360</p>
            <p className="text-xs text-slate-400">Connected University</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 border border-indigo-400/30 px-3 py-1 text-xs font-semibold text-indigo-300 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            Intelligent Campaign Planning & Approval Platform
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Plan, validate, and launch enrollment campaigns with confidence.
          </h1>
          <p className="text-slate-400 mt-4 text-sm leading-relaxed">
            Built for Connected University teams with deterministic budget planning, offline contextual copy generation, strict server-side compliance gates, and immutable audit trails.
          </p>

          <div className="mt-8 space-y-3">
            {[
              { icon: ShieldCheck, text: 'Server-side RBAC, Google 30/90 checks & consent verification' },
              { icon: CheckCircle2, text: 'Explicit approval gates that revoke automatically on edit' },
              { icon: Lock, text: 'Append-only audit log with server-generated timestamps' },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-3 text-sm text-slate-300">
                <item.icon className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          Connected University • Simulated Launch Environment • Fictional Example Data Only
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">EDMO 360</p>
              <p className="text-xs text-slate-500">Connected University</p>
            </div>
          </div>

          <div className="edmo-card p-7 sm:p-8 shadow-elevated">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">
              Access Connected University’s campaign governance workspace.
            </p>

            {authError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="edmo-label">
                  University Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@connected.example.edu"
                  className="edmo-input"
                  {...register('email', {
                    required: 'Email address is required.',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Enter a valid email address.',
                    },
                  })}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="edmo-label">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="edmo-input pr-10"
                    {...register('password', {
                      required: 'Password is required.',
                      minLength: { value: 6, message: 'Password must be at least 6 characters.' },
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Remember me on this device
                </label>
                <span className="text-[11px] text-slate-400">JWT secured</span>
              </div>

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Sign in to EDMO 360
              </Button>
            </form>

            {/* Demo Account Directory */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                Demo Accounts (Password documented in README)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('marketing@connected.example.edu')}
                  className="text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50 hover:border-indigo-200 px-3 py-2 transition"
                >
                  <p className="text-xs font-bold text-slate-900">Marketing Role</p>
                  <p className="text-[11px] text-slate-500 truncate">marketing@connected.example.edu</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('advisor@connected.example.edu')}
                  className="text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-amber-50 hover:border-amber-200 px-3 py-2 transition"
                >
                  <p className="text-xs font-bold text-slate-900">Admissions Advisor</p>
                  <p className="text-[11px] text-slate-500 truncate">advisor@connected.example.edu</p>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                Click an account above to populate the email field. Enter the seeded demo password from README.md.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
