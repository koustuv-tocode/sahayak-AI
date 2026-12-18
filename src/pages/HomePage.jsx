import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Compass,
  DollarSign,
  FileSpreadsheet,
  Layers,
  Mail,
  PackageSearch,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Zap,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import DashboardPreviewIllustration from '../components/common/DashboardPreviewIllustration';

const KEY_FEATURES = [
  {
    icon: FileSpreadsheet,
    title: 'Smart Excel & CSV Ingestion',
    description:
      'Drag and drop .xlsx, .xls, or .csv files from any POS or spreadsheet template. Automatic header detection validates missing columns in seconds.',
    color: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    icon: TrendingUp,
    title: 'Automated Revenue & Profit Engine',
    description:
      'Instantly compute total revenue, purchase cost, net profit, margins, and daily, weekly, and monthly sales velocity without manual formulas.',
    color: 'text-violet-600 bg-violet-50 border-violet-100',
  },
  {
    icon: Store,
    title: 'Multi-Store Price Comparison',
    description:
      'Compare selling prices, margins, and sales volume across participating shops to spot which retailer offers the lowest price per SKU.',
    color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
  },
  {
    icon: PackageSearch,
    title: 'Stock & Unsold Product Alerts',
    description:
      'Identify dead stock, unsold inventory tying up cash, and fast-moving SKUs that require immediate restocking.',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
  },
  {
    icon: Bot,
    title: 'Data-Grounded AI Retail Assistant',
    description:
      'Ask plain-English questions about your uploaded spreadsheets and get exact, hallucination-free answers backed by your actual numbers.',
    color: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    icon: BarChart3,
    title: 'Investor-Grade Visual Reports',
    description:
      'Explore interactive category, trend, and store-comparison charts and export clean CSV reports for partners or store managers.',
    color: 'text-slate-800 bg-slate-100 border-slate-200',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Upload Store Spreadsheets',
    description:
      'Drop Excel (.xlsx, .xls) or CSV exports from one or multiple retail shops into the ingestion hub.',
  },
  {
    step: '02',
    title: 'Validate & Normalize Data',
    description:
      'RetailMind AI maps product names, prices, sold units, unsold stock, and dates while flagging missing columns.',
  },
  {
    step: '03',
    title: 'Explore Visual Dashboards',
    description:
      'Review real-time KPIs, best-sellers, slow movers, category breakdowns, and cross-store price spreads.',
  },
  {
    step: '04',
    title: 'Ask the AI Assistant',
    description:
      'Query your retail data conversationally to decide what to restock, discount, or reprice across locations.',
  },
];

const WHY_CHOOSE = [
  'Built specifically for independent retailers & multi-shop operators — zero BI setup required.',
  'Never fabricates metrics: every KPI, chart, and AI reply traces directly to uploaded spreadsheets.',
  'Keeps LLM API keys securely on the Node.js backend with clean MongoDB persistence support.',
  'Includes instant Demo Mode with 4 realistic multi-store datasets so teams can evaluate immediately.',
];

const ILLUSTRATIVE_STATS = [
  { value: '4.2x', label: 'Faster Weekly Reporting (Illustrative Benchmark)' },
  { value: '18%', label: 'Reduction in Dead Stock (Illustrative Target)' },
  { value: '< 5 sec', label: 'Excel Parsing & Validation Speed' },
  { value: '100%', label: 'Data-Grounded AI Responses' },
];

const SAMPLE_TESTIMONIALS = [
  {
    quote:
      'Before RetailMind AI, reconciling Excel sheets from our four neighborhood outlets took every Sunday evening. Now we spot unsold inventory and restock gaps in two minutes.',
    author: 'Maya Lin',
    role: 'Operations Director, UrbanMart Group (Sample Testimonial)',
  },
  {
    quote:
      'The multi-store price comparison immediately showed where one branch was underpricing high-margin electronics compared to our downtown store.',
    author: 'Daniel Okafor',
    role: 'Founder, MetroTech Retail (Sample Testimonial)',
  },
  {
    quote:
      'Being able to ask the AI Assistant which items are not selling—and get exact SKU counts from our own spreadsheet—changed how we plan promotions.',
    author: 'Priya Sharma',
    role: 'Inventory Lead, GreenLeaf Market (Sample Testimonial)',
  },
];

