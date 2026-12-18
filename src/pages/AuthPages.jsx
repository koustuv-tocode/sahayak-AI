import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, Lock, Mail, Sparkles, Store, User } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useRetailData } from '../context/RetailDataContext';
import { apiClient } from '../services/apiClient';

export function LoginPage() {
  const navigate = useNavigate();
  const { signInUser } = useRetailData();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.login(form);
      signInUser(res.user, res.token, res.retailers || (res.retailer ? [res.retailer] : []));
      navigate('/dashboard');
    } catch (err) {
      // If backend isn't running, allow demo sign-in gracefully with clear notice
      if (err.message?.toLowerCase().includes('fetch') || err.name === 'AbortError') {
        signInUser(
          {
            id: 'demo-session',
            name: form.email.split('@')[0] || 'Retail Partner',
            email: form.email,
            storeName: 'RetailMind Demo Store',
            role: 'Retailer Admin (Demo Mode)',
          },
          null
        );
        navigate('/dashboard');
      } else {
        setError(err.message || 'Unable to sign in.');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleQuickDemo() {
    signInUser(
      {
        id: 'demo-retailer-01',
        name: 'Elena Vance',
        email: 'elena@retailmind.demo',
        storeName: 'MetroTech Retail Group',
        role: 'Retail Operations Lead',
      },
      null
    );
    navigate('/dashboard');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="surface-card w-full max-w-md rounded-3xl p-8">
          <div className="text-center">
            <div className="accent-gradient mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-blue-600/20">
              <BarChart3 className="h-6 w-6" />
            </div>
            <h1 className="font-display mt-4 text-2xl font-bold text-slate-900">
              Sign in to RetailMind AI
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Access your multi-store analytics and AI assistant
            </p>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="owner@retailstore.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="accent-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleQuickDemo}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              Continue with One-Click Demo Account
            </button>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            New retailer?{' '}
            <Link to="/register" className="font-semibold text-blue-600 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { signInUser } = useRetailData();
  const [form, setForm] = useState({ name: '', storeName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.register(form);
      signInUser(res.user, res.token, res.retailers || (res.retailer ? [res.retailer] : []));
      navigate('/dashboard');
    } catch (err) {
      if (err.message?.toLowerCase().includes('fetch') || err.name === 'AbortError') {
        signInUser(
          {
            id: `demo-${Date.now()}`,
            name: form.name,
            email: form.email,
            storeName: form.storeName || 'My Retail Store',
            role: 'Retailer Admin (Demo Mode)',
          },
          null
        );
        navigate('/dashboard');
      } else {
        setError(err.message || 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="surface-card w-full max-w-md rounded-3xl p-8">
          <div className="text-center">
            <div className="accent-gradient mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-blue-600/20">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="font-display mt-4 text-2xl font-bold text-slate-900">
              Create your Retailer Account
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Start analyzing Excel sales &amp; inventory sheets in seconds
            </p>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Your Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Elena Vance"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Store / Shop Name
              </label>
              <div className="relative">
                <Store className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={form.storeName}
                  onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                  placeholder="UrbanMart Central"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="elena@urbanmart.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="accent-gradient flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 disabled:opacity-60"
            >
              {loading ? 'Creating workspace...' : 'Get Started Free'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-blue-600 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
