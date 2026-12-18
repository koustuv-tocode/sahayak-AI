import { ArrowUpRight, Bot, FileSpreadsheet, Sparkles, TrendingUp } from 'lucide-react';

export default function DashboardPreviewIllustration() {
  const bars = [42, 64, 53, 78, 69, 92, 84, 98];

  return (
    <div className="relative mx-auto w-full max-w-2xl">
      {/* Subtle Glow Behind Preview */}
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-blue-600/15 via-indigo-500/10 to-purple-600/15 blur-2xl" />

      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/10">
        {/* Browser Chrome */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <span className="rounded-md bg-white px-3 py-0.5 text-[11px] font-medium text-slate-500 border border-slate-200/70">
            app.retailmind.ai/dashboard
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
            Illustrative Preview
          </span>
        </div>

        {/* Preview Body */}
        <div className="p-5 space-y-4">
          {/* Top KPI Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[11px] font-medium text-slate-500">Total Revenue</p>
              <p className="font-display mt-1 text-lg font-bold text-slate-900">$148,920</p>
              <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-600">
                <ArrowUpRight className="h-3 w-3" /> +18.4%
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[11px] font-medium text-slate-500">Net Profit</p>
              <p className="font-display mt-1 text-lg font-bold text-slate-900">$61,450</p>
              <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600">
                41.2% margin
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="text-[11px] font-medium text-slate-500">Restock Alerts</p>
              <p className="font-display mt-1 text-lg font-bold text-slate-900">4 SKUs</p>
              <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-violet-600">
                AI Prioritized
              </span>
            </div>
          </div>

          {/* Chart + AI Card */}
          <div className="grid gap-3 sm:grid-cols-5">
            <div className="sm:col-span-3 rounded-xl border border-slate-100 bg-white p-3.5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-semibold text-slate-800">Multi-Store Sales Velocity</span>
                </div>
                <span className="text-[10px] font-medium text-slate-400">30D</span>
              </div>
              <div className="flex h-28 items-end gap-2 pt-2">
                {bars.map((height, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-blue-600 to-violet-500 transition-all"
                      style={{ height: `${height}%`, opacity: 0.72 + idx * 0.035 }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2 rounded-xl navy-gradient p-3.5 text-white flex flex-col justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
                  <Bot className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold">RetailMind Assistant</span>
              </div>
              <div className="my-2.5 space-y-2 text-[11px]">
                <div className="rounded-lg bg-white/10 px-2.5 py-1.5 text-slate-200">
                  “Which shop offers the lowest price for Wireless Earbuds?”
                </div>
                <div className="rounded-lg bg-blue-500/20 border border-blue-400/30 px-2.5 py-1.5 text-blue-100">
                  <Sparkles className="inline h-3 w-3 mr-1 text-violet-300" />
                  UrbanMart Central is lowest at $121.26 (vs $135.45 at Apex).
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <FileSpreadsheet className="h-3 w-3 text-emerald-400" />
                <span>Synced from 4 Excel sheets</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
