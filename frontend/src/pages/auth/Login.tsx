import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { getRoleHome } from '../../routes';

import { Store, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const { storeName, logoUrl, fetchPublic } = useSettingsStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const clearFieldError = (field: 'email' | 'password') =>
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineError('');

    // DOM fallback: password managers (KeePass, Bitwarden, etc.) inject values
    // directly into the DOM, bypassing React's synthetic onChange. Reading from
    // the DOM ensures we get the actual field value even when React state is stale.
    const emailEl = document.getElementById('email') as HTMLInputElement | null;
    const passwordEl = document.getElementById('password') as HTMLInputElement | null;
    const emailValue = email || emailEl?.value || '';
    const passwordValue = password || passwordEl?.value || '';

    // Sync React state if DOM had a value we missed
    if (!email && emailValue) setEmail(emailValue);
    if (!password && passwordValue) setPassword(passwordValue);

    // Client-side validation
    const errs: { email?: string; password?: string } = {};
    if (!emailValue.trim()) errs.email = 'Please enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue.trim())) errs.email = 'Please enter a valid email address.';
    if (!passwordValue) errs.password = 'Please enter your password.';
    if (Object.keys(errs).length) { setFieldErrors(errs); return; }

    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: emailValue.trim(), password: passwordValue });
      const { user, accessToken } = res.data.data;
      setAuth(user, accessToken);
      toast.success(`Welcome back, ${user.firstName}!`);
      fetchPublic();
      navigate(getRoleHome(user.role), { replace: true });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string }; status?: number } };
      const status = axiosErr?.response?.status;
      const serverMsg = axiosErr?.response?.data?.message;

      let msg: string;
      if (!axiosErr?.response) {
        msg = 'Cannot connect to server. Please check your internet connection.';
      } else if (status === 401) {
        msg = serverMsg || 'Incorrect email or password. Please try again.';
      } else if (status === 403) {
        msg = serverMsg || 'Your account has been deactivated. Contact your administrator.';
      } else if (status && status >= 500) {
        msg = 'Something went wrong on our end. Please try again in a moment.';
      } else {
        msg = serverMsg || 'Login failed. Please check your credentials and try again.';
      }

      setInlineError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-800 px-4">
      <div className="w-full max-w-md px-8 py-10 bg-white rounded-2xl shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="h-16 w-16 rounded-2xl bg-indigo-600 flex items-center justify-center mb-4 overflow-hidden">
            {logoUrl ? (
              <img src={logoUrl} alt={storeName} className="h-full w-full object-cover" />
            ) : (
              <Store className="h-8 w-8 text-white" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{storeName}</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to your account</p>
        </div>

        {/* Inline error banner */}
        {inlineError && (
          <div className="flex items-start gap-2 mb-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{inlineError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" autoComplete="on" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              name="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearFieldError('email'); setInlineError(''); }}
              onAnimationStart={(e) => {
                if (e.animationName === 'onAutoFillStart') {
                  setEmail((e.target as HTMLInputElement).value);
                  clearFieldError('email');
                }
              }}
              autoComplete="email"
              placeholder="admin@albarkat.pk"
              disabled={loading}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                fieldErrors.email ? 'border-red-400 bg-red-50' : 'border-gray-300'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />{fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPass ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); clearFieldError('password'); setInlineError(''); }}
                onAnimationStart={(e) => {
                  if (e.animationName === 'onAutoFillStart') {
                    setPassword((e.target as HTMLInputElement).value);
                    clearFieldError('password');
                  }
                }}
                autoComplete="current-password"
                placeholder="••••••••"
                disabled={loading}
                className={`w-full rounded-lg border px-4 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                  fieldErrors.password ? 'border-red-400 bg-red-50' : 'border-gray-300'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                tabIndex={-1}
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />{fieldErrors.password}
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-sm text-indigo-600 hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="mt-6 p-3 bg-gray-50 rounded-lg text-xs text-gray-500 space-y-0.5">
          <p className="font-medium mb-1 text-gray-600">Demo Credentials <span className="font-normal">(password: Password123!)</span></p>
          <p>Admin: admin@albarkat.pk</p>
          <p>Manager: manager1@albarkat.pk &nbsp;/&nbsp; manager2@albarkat.pk</p>
          <p>Cashier: cashier1@albarkat.pk &nbsp;/&nbsp; cashier2@albarkat.pk &nbsp;/&nbsp; cashier3@albarkat.pk</p>
          <p>Inventory: inventory@albarkat.pk</p>
        </div>
      </div>
    </div>
  );
}
