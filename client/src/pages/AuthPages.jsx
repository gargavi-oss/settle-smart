import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { LogoMark } from '../components/Logo.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Tenant', sub: 'Aarav Sharma', email: 'aarav@settlesmart.in', password: 'Password123!' },
  { label: 'Landlord', sub: 'Rajesh Verma', email: 'rajesh.landlord@settlesmart.in', password: 'Password123!' },
  { label: 'Admin', sub: 'Meera Nair', email: 'admin@settlesmart.in', password: 'Password123!' },
  { label: 'Employer HR', sub: 'Vikramjit Gill', email: 'hr@techchandigarh.in', password: 'Password123!' },
];

function routeForRole(role) {
  if (role === 'landlord') return '/landlord';
  if (role === 'admin') return '/admin';
  if (role === 'employer') return '/employer';
  return '/dashboard';
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-12 pb-20 lg:pb-12 bg-[#F1F5F9]">
      <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-6">
        <div className="space-y-1.5">
          <div className="mb-3">
            <LogoMark className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="text-sm text-slate-500">Log in to your Settle Smart account</p>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#2563EB] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-5 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Quick Demo Logins
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-[#2563EB] text-left transition-colors cursor-pointer"
              >
                <span className="block text-xs font-semibold text-slate-900">{acc.label}</span>
                <span className="block text-[11px] text-slate-500">{acc.sub}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          New here?{' '}
          <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'tenant',
    phone: '',
    agencyName: '',
    companyName: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-12 pb-20 lg:pb-12 bg-[#F1F5F9]">
      <div className="w-full max-w-[440px] bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
          <p className="text-sm text-slate-500">Pick your role to get started</p>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">I am a...</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'tenant', label: 'Tenant' },
                { id: 'landlord', label: 'Landlord' },
                { id: 'employer', label: 'Employer HR' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setForm({ ...form, role: r.id })}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    form.role === r.id
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91-9876543210"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {form.role === 'landlord' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Agency / Portfolio Name</label>
              <input
                type="text"
                value={form.agencyName}
                onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
                placeholder="Tricity Homes"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          {form.role === 'employer' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="TechCorp Chandigarh"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setStatusMsg(res.message);
      if (res.devResetToken) {
        setDevToken(res.devResetToken);
        setToken(res.devResetToken);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      setStatusMsg(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-12 pb-20 lg:pb-12 bg-[#F1F5F9]">
      <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p>{statusMsg}</p>
              {devToken && (
                <p className="font-mono text-[11px] mt-1 text-slate-900">
                  Reset Token: <strong>{devToken}</strong>
                </p>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleRequestToken} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">1. Request Reset Token</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your account email"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
          >
            Send Reset Token
          </button>
        </form>

        <form onSubmit={handleReset} className="space-y-3 border-t border-slate-100 pt-4">
          <label className="block text-xs font-semibold text-slate-700">2. Set New Password</label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Reset token"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
