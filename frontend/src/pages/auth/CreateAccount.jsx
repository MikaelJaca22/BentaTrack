import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AtSign,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Store,
  Truck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { extractError } from '../../api/client.js';
import AuthLayout from '../../components/AuthLayout.jsx';
import Input from '../../components/Input.jsx';
import useAuthFade from './useAuthFade.js';

function PasswordVisibilityToggle({ show, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={show ? 'Hide password' : 'Show password'}
      aria-pressed={show}
      className="flex h-7 w-7 items-center justify-center rounded-full text-black transition-colors hover:bg-gray100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {show ? (
        <EyeOff size={16} strokeWidth={1.8} color="#2563EB" />
      ) : (
        <Eye size={16} strokeWidth={1.8} color="#2563EB" />
      )}
    </button>
  );
}

export default function CreateAccount() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { fadeClass, handleFadeLink } = useAuthFade();
  const [role, setRole] = useState('store_owner');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [busy, setBusy] = useState(false);

  function clientValidate() {
    const fe = {};
    if (!name.trim()) fe.name = 'Name is required';
    if (!/^[A-Za-z0-9_.]{4,20}$/.test(username))
      fe.username = 'Username must be 4-20 chars: letters, numbers, underscore, period';
    if (password.length < 8) fe.password = 'Password must be at least 8 characters';
    if (password !== confirm) fe.confirm = 'Passwords do not match';
    setFieldErr(fe);
    return Object.keys(fe).length === 0;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!clientValidate()) return;
    setBusy(true);
    try {
      const user = await register({ role, name, username, password });
      navigate(user.role === 'store_owner' ? '/owner' : '/supplier');
    } catch (err) {
      const { message, field } = extractError(err);
      setError(message);
      if (field) setFieldErr((p) => ({ ...p, [field]: message }));
    } finally {
      setBusy(false);
    }
  }

  const nameLabel = role === 'store_owner' ? 'Store Owner Name' : 'Supplier Name';
  const namePlaceholder =
    role === 'store_owner' ? 'Enter your full name' : 'Enter your supplier name';

  return (
    <AuthLayout whitePanel>
      <div className={`${fadeClass} mx-auto w-full max-w-md`}>
        <h1 className="sr-only">Create your BentaTrack account</h1>
        <form id="create-account-form" onSubmit={onSubmit} className="space-y-3">
          {/* Account type toggle */}
          <div>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
              {[
                {
                  v: 'store_owner',
                  l: 'Store Owner',
                  Icon: Store,
                  activeCls: 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800',
                  inactiveCls: 'bg-white text-teal-700 border-teal-700 hover:bg-teal-50',
                },
                {
                  v: 'supplier',
                  l: 'Supplier',
                  Icon: Truck,
                  activeCls: 'bg-violet-600 text-white border-violet-600 hover:bg-violet-700',
                  inactiveCls: 'bg-white text-violet-600 border-violet-600 hover:bg-violet-50',
                },
              ].map((opt) => {
                const active = role === opt.v;
                return (
                  <button
                    type="button"
                    key={opt.v}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setRole(opt.v)}
                    className={`flex h-9 items-center justify-center gap-2 rounded-full border-2 px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                      active ? opt.activeCls : opt.inactiveCls
                    }`}
                  >
                    <opt.Icon size={16} strokeWidth={2} />
                    {opt.l}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            name="name"
            aria-label={nameLabel}
            icon={User}
            compact
            placeholder={namePlaceholder}
            autoComplete={role === 'store_owner' ? 'name' : 'organization'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErr.name}
          />
          <Input
            name="username"
            aria-label="Username"
            icon={AtSign}
            compact
            placeholder="Username (4-20 characters)"
            autoCapitalize="none"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            error={fieldErr.username}
          />
          <Input
            name="password"
            aria-label="Password"
            icon={Lock}
            compact
            type={showPassword ? 'text' : 'password'}
            placeholder="Password (at least 8 characters)"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErr.password}
            trailing={
              <PasswordVisibilityToggle
                show={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
              />
            }
          />
          <Input
            name="confirm"
            aria-label="Confirm Password"
            icon={Lock}
            compact
            type={showConfirm ? 'text' : 'password'}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={fieldErr.confirm}
            trailing={
              <PasswordVisibilityToggle
                show={showConfirm}
                onToggle={() => setShowConfirm((v) => !v)}
              />
            }
          />

          {error ? (
            <p className="flex items-center gap-1.5 text-sm font-medium text-black">
              <AlertCircle size={16} className="shrink-0" strokeWidth={1.5} color="#D97706" />{' '}
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-full bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus size={16} strokeWidth={2} />
            {busy ? 'Creating…' : 'Create Account'}
          </button>
        </form>

        <Link
          to="/login"
          onClick={(e) => handleFadeLink(e, '/login')}
          className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-full border-2 border-green-600 bg-white text-sm font-semibold text-green-600 transition-colors hover:bg-green-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <LogIn size={16} strokeWidth={2} />
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