export default function HomePage() {
  const [contactForm, setContactForm] = useState({ name: '', email: '', store: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  function handleContactSubmit(e) {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim()) return;
    setContactSent(true);
    setContactForm({ name: '', email: '', store: '', message: '' });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="hero-mesh relative overflow-hidden border-b border-slate-200/80 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
                <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                AI-Powered Multi-Store Retail Intelligence
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                Smarter Retail Decisions.{' '}
                <span className="text-gradient">Powered by AI.</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                RetailMind AI collects Excel and CSV sales spreadsheets across participating shops, automatically calculates revenue, profit, unsold inventory, and cross-store price differences, and lets you interrogate your business with an AI assistant.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/dashboard"
                  className="accent-gradient inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:opacity-95 hover:-translate-y-0.5"
                >
                  <Compass className="h-4 w-4" />
                  Explore Platform
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs transition-all hover:border-slate-400 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                  Get Started · Upload Excel
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Supports .xlsx, .xls &amp; .csv
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Multi-Shop Price Comparison
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Interactive Demo Included
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <DashboardPreviewIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* ILLUSTRATIVE STATS BAR */}
      <section className="border-b border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-center">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Illustrative Platform Impact &amp; Architecture Benchmarks
            </span>
          </div>
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {ILLUSTRATIVE_STATS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5 text-center"
              >
                <p className="font-display text-3xl font-extrabold text-slate-900">{stat.value}</p>
                <p className="mt-1.5 text-xs font-medium text-slate-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* KEY FEATURES SECTION */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <Layers className="h-3.5 w-3.5" />
              Core Capabilities
            </span>
            <h2 className="font-display mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
              Everything retailers need to turn spreadsheets into strategy
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Designed for store owners, category managers, and multi-branch retail teams who want clarity without enterprise complexity.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {KEY_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="surface-card surface-card-hover rounded-2xl p-6">
                  <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border ${feat.color}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-display mt-5 text-lg font-bold text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/features"
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              View all 8 platform features in detail
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
              <Zap className="h-3.5 w-3.5" />
              How It Works
            </span>
            <h2 className="font-display mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
              From raw Excel file to AI-guided decisions in four steps
            </h2>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-6 transition-all hover:bg-white hover:shadow-lg"
              >
                <span className="font-display text-3xl font-extrabold text-blue-600/25">
                  {item.step}
                </span>
                <h3 className="font-display mt-3 text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE RETAILMIND AI */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="navy-gradient overflow-hidden rounded-3xl p-8 sm:p-12 lg:p-14 text-white shadow-2xl">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-xs font-semibold text-blue-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Why Choose RetailMind AI
                </div>
                <h2 className="font-display text-3xl font-bold sm:text-4xl">
                  Built for real retail math — never guesswork
                </h2>
                <p className="text-slate-300 text-base leading-relaxed">
                  Generic chatbots hallucinate and basic spreadsheets hide cross-store trends. RetailMind AI combines deterministic SheetJS parsing, MongoDB-ready persistence, and grounded AI reasoning.
                </p>
                <ul className="space-y-3 pt-2">
                  {WHY_CHOOSE.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm text-slate-200">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-400 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-sm font-semibold text-white">Supported Excel Columns</span>
                    <DollarSign className="h-4 w-4 text-blue-400" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {[
                      'Product Name & SKU',
                      'Category',
                      'Selling Price',
                      'Purchase Price',
                      'Products Sold',
                      'Unsold Products',
                      'Available Stock',
                      'Daily / Monthly Date',
                    ].map((col) => (
                      <div
                        key={col}
                        className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-slate-200"
                      >
                        {col}
                      </div>
                    ))}
                  </div>
                  <Link
                    to="/dashboard"
                    className="accent-gradient mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white shadow-lg"
                  >
                    Launch Interactive Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SAMPLE TESTIMONIALS */}
      <section className="border-t border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Sample Retailer Stories (Illustrative Content)
            </span>
            <h2 className="font-display mt-3 text-3xl font-bold text-slate-900">
              How retail operators use RetailMind AI
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map((item) => (
              <div key={item.author} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <p className="text-sm leading-relaxed text-slate-600">“{item.quote}”</p>
                <div className="mt-6 border-t border-slate-100 pt-4">
                  <p className="font-display text-sm font-bold text-slate-900">{item.author}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section id="contact" className="border-t border-slate-200 bg-[#F8FAFC] py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="surface-card rounded-3xl p-8 sm:p-10">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  <Mail className="h-3.5 w-3.5" />
                  Contact Us
                </span>
                <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                  Bring RetailMind AI to your stores
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Have multiple retail branches, custom POS spreadsheets, or investor questions? Send us a message or jump right into the live platform demo.
                </p>
                <div className="pt-2 space-y-2 text-sm text-slate-600">
                  <p><strong className="text-slate-900">Email:</strong> hello@retailmind.ai</p>
                  <p><strong className="text-slate-900">Support:</strong> Mon–Fri, 9:00 AM – 6:00 PM</p>
                </div>
              </div>

              <div className="lg:col-span-7">
                {contactSent ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                    <h3 className="font-display mt-3 text-lg font-bold text-slate-900">
                      Inquiry Received (Demo Confirmation)
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Thank you for reaching out. Meanwhile, feel free to test Excel uploads and the AI Assistant in the live dashboard.
                    </p>
                    <button
                      type="button"
                      onClick={() => setContactSent(false)}
                      className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.name}
                          onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                          placeholder="Alex Rivera"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Work Email
                        </label>
                        <input
                          type="email"
                          required
                          value={contactForm.email}
                          onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                          placeholder="alex@retailshop.com"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Store / Business Name
                      </label>
                      <input
                        type="text"
                        value={contactForm.store}
                        onChange={(e) => setContactForm({ ...contactForm, store: e.target.value })}
                        placeholder="Rivera Home & Electronics"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Message
                      </label>
                      <textarea
                        rows={3}
                        value={contactForm.message}
                        onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                        placeholder="Tell us about your retail stores or Excel workflow..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
                    >
                      <Send className="h-4 w-4" />
                      Send Message
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
