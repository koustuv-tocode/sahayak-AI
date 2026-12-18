import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  LogOut,
  RotateCcw,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useRetailData } from '../context/RetailDataContext';
import { apiClient } from '../services/apiClient';
import { downloadSampleExcelTemplate } from '../data/sampleRetailData';

export default function SettingsPage() {
  const {
    user,
    updateUserProfile,
    signOutUser,
    isDemoMode,
    isAuthenticated,
    stores,
    retailers,
    activeRetailerId,
    selectActiveRetailer,
    addAuthorizedRetailer,
    records,
    loadDemoDataset,
    clearAllData,
  } = useRetailData();

  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCity, setNewStoreCity] = useState('');
  const [storeNotice, setStoreNotice] = useState('');

  const [profileForm, setProfileForm] = useState({
    name: user.name || '',
    storeName: user.storeName || '',
    email: user.email || '',
    role: user.role || '',
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [healthInfo, setHealthInfo] = useState(null);

  useEffect(() => {
    apiClient
      .getHealth()
      .then((res) => setHealthInfo({ reachable: true, ...res }))
      .catch(() => setHealthInfo({ reachable: false }));
  }, []);

  function handleSaveProfile(e) {
    e.preventDefault();
    updateUserProfile(profileForm);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  }

  async function handleCreateRetailer(e) {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    setStoreNotice('');
    try {
      const created = await addAuthorizedRetailer(newStoreName.trim(), { city: newStoreCity.trim() });
      if (created) {
        setNewStoreName('');
        setNewStoreCity('');
        setStoreNotice(`Added store "${created.shopName}" to your authorized workspace.`);
        setTimeout(() => setStoreNotice(''), 3500);
      }
    } catch (err) {
      setStoreNotice(err.message || 'Unable to add store.');
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          Workspace &amp; Platform Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your retailer profile, inspect backend/MongoDB/AI connectivity, and control your
          active dataset.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Retailer Profile Form */}
        <div className="surface-card rounded-3xl p-6 lg:col-span-7">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Retailer Profile
              </h2>
              <p className="text-xs text-slate-500">
                Displayed across your dashboard and exported workspace reports
              </p>
            </div>
          </div>

          {savedNotice && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Profile settings saved.
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Organization / Store Group
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.storeName}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, storeName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Role Title
                </label>
                <input
                  type="text"
                  value={profileForm.role}
                  onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm"
              >
                <Save className="h-4 w-4" />
                Save Changes
              </button>

              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Sign Out / Reset User
              </button>
            </div>
          </form>
        </div>

        {/* Backend, MongoDB & AI Diagnostics */}
        <div className="space-y-6 lg:col-span-5">
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Backend &amp; AI Architecture Status
                </h2>
                <p className="text-xs text-slate-500">
                  API keys stay exclusively in server environment variables
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <Server className="h-4 w-4 text-blue-600" />
                  Node / Express API
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    healthInfo?.reachable
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {healthInfo?.reachable ? 'Online' : 'Offline (Local Demo)'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <Database className="h-4 w-4 text-emerald-600" />
                  MongoDB Persistence
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    healthInfo?.mongoConnected
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {healthInfo?.mongoConnected ? 'Connected' : 'In-Memory / Demo'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <Cpu className="h-4 w-4 text-violet-600" />
                  Server LLM Key
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    healthInfo?.aiConfigured
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {healthInfo?.ai?.geminiConfigured
                    ? `Gemini (${healthInfo.ai.model})`
                    : healthInfo?.ai?.openAiConfigured
                    ? `OpenAI (${healthInfo.ai.model})`
                    : 'Grounded Fallback'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-[11px] leading-relaxed text-blue-900 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
              <span>
                Configure <code className="font-mono font-semibold">MONGODB_URI</code>,{' '}
                <code className="font-mono font-semibold">OPENAI_API_KEY</code>, or{' '}
                <code className="font-mono font-semibold">GEMINI_API_KEY</code> in{' '}
                <code className="font-mono">server/.env</code> to enable cloud persistence and live
                LLM responses without exposing secrets to the browser.
              </span>
            </div>
          </div>

          {/* Authorized Multi-Store Management */}
          {isAuthenticated && (
            <div className="surface-card rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Authorized Store Profiles ({retailers.length})
              </h2>
              {storeNotice && (
                <p className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800">
                  {storeNotice}
                </p>
              )}
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {retailers.map((r) => (
                  <button
                    key={r.retailerId}
                    type="button"
                    onClick={() => selectActiveRetailer(r.retailerId)}
                    className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                      activeRetailerId === r.retailerId
                        ? 'border-blue-300 bg-blue-50 text-blue-900'
                        : 'border-slate-100 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-semibold truncate">{r.shopName}</span>
                    <span className="text-[10px] font-medium opacity-75">
                      {activeRetailerId === r.retailerId ? 'Active' : r.shopInfo?.city || 'Store'}
                    </span>
                  </button>
                ))}
              </div>
              <form onSubmit={handleCreateRetailer} className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  placeholder="New store name"
                  className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="accent-gradient rounded-xl px-3 py-2 text-xs font-semibold text-white"
                >
                  Add Store
                </button>
              </form>
            </div>
          )}

          {/* Dataset Controls */}
          <div className="surface-card rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Dataset Management
            </h2>
            <p className="text-xs text-slate-500">
              Currently holding <strong>{records.length}</strong> sales rows across{' '}
              <strong>{stores.length}</strong> store(s) ({isDemoMode ? 'Demo Mode' : 'User Upload'}).
            </p>
            <div className="grid gap-2.5">
              <button
                type="button"
                onClick={() => downloadSampleExcelTemplate('Sample_Retailer_Store')}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-blue-600" />
                Download Sample Excel Template
              </button>
              <button
                type="button"
                onClick={loadDemoDataset}
                className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                <RotateCcw className="h-4 w-4" />
                Restore 4-Store Demo Dataset
              </button>
              <button
                type="button"
                onClick={clearAllData}
                className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-4 w-4" />
                Clear All Workspace Data
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
