"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { MessageSquare, Search } from 'lucide-react';

export default function MessagesPage() {
  const user = useAppStore(state => state.user);
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent'>('inbox');
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ff_token')}` },
      body: JSON.stringify({ query: `query GetChatRooms { chatRooms { id updatedAt startup { id name logo industry } investor { id name organization } latestMessage { text createdAt } } }` })
    })
      .then((r) => r.json())
      .then((json) => {
        const rooms = json.data?.chatRooms || [];
        if (activeTab === 'inbox') setMessages(rooms);
        else setMessages(rooms);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user, activeTab]);

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
        <MessageSquare className="w-8 h-8 text-slate-700" />
        <p className="text-sm text-slate-400">Please log in to view messages.</p>
        <Link href="/login" className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-500">Log In</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 md:p-10">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-xl font-black text-white mb-6 flex items-center gap-2"><MessageSquare className="w-5 h-5 text-violet-400" /> Messages</h1>
        <div className="flex gap-2 mb-4 p-1 bg-slate-900/80 rounded-2xl border border-slate-900">
          {(['inbox', 'sent'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === tab ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>{tab === 'inbox' ? 'Inbox' : 'Sent'}</button>
          ))}
        </div>
        <div className="space-y-3">
          {loading ? <div className="text-center py-12 text-xs text-slate-500">Loading messages...</div> : messages.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-600">No conversations yet.</div>
          ) : messages.map((room: any) => (
            <Link key={room.id} href={`/meetings?chat=${room.id}` || '#'} className="block p-4 rounded-2xl glass-panel border border-slate-900 hover:border-violet-500/25 transition-all">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-200">{user.role === 'INVESTOR' ? room.startup?.name : room.investor?.name}</h4>
                  <p className="text-[10px] text-slate-500">{room.latestMessage?.text || 'No messages yet'}</p>
                </div>
                <div className="text-[10px] text-slate-600">{new Date(room.updatedAt).toLocaleDateString()}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
