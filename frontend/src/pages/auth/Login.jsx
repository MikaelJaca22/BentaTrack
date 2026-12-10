import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { extractError } from '../../api/client.js';
import AuthLayout from '../../components/AuthLayout.jsx';
import Input from '../../components/Input.jsx';
import useAuthFade from './useAuthFade.js';

const REMEMBERED_USERNAME_KEY = 'bentatrack_remembered_username';

function loadRememberedUsername() {
  try {
    return localStorage.getItem(REMEMBERED_USERNAME_KEY) || '';
  } catch {
    return '';
  }
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { fadeClass, handleFadeLink } = useAuthFade();
  const [username, setUsername] = useState(loadRememberedUsername);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(
    () => loadRememberedUsername().length > 0,
  );
  const [error, setError] = useState('');
  const [forgotInfo, setForgotInfo] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // "Remember me" only pre-fills the username next time; the session
      // token itself is already persisted by the auth context.
      try {
        if (remember) {
          localStorage.setItem(REMEMBERED_USERNAME_KEY, username);
        } else {
          localStorage.removeItem(REMEMBERED_USERNAME_KEY);
        }
      } catch {
        // Storage unavailable (private mode etc.) — login still proceeds.
      }
      const user = await login(username, password);
      navigate(user.role === 'store_owner' ? '/owner' : '/supplier');
    } catch (err) {
      setError(extractError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className={`${fadeClass} mx-auto w-full max-w-md`}>
        <h1 className="sr-only">Sign in to BentaTrack</h1>
        <form id="login-form" onSubmit={onSubmit} className="space-y-3">
          <Input
            name="username"
            aria-label="Username"
            icon={User}
            compact
            placeholder="Enter your username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            name="password"
            aria-label="Password"
            icon={Lock}
            compact
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="flex h-7 w-7 items-center justify-center rounded-full text-black transition-colors hover:bg-gray100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {showPassword ? (
                  <EyeOff size={16} strokeWidth={1.8} />
                ) : (
                  <Eye size={16} strokeWidth={1.8} />
                )}
              </button>
            }
          />

          <div className="flex items-center justify-between pt-1">
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-black">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-gray900 accent-black"
              />
              Remember me
            </label>
            <button
              type="button"
              onClick={() => setForgotInfo((v) => !v)}
              aria-expanded={forgotInfo}
              className="text-sm font-medium text-black transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
            >
              Forgot password?
            </button>
          </div>

          {forgotInfo ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-2xl bg-gray100 px-3.5 py-2.5 text-xs leading-relaxed text-gray800"
            >
              <Info size={14} strokeWidth={1.8} className="mt-0.5 shrink-0" />
              <span>
                Password reset isn&rsquo;t available in BentaTrack yet (there
                is no email or reset flow). If you can&rsquo;t access your
                account, create a new account with a different username.
              </span>
            </p>
          ) : null}

          {error ? (
            <p className="flex items-center gap-1.5 text-sm font-medium text-black">
              <AlertCircle size={16} className="shrink-0" strokeWidth={1.5} />{' '}
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-full bg-black text-sm font-semibold text-white transition-colors hover:bg-gray900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogIn size={16} strokeWidth={2} />
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-4" aria-hidden="true">
          <span className="h-px flex-1 bg-gray300" />
          <span className="text-xs font-medium tracking-widest text-gray600">
            OR
          </span>
          <span className="h-px flex-1 bg-gray300" />
        </div>

        <Link
          to="/create-account"
          onClick={(e) => handleFadeLink(e, '/create-account')}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-full border-2 border-black bg-white text-sm font-semibold text-black transition-colors hover:bg-gray100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <UserPlus size={16} strokeWidth={2} />
          Create Account
        </Link>
      </div>
    </AuthLayout>
  );
}
