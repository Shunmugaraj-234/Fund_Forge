"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { Compass, Search, Building2 } from 'lucide-react';

export default function StartupsPage() {
  const user = useAppStore(state => state.user);
  const [startups, setStartups] = useState<any[]>([]);
  const [industry, setIndustry] = useState('');
  const [country, setCountry] = useState('');
  const [minReadiness, setMinReadiness] = useState('0');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
        body: JSON.stringify({ query: `query GetStartups($industry: String, $country: String, $minReadiness: Int) { startups(industry: $industry, country: $country, minReadiness: $minReadiness) { id name logo industry locationCountry locationState locationCity fundingStage description website teamSize foundingYear revenue businessModel readinessScore trustScore riskLevel verificationStatus fundingRequests { id amount equityOffered status } milestones { id title dateAchieved status } documents { id name verificationStatus } } }`, variables: { industry: industry || null, country: country || null, minReadiness: parseInt(minReadiness) || 0 } })
      });
      const json = await res.json();
      setStartups(json.data?.startups || []);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-black text-white flex items-center gap-2"><Compass className="w-5 h-5 text-violet-400" /> Discover Startups</h1>
        </div>
        <div className="p-4 bg-slate-900/40 border border-slate-900 rounded-2xl flex flex-wrap gap-4 items-center mb-6">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 shrink-0"><Search className="w-4 h-4 text-violet-400" /> Filter:</div>
          <select value={industry} onChange={(e) => setIndustry(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-violet-500 transition-all">
            <option value="">All Industries</option>
            <option value="SaaS">SaaS</option>
            <option value="Biotech">Biotech</option>
            <option value="Fintech">Fintech</option>
            <option value="AI">AI</option>
          </select>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-violet-500 transition-all">
            <option value="">All Countries</option>
            <option value="USA">USA</option>
            <option value="UK">UK</option>
            <option value="Europe">Europe</option>
          </select>
          <div className="flex items-center gap-2 text-xs text-slate-400"><span>Min Readiness:</span><input type="number" min="0" max="100" value={minReadiness} onChange={(e) => setMinReadiness(e.target.value)} className="w-16 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-xs text-slate-300" /></div>
          <button onClick={load} className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Apply</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {loading ? <div className="col-span-2 text-center py-12 text-xs text-slate-500">Loading startups...</div> : startups.length === 0 ? (
            <div className="col-span-2 text-center py-12 text-xs text-slate-600">No startups found.</div>
          ) : startups.map(st => (
            <Link key={st.id} href={`/startups/${st.id}`} className="block p-6 rounded-2xl glass-panel border border-slate-900 hover:border-violet-500/25 transition-all">
              <div className="flex items-center gap-3 mb-3">
                {st.logo ? <img src={st.logo} alt={st.name} className="w-10 h-10 rounded-lg object-cover border border-slate-800" /> : <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-850 flex items-center justify-center font-bold text-violet-400 text-xs">{st.name[0]}</div>}
                <div><h4 className="text-sm font-extrabold text-slate-200">{st.name}</h4><span className="text-[10px] text-slate-500">{st.industry} • {st.locationCity}, {st.locationCountry}</span></div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-3">{st.description}</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850"><span className="text-[8px] text-slate-500 uppercase block">Readiness</span><span className="text-xs font-bold text-violet-400">{st.readinessScore}/100</span></div>
                <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850"><span className="text-[8px] text-slate-500 uppercase block">Trust</span><span className={`text-xs font-bold ${st.riskLevel === 'LOW' ? 'text-emerald-400' : 'text-amber-400'}`}>{st.trustScore}%</span></div>
                <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850"><span className="text-[8px] text-slate-500 uppercase block">Revenue</span><span className="text-xs font-bold text-slate-300">${st.revenue.toLocaleString()}</span></div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
