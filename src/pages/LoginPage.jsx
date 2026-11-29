import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HERO_IMAGE } from '../data/journeys';
import { useAppState } from '../context/AppStateContext';
import { apiFetch, apiUrl } from '../lib/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, register, showToast } = useAppState();

  const initialMode = searchParams.get('mode') || 'signin';
  const resetTokenFromUrl = searchParams.get('token') || '';
  const oauthError = searchParams.get('oauthError');

  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup' | 'reset' | 'reset-confirm'
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(resetTokenFromUrl);
  const [devResetUrl, setDevResetUrl] = useState('');
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(oauthError || '');

  useEffect(() => {
    apiFetch('/api/auth/google/status')
      .then((d) => setGoogleConfigured(Boolean(d.configured)))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'reset') {
        const res = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          body: { email },
        });
        showToast(res.message);
        if (res.devResetUrl) {
          setDevResetUrl(res.devResetUrl);
          const parsedUrl = new URL(res.devResetUrl);
          const tok = parsedUrl.searchParams.get('token');
          if (tok) setResetToken(tok);
        } else {
          setMode('signin');
        }
        return;
      }

      if (mode === 'reset-confirm') {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: { token: resetToken, password },
        });
        showToast(res.message);
        setPassword('');
        setMode('signin');
        return;
      }

      if (mode === 'signup') {
        await register({ name, email, password, handle: handle || undefined });
      } else {
        await login({ email, password });
      }
      navigate('/profile');
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = () => {
    setMode('signin');
    setEmail('ren@michi.travel');
    setPassword('MichiDemo123!');
    setError('');
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Full-Bleed Forest Photo */}
      <div className="relative hidden overflow-hidden lg:block">
        <img
          src={HERO_IMAGE}
          alt="A forest path between cedar trees"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141A18]/80 via-[#141A18]/25 to-[#141A18]/30" />

        <div className="absolute inset-0 flex flex-col justify-between p-12 text-white">
          <p className="font-heading text-xl font-extrabold tracking-[-.02em]">
            MICHI / 道
          </p>
          <h2 className="font-heading max-w-md text-4xl font-extrabold leading-tight tracking-[-.04em]">
            Take the road that gives you a story.
          </h2>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-col justify-center bg-[var(--background)] px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <Link
            to="/"
            className="text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            ← Back to MICHI
          </Link>

          <p className="mt-8 text-xs font-bold uppercase tracking-[.18em] text-[var(--accent)]">
            {mode === 'signup'
              ? 'JOIN THE ATLAS'
              : mode === 'reset' || mode === 'reset-confirm'
                ? 'ACCOUNT RECOVERY'
                : 'WELCOME BACK'}
          </p>
          <h1 className="font-heading mt-2 text-3xl font-extrabold tracking-[-.04em] text-[var(--foreground)] sm:text-4xl">
            {mode === 'signup'
              ? 'Start your field book.'
              : mode === 'reset'
                ? 'Reset your password.'
                : mode === 'reset-confirm'
                  ? 'Choose a new password.'
                  : 'Good to see you again.'}
          </h1>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 px-4 py-3 text-xs font-semibold text-[var(--destructive)]"
            >
              {error}
            </div>
          )}

          {devResetUrl && mode === 'reset' && (
            <div className="mt-5 rounded-xl border border-[var(--primary)]/40 bg-[var(--secondary)] p-4 text-xs">
              <p className="font-bold text-[var(--foreground)]">
                Dev Reset Link Ready
              </p>
              <p className="mt-1 text-[var(--muted-foreground)]">
                No external email server needed in local mode. Click below to
                finish resetting your password:
              </p>
              <button
                type="button"
                onClick={() => setMode('reset-confirm')}
                className="mt-2.5 rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-bold text-[var(--primary-foreground)]"
              >
                Continue to reset password →
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {mode === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="login-name"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                  >
                    Full name
                  </label>
                  <input
                    id="login-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ren Nakamura"
                    className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-handle"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                  >
                    Handle (optional)
                  </label>
                  <input
                    id="login-handle"
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="@renfinds"
                    className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </>
            )}

            {mode !== 'reset-confirm' && (
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            {mode === 'reset-confirm' && (
              <div>
                <label
                  htmlFor="reset-token"
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                >
                  Reset token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-4 text-xs text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
                  >
                    {mode === 'reset-confirm' ? 'New password' : 'Password'}
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMode('reset');
                      }}
                      className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={mode === 'signin' ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-2 h-12 w-full rounded-xl border border-[var(--input)] bg-[var(--card)] px-4 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="michi-interactive h-12 w-full rounded-full bg-[var(--accent)] text-sm font-bold text-[#141A18] hover:bg-[#ff8c60] disabled:opacity-60"
            >
              {submitting
                ? 'Please wait…'
                : mode === 'signup'
                  ? 'Create account →'
                  : mode === 'reset'
                    ? 'Prepare reset link →'
                    : mode === 'reset-confirm'
                      ? 'Update password →'
                      : 'Sign in →'}
            </button>

            {mode === 'signin' && (
              <button
                type="button"
                onClick={fillDemoAccount}
                className="w-full rounded-full border border-[var(--border)] bg-[var(--secondary)]/60 py-2.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                Use demo traveller (@renfinds)
              </button>
            )}

            {googleConfigured && (mode === 'signin' || mode === 'signup') && (
              <a
                href={apiUrl('/api/auth/google')}
                className="michi-interactive flex h-12 w-full items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-sm font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                Continue with Google
              </a>
            )}
          </form>

          <p className="mt-8 text-center text-xs text-[var(--muted-foreground)]">
            {mode === 'signin' ? (
              <>
                New to MICHI?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('signup');
                  }}
                  className="font-bold text-[var(--foreground)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('signin');
                  }}
                  className="font-bold text-[var(--foreground)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
