"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { Bookmark, ChevronLeft, ExternalLink } from 'lucide-react';

export default function StartupDetailsPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const user = useAppStore(state => state.user);
  const [startup, setStartup] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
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
        body: JSON.stringify({
          query: `
            query GetStartup($id: ID!) {
              startup(id: $id) { id name logo industry locationCountry locationState locationCity fundingStage description website teamSize foundingYear revenue businessModel pitchDeckUrl registrationNumber eligibilityScore readinessScore trustScore riskLevel verificationStatus fundingRequests { id amount purpose equityOffered status } milestones { id title description dateAchieved status } documents { id name fileType verificationStatus } }
            }
          `,
          variables: { id: params.id }
        })
      });
      const json = await res.json();
      if (json.data?.startup) {
        setStartup(json.data.startup);
      }
      const mRes = await fetch(`/api/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
        body: JSON.stringify({ query: `query GetMatches($id: ID!) { geoMatches(startupId: $id) { id score investor { id name organization } } }`, variables: { id: params.id } })
      });
      const mJson = await mRes.json();
      if (mJson.data?.geoMatches) setMatches(mJson.data.geoMatches);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3"><div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" /><span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Loading...</span></div>;
  if (!startup) return <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4"><p className="text-sm text-slate-400">Startup not found.</p><Link href="/startups" className="text-violet-400 text-sm font-bold hover:underline">Back to Discover</Link></div>;

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/startups" className="p-2 rounded-xl border border-slate-900 hover:bg-slate-900 text-slate-300"><ChevronLeft className="w-4 h-4" /></Link>
          <div>
            <h1 className="text-xl font-black text-white">{startup.name}</h1>
            <p className="text-xs text-slate-500">{startup.industry} • {startup.locationCity}, {startup.locationCountry}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card title="Readiness Score" value={`${startup.readinessScore}/100`} sub="Series A Readiness" />
          <Card title="Trust Score" value={`${startup.trustScore}%`} sub={`Risk: ${startup.riskLevel}`} />
          <Card title="Eligibility" value={`${startup.eligibilityScore}/100`} sub="Based on metrics" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="glass-panel rounded-2xl border border-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-300 mb-2">About</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{startup.description}</p>
              <div className="grid grid-cols-2 gap-4 mt-4 text-xs text-slate-400">
                <div><span className="text-slate-600 block">Website</span><a href={startup.website} target="_blank" className="text-violet-400 hover:underline font-semibold">{startup.website}</a></div>
                <div><span className="text-slate-600 block">Founded</span><span className="text-slate-200 font-semibold">{startup.foundingYear}</span></div>
                <div><span className="text-slate-600 block">Team Size</span><span className="text-slate-200 font-semibold">{startup.teamSize}</span></div>
                <div><span className="text-slate-600 block">Revenue</span><span className="text-slate-200 font-semibold">${startup.revenue.toLocaleString()}</span></div>
              </div>
            </div>
            <div className="glass-panel rounded-2xl border border-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-300 mb-4">Funding Requests</h3>
              <div className="space-y-3">
                {startup.fundingRequests?.length === 0 ? <p className="text-xs text-slate-600">No funding requests.</p> : startup.fundingRequests?.map((r: any) => (
                  <div key={r.id} className="p-3 rounded-xl bg-slate-900/50 border border-slate-850 text-xs flex justify-between items-center">
                    <div><div className="font-bold text-slate-200">${r.amount.toLocaleString()} for {r.equityOffered}% Equity</div><p className="text-slate-500 mt-1 line-clamp-2">{r.purpose}</p></div>
                    <span className="px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-bold text-emerald-400">{r.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="glass-panel rounded-2xl border border-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-300 mb-4">Interested Investors</h3>
              {matches.length === 0 ? <p className="text-xs text-slate-600">No matches yet.</p> : matches.map((m: any) => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-900/50 border border-slate-850 text-xs mb-2">
                  <div className="font-bold text-slate-200">{m.investor.name}</div>
                  <div className="text-[10px] text-slate-500">{m.investor.organization}</div>
                  <div className="text-violet-400 font-bold mt-1">{m.score}% Match</div>
                </div>
              ))}
            </div>
            <div className="glass-panel rounded-2xl border border-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-300 mb-4">Documents</h3>
              <div className="space-y-2">
                {startup.documents?.length === 0 ? <p className="text-xs text-slate-600">No documents.</p> : startup.documents?.map((d: any) => (
                  <div key={d.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-900/40 border border-slate-900 text-xs">
                    <div><div className="font-semibold text-slate-200">{d.name}</div><div className="text-[10px] text-slate-500 uppercase">{d.fileType}</div></div>
                    <span className={`px-2 py-1 rounded-full text-[9px] font-bold ${d.verificationStatus === 'VERIFIED' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/15 text-amber-400 border border-amber-500/20'}`}>{d.verificationStatus}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="glass-panel rounded-2xl p-5 border border-slate-900/60 relative overflow-hidden shadow-glass">
      <div className="absolute top-0 right-0 w-20 h-20 bg-violet-600/5 rounded-full blur-2xl pointer-events-none" />
      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{title}</span>
      <h3 className="text-2xl font-black text-violet-400 mt-1">{value}</h3>
      <span className="text-[10px] text-slate-500">{sub}</span>
    </div>
  );
}
