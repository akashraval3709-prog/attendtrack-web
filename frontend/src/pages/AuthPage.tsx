import { useEffect, useState } from 'react';
import { CalendarCheck2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { ApkDownloadCard } from '../components/ApkDownloadCard';
import { useApp } from '../context/AppContext';
import { isAndroidApp } from '../utils/nativeBridge';

type AuthMode = 'LOGIN' | 'SIGNUP' | 'FORGOT';

export function AuthPage() {
  const { login, signup } = useApp();
  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState<string | null>(null);
  const [resetRequested, setResetRequested] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slowWakeup, setSlowWakeup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    // Pre-warm Render server silently while user fills login/signup form
    if (navigator.onLine) {
      void api.health().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!busy) {
      setSlowWakeup(false);
      return;
    }
    const t = window.setTimeout(() => setSlowWakeup(true), 4000);
    return () => window.clearTimeout(t);
  }, [busy]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setResetRequested(false);
    setDevResetHint(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'LOGIN') {
        await login(email, password);
      } else if (mode === 'SIGNUP') {
        await signup(displayName, email, password);
      } else if (!resetRequested) {
        const res = await api.forgotPassword(email);
        setResetRequested(true);
        setInfo(res.message);
        if (res.reset_code) {
          setDevResetHint(res.reset_code);
        }
      } else {
        const res = await api.resetPassword(email, resetCode, newPassword);
        setMode('LOGIN');
        setResetRequested(false);
        setDevResetHint(null);
        setInfo(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-indigo-100 text-[#4F46E5] flex items-center justify-center mx-auto mb-3 shadow-sm">
            <CalendarCheck2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">AttendTrack</h1>
          <p className="text-sm text-[#475569] mt-1">
            Lectures, Fixed Tasks, Holidays &amp; Reports
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 sm:p-6">
          {mode !== 'FORGOT' ? (
            <div className="grid grid-cols-2 gap-2 mb-5">
              <button
                type="button"
                onClick={() => switchMode('LOGIN')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm transition ${
                  mode === 'LOGIN'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-slate-100 text-[#475569] hover:bg-slate-200/70'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => switchMode('SIGNUP')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm transition ${
                  mode === 'SIGNUP'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-slate-100 text-[#475569] hover:bg-slate-200/70'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-[#0F172A] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#4F46E5]" />
                Reset Password
              </h2>
              <button
                type="button"
                onClick={() => switchMode('LOGIN')}
                className="text-sm font-medium text-[#4F46E5] min-h-[44px] px-2"
              >
                Back to Login
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'SIGNUP' && (
              <div>
                <label className="block text-sm font-medium text-[#475569] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Akash"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#475569] mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            {mode !== 'FORGOT' && (
              <div>
                <label className="block text-sm font-medium text-[#475569] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'SIGNUP' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-3.5 pr-12 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#475569]"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'FORGOT' && resetRequested && (
              <>
                {devResetHint && (
                  <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-900">
                    Your 6-digit reset code: <strong className="font-bold">{devResetHint}</strong>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-[#475569] mb-1">
                    6-Digit Reset Code
                  </label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#475569] mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
              </>
            )}

            {mode === 'LOGIN' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => switchMode('FORGOT')}
                  className="text-sm font-medium text-[#4F46E5] min-h-[44px] px-1"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-[#DC2626]">
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-xl bg-green-50 border border-green-200 p-3 text-sm text-[#16A34A]">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] text-white font-semibold text-base hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {busy
                ? slowWakeup
                  ? 'Waking up server (~30s)...'
                  : 'Please wait...'
                : mode === 'LOGIN'
                ? 'Log In'
                : mode === 'SIGNUP'
                ? 'Sign Up & Start Tracking'
                : resetRequested
                ? 'Set New Password'
                : 'Send Reset Code'}
            </button>
          </form>
        </div>

        {!isAndroidApp() && (
          <div className="mt-4">
            <ApkDownloadCard />
          </div>
        )}
      </div>
    </div>
  );
}
