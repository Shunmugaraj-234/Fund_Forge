"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { Calendar, Clock, Video } from 'lucide-react';

export default function MeetingsPage() {
  const user = useAppStore(state => state.user);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
      body: JSON.stringify({ query: `query GetMeetings { meetings { id title description scheduledAt status meetingLink startup { name } investor { name } } }` })
    })
      .then((r) => r.json())
      .then((json) => setMeetings(json.data?.meetings || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
        <Calendar className="w-8 h-8 text-slate-700" />
        <p className="text-sm text-slate-400">Please log in to view meetings.</p>
        <Link href="/login" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Log In</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-xl font-black text-white mb-6 flex items-center gap-2"><Calendar className="w-5 h-5 text-violet-400" /> Meetings</h1>
        <div className="space-y-3">
          {loading ? <div className="text-center py-12 text-xs text-slate-500">Loading meetings...</div> : meetings.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-600">No meetings scheduled.</div>
          ) : meetings.map((m: any) => (
            <div key={m.id} className="p-4 rounded-2xl glass-panel border border-slate-900">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-slate-200">{m.title}</h4>
                <span className={`px-2 py-1 rounded-full text-[9px] font-bold ${m.status === 'SCHEDULED' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' : 'bg-slate-800 text-slate-400 border border-slate-800'}`}>{m.status}</span>
              </div>
              <p className="text-[10px] text-slate-500 mb-2">{user.role === 'STARTUP' ? `With ${m.investor?.name}` : `With ${m.startup?.name}`}</p>
              <div className="flex items-center gap-3 text-[10px] text-slate-400">
                <Clock className="w-3 h-3" /> {new Date(m.scheduledAt).toLocaleString()}
                {m.meetingLink && <a href={m.meetingLink} target="_blank" className="text-violet-400 hover:underline flex items-center gap-1"><Video className="w-3 h-3" /> Join</a>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
