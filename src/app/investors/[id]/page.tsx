"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { ChevronLeft } from 'lucide-react';

export default function InvestorDetailsPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [investor, setInvestor] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, [params.id]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
        body: JSON.stringify({ query: `query GetInvestor($id: ID!) { investor(id: $id) { id name organization bio preferredIndustries investmentRangeMin investmentRangeMax preferredRegions portfolioCompanies trustScore riskLevel verificationStatus } }`, variables: { id: params.id } })
      });
      const json = await res.json();
      if (json.data?.investor) setInvestor(json.data.investor);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3"><div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" /><span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Loading...</span></div>;
  if (!investor) return <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4"><p className="text-sm text-slate-400">Investor not found.</p><Link href="/investors" className="text-violet-400 text-sm font-bold hover:underline">Back to Investors</Link></div>;

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/investors" className="p-2 rounded-xl border border-slate-900 hover:bg-slate-900 text-slate-300"><ChevronLeft className="w-4 h-4" /></Link>
          <div>
            <h1 className="text-xl font-black text-white">{investor.name}</h1>
            <p className="text-xs text-slate-500">{investor.organization}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card title="Trust Score" value={`${investor.trustScore}%`} sub={`Risk: ${investor.riskLevel}`} />
          <Card title="Investment Range" value={`$${investor.investmentRangeMin.toLocaleString()} - $${investor.investmentRangeMax.toLocaleString()}`} sub="Per deal" />
          <Card title="Status" value={investor.verificationStatus} sub={investor.verificationStatus === 'VERIFIED' ? 'Verified investor' : 'Pending verification'} />
        </div>
        <div className="glass-panel rounded-2xl border border-slate-900 p-6">
          <h3 className="text-sm font-bold text-slate-300 mb-2">Biography</h3>
          <p className="text-xs text-slate-400 leading-relaxed">{investor.bio}</p>
          <div className="grid grid-cols-2 gap-4 mt-4 text-xs text-slate-400">
            <div><span className="text-slate-600 block">Preferred Industries</span>{investor.preferredIndustries?.map((i: string, idx: number) => <span key={idx} className="inline-block px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 mr-1 mt-1">{i}</span>)}</div>
            <div><span className="text-slate-600 block">Preferred Regions</span>{investor.preferredRegions?.map((r: string, idx: number) => <span key={idx} className="inline-block px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 mr-1 mt-1">{r}</span>)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="glass-panel rounded-2xl p-5 border border-slate-900/60 relative overflow-hidden shadow-glass">
      <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-600/5 rounded-full blur-2xl pointer-events-none" />
      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{title}</span>
      <h3 className="text-2xl font-black text-emerald-400 mt-1">{value}</h3>
      <span className="text-[10px] text-slate-500">{sub}</span>
    </div>
  );
}
