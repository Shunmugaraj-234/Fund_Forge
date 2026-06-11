"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { Bell, Check } from 'lucide-react';

export default function NotificationsPage() {
  const user = useAppStore(state => state.user);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
      body: JSON.stringify({ query: `query GetNotifications { notifications { id title content type read createdAt } }` })
    })
      .then((r) => r.json())
      .then((json) => setNotifications(json.data?.notifications || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const markRead = async () => {
    await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
      body: JSON.stringify({ query: `mutation MarkRead { markNotificationsRead }` })
    });
    setNotifications((n) => n.map(x => ({ ...x, read: true })));
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
        <Bell className="w-8 h-8 text-slate-700" />
        <p className="text-sm text-slate-400">Please log in to view notifications.</p>
        <Link href="/login" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Log In</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-black text-white flex items-center gap-2"><Bell className="w-5 h-5 text-violet-400" /> Notifications</h1>
          <button onClick={markRead} className="px-3 py-2 rounded-xl border border-slate-900 text-xs font-bold text-slate-300 hover:bg-slate-900 flex items-center gap-1"><Check className="w-3 h-3" /> Mark all read</button>
        </div>
        <div className="space-y-3">
          {loading ? <div className="text-center py-12 text-xs text-slate-500">Loading notifications...</div> : notifications.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-600">No notifications.</div>
          ) : notifications.map((n: any) => (
            <div key={n.id} className={`p-4 rounded-2xl glass-panel border ${n.read ? 'border-slate-900 opacity-70' : 'border-violet-500/25'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-200">{n.title}</h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{n.content}</p>
                </div>
                {!n.read && <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0 mt-1.5" />}
              </div>
              <div className="mt-2 text-[10px] text-slate-600">{new Date(n.createdAt).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
