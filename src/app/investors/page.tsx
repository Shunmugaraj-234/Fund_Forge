"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { Compass, Search, UserCheck } from 'lucide-react';

export default function InvestorsPage() {
  const user = useAppStore(state => state.user);
  const [investors, setInvestors] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
        body: JSON.stringify({ query: `query GetInvestors { investors { id name organization bio preferredIndustries preferredRegions investmentRangeMin investmentRangeMax trustScore riskLevel verificationStatus } }` })
      });
      const json = await res.json();
      setInvestors(json.data?.investors || []);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-black text-white flex items-center gap-2"><Compass className="w-5 h-5 text-emerald-400" /> Discover Investors</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {loading ? <div className="col-span-2 text-center py-12 text-xs text-slate-500">Loading investors...</div> : investors.length === 0 ? (
            <div className="col-span-2 text-center py-12 text-xs text-slate-600">No investors found.</div>
          ) : investors.map(inv => (
            <Link key={inv.id} href={`/investors/${inv.id}`} className="block p-6 rounded-2xl glass-panel border border-slate-900 hover:border-emerald-500/25 transition-all">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-850 flex items-center justify-center font-bold text-emerald-400 text-xs">{inv.name[0]}</div>
                <div><h4 className="text-sm font-extrabold text-slate-200">{inv.name}</h4><span className="text-[10px] text-slate-500">{inv.organization}</span></div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-3">{inv.bio}</p>
              <div className="flex items-center justify-between">
                <div className="flex gap-1 flex-wrap">{inv.preferredIndustries?.slice(0, 3).map((i: string, idx: number) => <span key={idx} className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[9px] text-slate-500">{i}</span>)}</div>
                <div className={`px-2 py-1 rounded-full text-[9px] font-bold ${inv.verificationStatus === 'VERIFIED' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/15 text-amber-400 border border-amber-500/20'}`}>{inv.riskLevel} Risk</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
