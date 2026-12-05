import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { extractError } from '../../api/client.js';
import Input from '../../components/Input.jsx';
import useAuthFade from './useAuthFade.js';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { fadeClass, handleFadeLink } = useAuthFade();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(username, password);
      navigate(user.role === 'store_owner' ? '/owner' : '/supplier');
    } catch (err) {
      setError(extractError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 overflow-hidden flex flex-col items-center justify-center px-4 py-10 bg-gray100 bg-cover bg-no-repeat"
      style={{
        backgroundImage: "url('/login-bg.png')",
        backgroundPosition: 'center bottom',
      }}
    >
      <div className={`w-full max-w-sm ${fadeClass}`}>
        <div className="text-center mb-8">
          <div className="flex justify-center mb-3">
            <img
              src="/logo.png"
              alt="BentaTrack logo"
              className="h-32 w-auto"
            />
          </div>
        </div>

        <form
          id="login-form"
          onSubmit={onSubmit}
          className="bg-white border border-gray200 rounded-xl p-6 space-y-4"
        >
          <Input
            label="Username"
            name="username"
            placeholder="Enter your username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error ? (
            <p className="flex items-center gap-1.5 text-sm font-medium text-black">
              <AlertCircle size={16} className="text-black" strokeWidth={1.5} /> {error}
            </p>
          ) : null}
        </form>

        {/* Link-style actions, outside the form */}
        <div className="flex items-center justify-center gap-3 mt-4">
          <button
            type="submit"
            form="login-form"
            disabled={busy}
            className="inline-flex items-center justify-center rounded-xl border border-gray200 bg-white px-4 py-2.5 text-sm font-semibold text-black shadow-sm transition-colors hover:bg-gray100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
          <Link
            to="/create-account"
            onClick={(e) => handleFadeLink(e, '/create-account')}
            className="inline-flex items-center justify-center rounded-xl border border-gray200 bg-white px-4 py-2.5 text-sm font-semibold text-black shadow-sm transition-colors hover:bg-gray100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}
