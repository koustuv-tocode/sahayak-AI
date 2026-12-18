import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Boxes,
  DollarSign,
  Download,
  FileSpreadsheet,
  GitCompare,
  Layers,
  TrendingUp,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const PLATFORM_FEATURES = [
  {
    icon: FileSpreadsheet,
    title: 'Excel Data Upload',
    route: '/upload',
    cta: 'Try Excel Upload',
    accent: 'bg-blue-50 text-blue-600 border-blue-100',
    description:
      'Drag-and-drop .xlsx, .xls, or .csv files with instant format checks, automatic header mapping, missing-column detection, and live spreadsheet preview tables.',
    highlights: ['Supports .xlsx, .xls, .csv', 'Missing/invalid column alerts', 'Replace or remove files anytime'],
  },
  {
    icon: TrendingUp,
    title: 'Automated Sales Analysis',
    route: '/analytics',
    cta: 'View Sales Trends',
    accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    description:
      'Automatically aggregates raw line items into daily, weekly, and monthly sales velocity charts so you can spot seasonal peaks and weekend lifts.',
    highlights: ['Daily, weekly & monthly views', 'Store-level filtering', 'Zero manual formulas'],
  },
  {
    icon: BarChart3,
    title: 'Product Performance Tracking',
    route: '/products',
    cta: 'Inspect Products',
    accent: 'bg-violet-50 text-violet-600 border-violet-100',
    description:
      'Ranks best-selling SKUs alongside low-performing or zero-sale items so merchandising teams know exactly which products drive growth.',
    highlights: ['Best-selling product leaderboard', 'Slow-moving SKU detection', 'Category breakdown'],
  },
  {
    icon: DollarSign,
    title: 'Revenue and Profit Analysis',
    route: '/dashboard',
    cta: 'Open Dashboard',
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    description:
      'Pairs selling price with purchase cost to compute true gross profit and percentage margin across every SKU, category, and retail outlet.',
    highlights: ['Net profit & margin %', 'Purchase vs. selling price math', 'High-margin SKU ranking'],
  },
  {
    icon: Boxes,
    title: 'Stock and Inventory Insights',
    route: '/analytics',
    cta: 'Check Inventory',
    accent: 'bg-amber-50 text-amber-600 border-amber-100',
    description:
      'Tracks available stock and unsold quantities across stores, surfacing prioritized restock recommendations before high-velocity items sell out.',
    highlights: ['Available stock snapshots', 'Unsold stock tracking', 'Restock priority alerts'],
  },
  {
    icon: GitCompare,
    title: 'Multi-Store Product Price Comparison',
    route: '/analytics',
    cta: 'Compare Stores',
    accent: 'bg-blue-50 text-blue-600 border-blue-100',
    description:
      'Cross-references identical products across participating shops to highlight the lowest-price retailer, highest-price outlet, and exact price spread.',
    highlights: ['Lowest-price shop finder', 'Side-by-side shop metrics', 'Price spread detection'],
  },
  {
    icon: Bot,
    title: 'AI Retail Assistant',
    route: '/assistant',
    cta: 'Chat with AI',
    accent: 'bg-violet-50 text-violet-600 border-violet-100',
    description:
      'A conversational retail analyst grounded strictly in your uploaded spreadsheet data—ready to answer revenue, restock, and store-comparison questions.',
    highlights: ['Strictly grounded in actual data', 'Suggested one-click prompts', 'Server-side LLM integration'],
  },
  {
    icon: Download,
    title: 'Business Reports',
    route: '/analytics',
    cta: 'Export Reports',
    accent: 'bg-slate-100 text-slate-800 border-slate-200',
    description:
      'Export clean, structured CSV performance summaries combining SKU revenue, profit margins, stock counts, and lowest-price store benchmarks.',
    highlights: ['One-click CSV export', 'Executive KPI summary', 'Shareable store snapshots'],
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      <section className="hero-mesh border-b border-slate-200 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <Layers className="h-3.5 w-3.5" />
            Platform Features
          </span>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Full-stack intelligence for modern retail teams
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Explore all eight core modules inside RetailMind AI—every feature below is live and interactive inside the workspace.
          </p>
        </div>
      </section>

      <section className="py-16 flex-1">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {PLATFORM_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="surface-card surface-card-hover rounded-3xl p-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div
                        className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border ${feature.accent}`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <Link
                        to={feature.route}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors"
                      >
                        {feature.cta}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <h2 className="font-display mt-5 text-xl font-bold text-slate-900">
                      {feature.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {feature.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    {feature.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
