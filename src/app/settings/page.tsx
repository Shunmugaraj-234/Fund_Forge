"use client";

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { User, Building2, Bell, Shield } from 'lucide-react';

function SettingsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') || 'profile';
  const user = useAppStore(state => state.user);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.startup) setName(user.startup.name);
    else if (user?.investor) setName(user.investor.name);
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (user?.role === 'STARTUP') {
        await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
          body: JSON.stringify({ query: `mutation UpdateProfile($input: StartupInput!) { updateStartupProfile(input: $input) { id } }`, variables: { input: { name } } })
        });
      }
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
        <User className="w-8 h-8 text-slate-700" />
        <p className="text-sm text-slate-400">Please log in to view settings.</p>
        <Link href="/login" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Log In</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-xl font-black text-white mb-6">Settings</h1>
        <div className="flex gap-2 p-1 bg-slate-900/80 rounded-2xl border border-slate-900 w-fit mb-6">
          {['profile', 'security', 'notifications'].map((t) => (
            <button key={t} onClick={() => router.push(`/settings?tab=${t}`)} className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${tab === t ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>{t === 'profile' ? 'Profile' : t === 'security' ? 'Security' : 'Notifications'}</button>
          ))}
        </div>
        {tab === 'profile' && (
          <form onSubmit={handleSave} className="glass-panel rounded-2xl border border-slate-900 p-6 space-y-4">
            <div>
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">{user.role === 'STARTUP' ? 'Startup Name' : 'Investor Name'}</label>
              <div className="relative"><span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">{user.role === 'STARTUP' ? <Building2 className="w-4 h-4" /> : <User className="w-4 h-4" />}</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 focus:outline-none focus:border-violet-600 transition-all" /></div>
            </div>
            <div>
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Email</label>
              <input type="email" value={user.email} disabled className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-sm text-slate-500" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white transition-all">{loading ? 'Saving...' : 'Save Changes'}</button>
          </form>
        )}
        {tab === 'security' && (
          <div className="glass-panel rounded-2xl border border-slate-900 p-6 space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-900 text-xs text-slate-400">
              Update your password and account security preferences here.
            </div>
            <Link href="/reset-password" className="block w-full py-3 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 hover:bg-slate-900 text-center transition-all">Request Password Reset</Link>
          </div>
        )}
        {tab === 'notifications' && (
          <div className="glass-panel rounded-2xl border border-slate-900 p-6 text-xs text-slate-400">
            Notification preferences would be managed here in a full implementation.
          </div>
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 flex items-center justify-center text-xs text-slate-500">Loading settings...</div>}>
      <SettingsInner />
    </Suspense>
  );
}
