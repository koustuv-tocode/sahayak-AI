import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Database,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Package,
  PieChart,
  RotateCcw,
  Settings,
  Store,
  X,
} from 'lucide-react';
import { useRetailData } from '../../context/RetailDataContext';

const SIDEBAR_LINKS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Sales Analyser', to: '/sales-analyser', icon: PieChart },
  { label: 'Upload Data', to: '/upload', icon: FileSpreadsheet },
  { label: 'Analytics', to: '/analytics', icon: LineChart },
  { label: 'AI Assistant', to: '/assistant', icon: Bot },
  { label: 'Products', to: '/products', icon: Package },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const {
    stores,
    selectedStore,
    setSelectedStore,
    isDemoMode,
    loadDemoDataset,
    backendStatus,
    user,
    signOutUser,
  } = useRetailData();

  const statusBadge =
    backendStatus === 'connected-mongo'
      ? { label: 'MongoDB Connected', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : backendStatus === 'connected-memory'
      ? { label: 'API Active (In-Memory)', cls: 'bg-blue-50 text-blue-700 border-blue-200' }
      : { label: 'Frontend Demo Engine', cls: 'bg-violet-50 text-violet-700 border-violet-200' };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-[#0A192F] text-slate-200 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="accent-gradient flex h-8 w-8 items-center justify-center rounded-lg text-white">
              <BarChart3 className="h-4 w-4" />
            </div>
            <span className="font-display text-base font-bold text-white">
              RetailMind <span className="text-blue-400">AI</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav className="mt-2.5 space-y-1">
            {SIDEBAR_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-8 px-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Dataset Status
            </p>
            <div className="mt-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Database className="h-3.5 w-3.5 text-blue-400" />
                <span>{isDemoMode ? 'Sample Demo Data' : 'Uploaded Retailer Data'}</span>
              </div>
              <p className="mt-1.5 text-slate-400 leading-relaxed">
                {stores.length} store{stores.length === 1 ? '' : 's'} active in workspace calculations.
              </p>
              {!isDemoMode && (
                <button
                  type="button"
                  onClick={loadDemoDataset}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore Demo Dataset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-800 p-4 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Back to Website
          </Link>
          <div className="flex items-center justify-between rounded-xl bg-slate-900/70 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.storeName}</p>
            </div>
            <button
              type="button"
              onClick={signOutUser}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Store Filter */}
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <Store className="h-4 w-4 text-blue-600 shrink-0" />
              <select
                value={selectedStore}
                onChange={(e) => setSelectedStore(e.target.value)}
                aria-label="Filter by store"
                className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none"
              >
                <option value="ALL">All Stores ({stores.length})</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isDemoMode && (
              <span className="hidden sm:inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                Demo Mode · Sample Data
              </span>
            )}
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${statusBadge.cls}`}
            >
              {statusBadge.label}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
