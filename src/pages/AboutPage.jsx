import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Compass,
  Lightbulb,
  LineChart,
  Sparkles,
  Store,
  Target,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

const RETAILER_PROBLEMS = [
  {
    icon: AlertTriangle,
    title: 'Spreadsheet Silos & Manual Errors',
    description:
      'Small and mid-sized shops record daily sales in disconnected Excel workbooks, making multi-week trends and profit margin calculations slow and error-prone.',
  },
  {
    icon: Store,
    title: 'Blind Spots on Unsold Inventory',
    description:
      'Without automated velocity tracking, slow-moving or zero-sale items silently tie up cash flow while popular items run out of stock unexpectedly.',
  },
  {
    icon: LineChart,
    title: 'Zero Cross-Store Price Visibility',
    description:
      'Participating shops rarely have an easy way to benchmark selling prices and margins for identical products across neighboring outlets.',
  },
];

const AI_SOLUTIONS = [
  {
    icon: BrainCircuit,
    title: 'Instant Normalization',
    description:
      'RetailMind AI reads messy column headers from .xlsx, .xls, and .csv sheets and turns them into a unified retail data model.',
  },
  {
    icon: Lightbulb,
    title: 'Conversational Business Answers',
    description:
      'Shop owners ask plain-language questions like “Which product should I restock?” instead of writing pivot tables or SQL.',
  },
  {
    icon: Sparkles,
    title: 'Actionable Profit Clarity',
    description:
      'Every product is scored by selling price, purchase cost, units sold, unsold stock, and cross-store competitiveness.',
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      {/* Header */}
      <section className="hero-mesh border-b border-slate-200 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <Compass className="h-3.5 w-3.5" />
            About RetailMind AI
          </span>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Democratizing AI analytics for everyday retailers
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
            RetailMind AI was created to bridge the intelligence gap between enterprise retail chains and independent shopkeepers—turning the Excel spreadsheets retailers already use into a modern decision-making command center.
          </p>
        </div>
      </section>

      {/* What RetailMind AI Is & Why It Was Created */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="surface-card rounded-3xl p-8">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                What RetailMind AI Is
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                RetailMind AI is an intelligent multi-store retail analytics platform and conversational AI assistant. It collects Excel and CSV spreadsheets containing product catalogs, selling prices, purchase prices, units sold, unsold inventory, and daily-to-monthly sales—then transforms them into interactive dashboards and grounded business recommendations.
              </p>
            </div>

            <div className="surface-card rounded-3xl p-8">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Why It Was Created
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Enterprise retailers spend millions on BI teams and custom ERP software, while local and regional retailers rely on manual Excel files. We built RetailMind AI so any shop owner can upload their spreadsheet and immediately access the same level of revenue, profit, restock, and price-comparison intelligence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Problems Faced by Small Retailers */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold text-slate-900">
              Problems faced by small retailers
            </h2>
            <p className="mt-2 text-slate-600">
              Growing a retail business shouldn’t be held back by buried numbers.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {RETAILER_PROBLEMS.map((prob) => {
              const Icon = prob.icon;
              return (
                <div
                  key={prob.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                >
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display mt-4 text-lg font-bold text-slate-900">
                    {prob.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {prob.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How AI & Analytics Help */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold text-slate-900">
              How AI &amp; data analytics empower your store
            </h2>
            <p className="mt-2 text-slate-600">
              Combining deterministic financial calculations with natural-language AI reasoning.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {AI_SOLUTIONS.map((sol) => {
              const Icon = sol.icon;
              return (
                <div key={sol.title} className="surface-card surface-card-hover rounded-2xl p-6">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display mt-4 text-lg font-bold text-slate-900">
                    {sol.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {sol.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="navy-gradient rounded-3xl p-8 text-white">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
                <Target className="h-3.5 w-3.5" />
                Our Mission
              </div>
              <h3 className="font-display mt-4 text-2xl font-bold">
                Make every retail spreadsheet immediately actionable
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                To equip small and multi-branch retailers with fast, trustworthy, zero-friction analytics and AI insights so they optimize stock, protect margins, and grow sustainably.
              </p>
            </div>

            <div className="surface-card rounded-3xl p-8 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Our Vision
                </div>
                <h3 className="font-display mt-4 text-2xl font-bold text-slate-900">
                  A connected network of data-smart local stores
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  A retail ecosystem where independent shops collaborate on transparent price benchmarks, forecast demand effortlessly, and compete on par with global commerce giants.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  to="/dashboard"
                  className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Explore Live Platform
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
