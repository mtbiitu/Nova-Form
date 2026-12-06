import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function SignInPage() {
  const { user, signInWithGoogle, signInWithEmail } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Sign In — NOVA FORM';
    if (user) navigate('/account');
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      navigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      navigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#07090B] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#101419] border border-white/14 rounded-2xl p-8 space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-1">Member Access</p>
          <h1 className="font-display text-2xl font-bold">Sign in to NOVA FORM</h1>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/40 text-xs text-rose-200 flex gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="w-full py-3 rounded-full bg-[#F5F7FA] text-[#07090B] text-sm font-semibold hover:bg-white transition disabled:opacity-50"
        >
          Continue with Google
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/10" />
          <span className="px-3 text-xs text-[#A1A8B0]">or email</span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signin-email" className="block text-xs text-[#A1A8B0] mb-1.5">Email</label>
            <input
              id="signin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1.5">
              <label htmlFor="signin-pass" className="text-xs text-[#A1A8B0]">Password</label>
              <Link to="/auth/forgot-password" className="text-xs text-[#C8FF00] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="signin-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#C8FF00]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-xs text-center text-[#A1A8B0]">
          New to NOVA FORM?{' '}
          <Link to="/auth/signup" className="text-[#C8FF00] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignUpPage() {
  const { signInWithGoogle, signUpWithEmail } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdNotice, setCreatedNotice] = useState(false);

  useEffect(() => {
    document.title = 'Create Account — NOVA FORM';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Full name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Valid email address is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await signUpWithEmail(name, email, password);
      setCreatedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#07090B] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#101419] border border-white/14 rounded-2xl p-8 space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.18em] text-[#C8FF00] mb-1">Join NOVA FORM</p>
          <h1 className="font-display text-2xl font-bold">Create Account</h1>
        </div>

        {createdNotice ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#C8FF00]/10 border border-[#C8FF00]/30 text-sm text-[#F5F7FA] flex gap-3">
              <Mail className="w-5 h-5 text-[#C8FF00] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Verification email sent</p>
                <p className="text-xs text-[#A1A8B0] mt-1">
                  Please click the verification link in your inbox before placing synced orders or modifying your profile.
                </p>
              </div>
            </div>
            <Link
              to="/account"
              className="block w-full text-center py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              Go to Account
            </Link>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/40 text-xs text-rose-200 flex gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setError('');
                setLoading(true);
                try {
                  await signInWithGoogle();
                  navigate('/account');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Google sign-in failed.');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full py-3 rounded-full bg-[#F5F7FA] text-[#07090B] text-sm font-semibold hover:bg-white transition"
            >
              Sign up with Google
            </button>

            <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-white/10">
              <div>
                <label htmlFor="signup-name" className="block text-xs text-[#A1A8B0] mb-1.5">Full Name</label>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                />
              </div>
              <div>
                <label htmlFor="signup-email" className="block text-xs text-[#A1A8B0] mb-1.5">Email</label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                />
              </div>
              <div>
                <label htmlFor="signup-pass" className="block text-xs text-[#A1A8B0] mb-1.5">Password (6+ chars)</label>
                <input
                  id="signup-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold hover:brightness-105 disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Create Account'}
              </button>
            </form>

            <p className="text-xs text-center text-[#A1A8B0]">
              Already have an account?{' '}
              <Link to="/auth/signin" className="text-[#C8FF00] hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Forgot Password — NOVA FORM';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Enter your account email.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#101419] border border-white/14 rounded-2xl p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold">Reset your password</h1>
        {sent ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#C8FF00]/10 border border-[#C8FF00]/30 text-sm flex gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#C8FF00] shrink-0" />
              <span>Password reset instructions have been sent to {email}.</span>
            </div>
            <Link to="/auth/signin" className="block text-center text-sm text-[#C8FF00] hover:underline">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <div>
              <label htmlFor="forgot-email" className="block text-xs text-[#A1A8B0] mb-1.5">Email Address</label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { confirmPasswordResetAction } = useAuth();
  const [params] = useSearchParams();
  const oobCode = params.get('oobCode') || '';
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Set New Password — NOVA FORM';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!oobCode) {
      setError('Missing password reset verification code.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    try {
      await confirmPasswordResetAction(oobCode, newPassword);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <div className="min-h-[75vh] bg-[#07090B] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#101419] border border-white/14 rounded-2xl p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold">Choose New Password</h1>
        {done ? (
          <div className="space-y-4">
            <p className="text-sm text-[#C8FF00]">Password updated successfully.</p>
            <Link to="/auth/signin" className="block w-full text-center py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold">
              Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <div>
              <label htmlFor="reset-pass" className="block text-xs text-[#A1A8B0] mb-1.5">New Password</label>
              <input
                id="reset-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#07090B] border border-white/15 text-sm text-[#F5F7FA]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#C8FF00] text-[#07090B] text-sm font-semibold"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
