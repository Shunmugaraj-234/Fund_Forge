"use client";

import Link from 'next/link';
import { ArrowRight, ShieldCheck, Zap, Navigation, Award, Layers, Users, BarChart3, Radio } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export default function LandingPage() {
  const user = useAppStore(state => state.user);
  const logout = useAppStore(state => state.logoutUser);

  return (
    <div className="relative min-h-screen bg-slate-950 overflow-hidden">
      {/* Glow Backdrops */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-violet-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none opacity-60" />

      {/* Navigation Header */}
      <header className="sticky top-0 z-50 glass-panel backdrop-blur-md border-b border-slate-900 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white shadow-lg shadow-violet-500/35">
              FF
            </div>
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-slate-100 to-slate-400 bg-clip-text text-transparent">
              Fund<span className="text-violet-400 font-extrabold">Forge</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-violet-400 transition-colors">Features</a>
            <a href="#geomatch" className="hover:text-violet-400 transition-colors">GeoMatch Engine</a>
            <a href="#trust" className="hover:text-violet-400 transition-colors">Scam Prevention</a>
            <a href="#readiness" className="hover:text-violet-400 transition-colors">Maturity Metrics</a>
          </nav>

          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                <Link
                  href={`/dashboard/${user.role.toLowerCase()}`}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-500 shadow-md shadow-violet-500/25 transition-all"
                >
                  Dashboard ({user.role})
                </Link>
                <button
                  onClick={logout}
                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-800 text-slate-300 hover:bg-slate-900 transition-all"
                >
                  Logout
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-2 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-500 shadow-md shadow-violet-500/25 transition-all flex items-center gap-1.5 group"
                >
                  Join Platform 
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative max-w-7xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs font-semibold text-violet-300 mb-8 animate-pulse-slow">
          <Radio className="w-3.5 h-3.5 text-violet-400 animate-pulse" />
          Intelligent Startup–Investor Matchmaking Ecosystem Live
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.15] mb-6">
          Forging Trust. Accelerating Capital. <br />
          <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-emerald-400 bg-clip-text text-transparent">
            Smart Startup-Investor Matchmaking
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          FundForge connects scaling startup founders with institutional and angel capital using our location-aware GeoMatch engine, verification vault, and AI scam risk analyzer.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20">
          <Link
            href="/register"
            className="w-full sm:w-auto px-8 py-4 rounded-xl text-sm font-bold bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-600/35 transition-all flex items-center justify-center gap-2 group"
          >
            Get Funded Today
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            href="/register?role=INVESTOR"
            className="w-full sm:w-auto px-8 py-4 rounded-xl text-sm font-bold bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-100 transition-all flex items-center justify-center gap-2"
          >
            Deploy Capital
          </Link>
        </div>

        {/* Live System Telemetry Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto text-left">
          {[
            { label: "Capital Deployed", value: "$42.8M+", color: "text-emerald-400" },
            { label: "Verified Startups", value: "840+", color: "text-violet-400" },
            { label: "Active Investors", value: "310+", color: "text-indigo-400" },
            { label: "Match Accuracy", value: "94.2%", color: "text-amber-400" }
          ].map((stat, i) => (
            <div key={i} className="glass-panel rounded-2xl p-6 border border-slate-900 shadow-glass">
              <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">{stat.label}</span>
              <h3 className={`text-2xl sm:text-3xl font-extrabold mt-1 ${stat.color}`}>{stat.value}</h3>
            </div>
          ))}
        </div>
      </section>

      {/* Main Core engines showcase */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20 border-t border-slate-900">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-2xl sm:text-4xl font-bold text-white mb-4">
            Underpinned by Ten Proprietary Engines
          </h2>
          <p className="text-sm sm:text-base text-slate-400">
            FundForge reduces deal friction by evaluating trust, matching geography, and auditing files in real time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel glow-card rounded-2xl p-8 border border-slate-900 shadow-glass">
            <div className="w-12 h-12 rounded-xl bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-6">
              <Navigation className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-200 mb-3">GeoMatch Engine</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Calculates precise compatibility index based on location state/country, industry preferences, and investment size margins.
            </p>
          </div>

          <div className="glass-panel glow-card rounded-2xl p-8 border border-slate-900 shadow-glass">
            <div className="w-12 h-12 rounded-xl bg-emerald-600/20 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-200 mb-3">Scam Prevention</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Vets domains, checks for abnormal valuation ratios, screens out blank registries, and calculates dynamic Trust Scores.
            </p>
          </div>

          <div className="glass-panel glow-card rounded-2xl p-8 border border-slate-900 shadow-glass">
            <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-200 mb-3">Maturity Indicators</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Generates eligibility metrics and readiness ratings (Seed, Series A, Angel) based on traction benchmarks and verified milestones.
            </p>
          </div>
        </div>
      </section>

      {/* Visual Mockup Dashboard Feature Block */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="glass-panel rounded-3xl border border-slate-900/60 p-8 md:p-12 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-violet-400">Match Simulation</span>
              <h2 className="text-3xl font-extrabold text-slate-100 mt-2 mb-4">
                Interactive Investor Pitching & Meetings
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed mb-6">
                Founders can upload registration licenses, generate pitch decks, update growth milestones, and instantly connect with high-compatibility matching capital groups via one-to-one secure chats.
              </p>
              
              <div className="flex flex-col gap-3">
                {[
                  "Dual reputation rating scores (1-5 stars)",
                  "Automatic forged PDF metadata inspection scanner",
                  "Intelligent startup registry duplicate verification check"
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs font-medium text-slate-300">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Dashboard Mockup Widget */}
            <div className="glass-panel rounded-2xl border border-violet-500/20 p-6 shadow-glass relative bg-slate-950/80">
              <div className="flex items-center justify-between pb-4 border-b border-slate-900">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/25 flex items-center justify-center text-emerald-400 font-bold text-xs">
                    ET
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">EcoTrack IoT</h4>
                    <span className="text-[10px] text-slate-500">SaaS • San Francisco, CA</span>
                  </div>
                </div>
                <div className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/20 text-[10px] font-bold text-emerald-400">
                  92% GeoMatch
                </div>
              </div>

              {/* Progress and scores */}
              <div className="grid grid-cols-2 gap-4 py-4">
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                  <span className="text-[9px] text-slate-500 uppercase font-semibold">Readiness Score</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-lg font-black text-violet-400">85</span>
                    <span className="text-[10px] text-slate-500">/ 100</span>
                  </div>
                </div>
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                  <span className="text-[9px] text-slate-500 uppercase font-semibold">Trust Status</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-xs font-extrabold text-emerald-400">Low Risk (94%)</span>
                  </div>
                </div>
              </div>

              {/* simulated pitch request */}
              <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-900 text-[11px]">
                <div className="font-semibold text-slate-300">Active Seed Request</div>
                <div className="flex justify-between mt-1 text-slate-400">
                  <span>Seeking: <b>$750,000</b></span>
                  <span>Equity: <b>8.5%</b></span>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <Link
                  href="/register"
                  className="flex-1 text-center py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-[11px] transition-all"
                >
                  Apply for Matching
                </Link>
                <Link
                  href="/register?role=INVESTOR"
                  className="flex-1 text-center py-2.5 rounded-xl border border-slate-800 text-slate-300 hover:bg-slate-900 font-bold text-[11px] transition-all"
                >
                  Explore Dashboard
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-950/80 bg-slate-950 py-12 px-6 text-center text-xs text-slate-600">
        <p>© 2026 FundForge Technology Inc. All rights reserved. Vetted startup investments matching pipelines.</p>
      </footer>
    </div>
  );
}
