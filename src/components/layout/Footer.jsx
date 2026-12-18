import { Link } from 'react-router-dom';
import { BarChart3, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#0A192F] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="accent-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
                <BarChart3 className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold text-white">
                RetailMind <span className="text-blue-400">AI</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-400">
              AI-powered retail intelligence platform turning everyday Excel sales &amp; inventory sheets into real-time revenue, pricing, and restock decisions.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-800/60 px-3 py-1 text-xs text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
              Server-side AI &amp; MongoDB Ready
            </div>
          </div>

          {/* Platform Links */}
          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Platform
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/dashboard" className="hover:text-white transition-colors">
                  Retailer Dashboard
                </Link>
              </li>
              <li>
                <Link to="/sales-analyser" className="hover:text-white transition-colors">
                  Retail Sales Analyser
                </Link>
              </li>
              <li>
                <Link to="/upload" className="hover:text-white transition-colors">
                  Excel &amp; CSV Upload
                </Link>
              </li>
              <li>
                <Link to="/analytics" className="hover:text-white transition-colors">
                  Visual Analytics
                </Link>
              </li>
              <li>
                <Link to="/assistant" className="hover:text-white transition-colors">
                  AI Retail Assistant
                </Link>
              </li>
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Company
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/features" className="hover:text-white transition-colors">
                  Features
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Retailer Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Contact
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-blue-400 shrink-0" />
                <span>hello@retailmind.ai</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-blue-400 shrink-0" />
                <span>+1 (415) 890-4210 (Sample Contact)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                <span>548 Market St, San Francisco, CA</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-8 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} RetailMind AI. Built for modern multi-store retail intelligence.</p>
          <p>
            Sample demo metrics and testimonials shown on landing sections are illustrative only.
          </p>
        </div>
      </div>
    </footer>
  );
}
