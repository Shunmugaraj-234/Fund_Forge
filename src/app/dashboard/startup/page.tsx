"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { 
  Building2, Percent, DollarSign, Award, Target, MessageSquare, 
  UploadCloud, Compass, Calendar, Plus, Trash2, Send, ShieldAlert,
  Loader2, BadgeAlert, Sparkles, CheckCircle2, ChevronRight, HelpCircle
} from 'lucide-react';

export default function StartupDashboard() {
  const router = useRouter();
  const user = useAppStore(state => state.user);
  const logout = useAppStore(state => state.logoutUser);
  const addToast = useAppStore(state => state.addToast);

  // Dash Navigation State
  const [activeTab, setActiveTab] = useState<'overview' | 'funding' | 'matches' | 'chat' | 'documents'>('overview');
  
  // Data State (Loaded from GraphQL or Sandbox Fallback)
  const [startup, setStartup] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [chatRooms, setChatRooms] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [typedMessage, setTypedMessage] = useState('');
  const [loading, setLoading] = useState(true);

  // Form states
  const [reqAmount, setReqAmount] = useState('');
  const [reqPurpose, setReqPurpose] = useState('');
  const [reqEquity, setReqEquity] = useState('');
  const [reqLoading, setReqLoading] = useState(false);

  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDesc, setMilestoneDesc] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [msLoading, setMsLoading] = useState(false);

  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('pdf');
  const [docLoading, setDocLoading] = useState(false);

  // Redirect if not startup
  useEffect(() => {
    if (user && user.role !== 'STARTUP') {
      router.push(`/dashboard/${user.role.toLowerCase()}`);
    }
  }, [user, router]);

  // Load Dashboard Data
  const loadDashboardData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const query = `
        query GetStartupDashboard {
          me {
            startup {
              id
              name
              logo
              industry
              locationCountry
              locationState
              locationCity
              fundingStage
              description
              website
              teamSize
              foundingYear
              revenue
              businessModel
              pitchDeckUrl
              registrationNumber
              eligibilityScore
              readinessScore
              trustScore
              riskLevel
              verificationStatus
              fundingRequests {
                id
                amount
                purpose
                equityOffered
                status
                createdAt
              }
              milestones {
                id
                title
                description
                dateAchieved
                status
              }
              documents {
                id
                name
                fileUrl
                fileType
                verificationStatus
                comments
              }
            }
          }
        }
      `;

      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({ query })
      });

      const json = await res.json();
      if (json.data?.me?.startup) {
        setStartup(json.data.me.startup);
        
        // Load matches and chat rooms
        await loadMatchesAndChats(json.data.me.startup.id);
      }
    } catch (err) {
      console.error(err);
      addToast("Loading Error", "Could not synchronize data with backend server", "error");
    } finally {
      setLoading(false);
    }
  };

  const loadMatchesAndChats = async (startupId: string) => {
    try {
      // 1. Matches
      const matchesRes = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: `
            query GetGeoMatches($startupId: ID!) {
              geoMatches(startupId: $startupId) {
                id
                score
                factors
                investor {
                  id
                  name
                  organization
                  bio
                  preferredIndustries
                  investmentRangeMin
                  investmentRangeMax
                }
              }
            }
          `,
          variables: { startupId }
        })
      });
      const matchesJson = await matchesRes.json();
      if (matchesJson.data?.geoMatches) {
        setMatches(matchesJson.data.geoMatches);
      }

      // 2. Chat Rooms
      const chatsRes = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: `
            query GetChatRooms {
              chatRooms {
                id
                updatedAt
                investor {
                  id
                  name
                  organization
                }
                latestMessage {
                  text
                  createdAt
                }
              }
            }
          `
        })
      });
      const chatsJson = await chatsRes.json();
      if (chatsJson.data?.chatRooms) {
        setChatRooms(chatsJson.data.chatRooms);
      }
    } catch (err) {
      console.error("Matches/Chats load failed:", err);
    }
  };

  const loadMessages = async (roomId: string) => {
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: `
            query GetChatMessages($roomId: ID!) {
              chatMessages(chatRoomId: $roomId) {
                id
                senderId
                text
                createdAt
              }
            }
          `,
          variables: { roomId }
        })
      });
      const json = await res.json();
      if (json.data?.chatMessages) {
        setMessages(json.data.chatMessages);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  // Handle Poll for messages if active
  useEffect(() => {
    if (!activeRoom) return;
    const interval = setInterval(() => {
      loadMessages(activeRoom.id);
    }, 3000);
    return () => clearInterval(interval);
  }, [activeRoom]);

  // Handlers
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqLoading(true);
    try {
      const mutation = `
        mutation CreateRequest($amount: Float!, $purpose: String!, $equityOffered: Float!) {
          createFundingRequest(amount: $amount, purpose: $purpose, equityOffered: $equityOffered) {
            id
            amount
            status
          }
        }
      `;
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: mutation,
          variables: {
            amount: parseFloat(reqAmount),
            purpose: reqPurpose,
            equityOffered: parseFloat(reqEquity)
          }
        })
      });
      const json = await res.json();
      if (json.errors) throw new Error(json.errors[0].message);
      
      addToast("Funding Request Added", "Vetted in Scam Engine. Trust score re-evaluated.", "success");
      setReqAmount('');
      setReqPurpose('');
      setReqEquity('');
      loadDashboardData();
    } catch (err: any) {
      addToast("Failed to Request", err.message || "Error submitting request", "error");
    } finally {
      setReqLoading(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsLoading(true);
    try {
      const mutation = `
        mutation AddMilestone($title: String!, $description: String!, $dateAchieved: String!, $status: String!) {
          addMilestone(title: $title, description: $description, dateAchieved: $dateAchieved, status: $status) {
            id
            title
          }
        }
      `;
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: mutation,
          variables: {
            title: milestoneTitle,
            description: milestoneDesc,
            dateAchieved: milestoneDate,
            status: "COMPLETED"
          }
        })
      });
      const json = await res.json();
      if (json.errors) throw new Error(json.errors[0].message);

      addToast("Milestone Logged", "Readiness score re-calculated automatically.", "success");
      setMilestoneTitle('');
      setMilestoneDesc('');
      setMilestoneDate('');
      loadDashboardData();
    } catch (err: any) {
      addToast("Failed to Add Milestone", err.message, "error");
    } finally {
      setMsLoading(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocLoading(true);
    try {
      const mutation = `
        mutation UploadDoc($name: String!, $fileUrl: String!, $fileType: String!) {
          uploadDocument(name: $name, fileUrl: $fileUrl, fileType: $fileType) {
            id
            verificationStatus
            comments
          }
        }
      `;
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: mutation,
          variables: {
            name: docName,
            fileUrl: `https://fundforge.s3/uploads/${docName.toLowerCase().replace(/ /g, '_')}.${docType}`,
            fileType: docType
          }
        })
      });
      const json = await res.json();
      if (json.errors) throw new Error(json.errors[0].message);

      const status = json.data.uploadDocument.verificationStatus;
      if (status === 'VERIFIED') {
        addToast("Document Verified", "Automatic signature scanner approved document instantly.", "success");
      } else {
        addToast("Document Pending Audit", "Inconsistencies detected. Routed to Admin Review queue.", "warning");
      }
      setDocName('');
      loadDashboardData();
    } catch (err: any) {
      addToast("Document Submission Failed", err.message, "error");
    } finally {
      setDocLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedMessage.trim() || !activeRoom) return;

    try {
      const mutation = `
        mutation SendMsg($roomId: ID!, $text: String!) {
          sendMessage(chatRoomId: $roomId, text: $text) {
            id
            text
            createdAt
          }
        }
      `;
      await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: mutation,
          variables: {
            roomId: activeRoom.id,
            text: typedMessage
          }
        })
      });
      setTypedMessage('');
      loadMessages(activeRoom.id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartChat = async (investorId: string) => {
    try {
      const mutation = `
        mutation CreateChat($startupId: ID!, $investorId: ID!) {
          createChatRoom(startupId: $startupId, investorId: $investorId) {
            id
            investor {
              id
              name
              organization
            }
          }
        }
      `;
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({
          query: mutation,
          variables: {
            startupId: startup.id,
            investorId
          }
        })
      });
      const json = await res.json();
      if (json.data?.createChatRoom) {
        const room = json.data.createChatRoom;
        setChatRooms(prev => [room, ...prev.filter(r => r.id !== room.id)]);
        setActiveRoom(room);
        setActiveTab('chat');
        loadMessages(room.id);
      }
    } catch (err) {
      addToast("Could not open chat", "Connection error", "error");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Constructing Founder Vault...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row">
      
      {/* Sidebar Panel */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-900 bg-slate-950/80 shrink-0 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white">
              FF
            </div>
            <span className="text-lg font-bold text-slate-200">
              Fund<span className="text-violet-400">Forge</span>
            </span>
          </div>

          <div className="space-y-1">
            {[
              { id: 'overview', label: 'Overview Metrics', icon: Building2 },
              { id: 'funding', label: 'Funding & Milestones', icon: Target },
              { id: 'matches', label: 'Investor Matches', icon: Compass },
              { id: 'chat', label: 'Messaging Center', icon: MessageSquare },
              { id: 'documents', label: 'Documents Vault', icon: UploadCloud }
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full py-3 px-4 rounded-xl flex items-center gap-3 text-xs font-bold transition-all ${
                    activeTab === tab.id 
                      ? 'bg-violet-600/15 border border-violet-500/25 text-violet-400 shadow-sm' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
            <Link href="/meetings" className="w-full py-3 px-4 rounded-xl flex items-center gap-3 text-xs font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent transition-all"><Calendar className="w-4 h-4" /> Meetings</Link>
            <Link href="/notifications" className="w-full py-3 px-4 rounded-xl flex items-center gap-3 text-xs font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 border border-transparent transition-all"><BadgeAlert className="w-4 h-4" /> Notifications</Link>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-900 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-violet-400">
              {startup?.name?.[0]}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-300 leading-none">{startup?.name}</div>
              <span className="text-[10px] text-slate-500">Founder Account</span>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full py-2.5 rounded-xl border border-slate-900 hover:bg-slate-900 text-xs font-bold text-rose-500 transition-colors"
          >
            Logout Portal
          </button>
        </div>
      </aside>

      {/* Main Dash Area */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <header className="flex justify-between items-center pb-6 border-b border-slate-900 mb-8">
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">Startup Founder Console</h1>
            <p className="text-xs text-slate-500 mt-1">
              Verify compliance certificates, calculate fund readiness, and pitch target partners.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`px-3 py-1 rounded-full text-[10px] font-bold border ${
              startup?.verificationStatus === 'VERIFIED'
                ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400'
                : 'bg-amber-500/15 border-amber-500/25 text-amber-400'
            }`}>
              {startup?.verificationStatus === 'VERIFIED' ? 'Verified Account' : 'Pending Audit'}
            </div>
          </div>
        </header>

        {/* TAB 1: OVERVIEW METRICS */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            
            {/* Top Grid Scores */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              <div className="glass-panel rounded-2xl p-6 border border-slate-900/60 relative overflow-hidden shadow-glass">
                <div className="absolute top-0 right-0 w-24 h-24 bg-violet-600/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Readiness Score</span>
                    <h3 className="text-3xl font-black text-violet-400 mt-1">{startup?.readinessScore}<span className="text-xs text-slate-500">/100</span></h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-violet-600/15 flex items-center justify-center text-violet-400">
                    <Award className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-900/50 flex justify-between text-[11px] text-slate-400">
                  <span>Maturity Tier: <b>Series A Ready</b></span>
                  <span className="text-emerald-400 font-bold">Top 12%</span>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-6 border border-slate-900/60 relative overflow-hidden shadow-glass">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-600/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Eligibility Score</span>
                    <h3 className="text-3xl font-black text-emerald-400 mt-1">{startup?.eligibilityScore}<span className="text-xs text-slate-500">/100</span></h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/15 flex items-center justify-center text-emerald-400">
                    <Percent className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-900/50 flex justify-between text-[11px] text-slate-400">
                  <span>Recommendation: <b>Seed/Equity</b></span>
                  <span className="text-slate-500">Based on metrics</span>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-6 border border-slate-900/60 relative overflow-hidden shadow-glass">
                <div className="absolute top-0 right-0 w-24 h-24 bg-amber-600/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Trust Integrity</span>
                    <h3 className="text-3xl font-black text-amber-400 mt-1">{startup?.trustScore}<span className="text-xs text-slate-500">%</span></h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-600/15 flex items-center justify-center text-amber-400">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-900/50 flex justify-between text-[11px] text-slate-400">
                  <span>Risk Level: <b className="text-emerald-500">LOW</b></span>
                  <span className="text-slate-500">Verification clean</span>
                </div>
              </div>

            </div>

            {/* Profile info cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Detailed Breakdown list */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <h3 className="text-sm font-bold text-slate-300 mb-4 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-400" />
                  Calculated Readiness Breakdown
                </h3>
                <div className="space-y-4">
                  {[
                    { label: "Team Quality (Size/Track)", score: startup?.teamSize > 10 ? 95 : 60, color: "bg-violet-500" },
                    { label: "Market Potential (Industry sector)", score: startup?.industry === "Biotech" ? 90 : 80, color: "bg-indigo-500" },
                    { label: "Product Maturity (Milestones)", score: startup?.milestones?.length > 1 ? 85 : 40, color: "bg-emerald-500" },
                    { label: "Revenue Traction Score", score: startup?.revenue > 100000 ? 75 : 30, color: "bg-amber-500" },
                    { label: "Profile completeness criteria", score: 94, color: "bg-slate-500" }
                  ].map((item, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>{item.label}</span>
                        <span className="font-bold">{item.score}%</span>
                      </div>
                      <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${item.score}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Startup details and edit preview */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-300 mb-4">Registry Credentials Preview</h3>
                  <div className="grid grid-cols-2 gap-4 text-xs text-slate-400">
                    <div>
                      <span className="text-slate-600 block">Industry Sector</span>
                      <span className="font-semibold text-slate-200 mt-0.5 block">{startup?.industry}</span>
                    </div>
                    <div>
                      <span className="text-slate-600 block">Website Domain</span>
                      <a href={startup?.website} target="_blank" className="font-semibold text-violet-400 hover:underline mt-0.5 block">{startup?.website}</a>
                    </div>
                    <div>
                      <span className="text-slate-600 block">Location Grid</span>
                      <span className="font-semibold text-slate-200 mt-0.5 block">{startup?.locationCity}, {startup?.locationState} ({startup?.locationCountry})</span>
                    </div>
                    <div>
                      <span className="text-slate-600 block">Official Reg Number</span>
                      <span className="font-semibold text-slate-200 mt-0.5 block font-mono">{startup?.registrationNumber}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-900 text-xs text-slate-400 leading-relaxed mt-6">
                  <b>Description Profile Summary:</b> <br />
                  <p className="mt-1.5 text-slate-500 line-clamp-3">{startup?.description}</p>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TAB 2: FUNDING & MILESTONES */}
        {activeTab === 'funding' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Funding Creator & Requests list */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Form Create Request */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <h3 className="text-sm font-bold text-slate-200 mb-4">Request Funding Target</h3>
                <form onSubmit={handleCreateRequest} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                        Funding Amount Seeking ($)
                      </label>
                      <input
                        type="number"
                        required
                        value={reqAmount}
                        onChange={(e) => setReqAmount(e.target.value)}
                        placeholder="750000"
                        className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                        Equity Percentage Offered (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={reqEquity}
                        onChange={(e) => setReqEquity(e.target.value)}
                        placeholder="8.5"
                        className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                      Funding Purpose & Capital Allocation Description
                    </label>
                    <textarea
                      required
                      value={reqPurpose}
                      onChange={(e) => setReqPurpose(e.target.value)}
                      placeholder="Explain how the capital will be used to scale team, operations, product roadmap..."
                      rows={3}
                      className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={reqLoading}
                    className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5"
                  >
                    {reqLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Broadcast Target Funding Round
                  </button>
                </form>
              </div>

              {/* Active funding rounds list */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <h3 className="text-sm font-bold text-slate-200 mb-4">Funding Rounds History</h3>
                <div className="space-y-3">
                  {startup?.fundingRequests?.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-600">No active funding targets defined.</div>
                  ) : (
                    startup?.fundingRequests?.map((req: any) => (
                      <div key={req.id} className="p-4 rounded-xl bg-slate-900/50 border border-slate-850 flex justify-between items-center text-xs">
                        <div>
                          <div className="font-extrabold text-slate-200 flex items-center gap-2">
                            <DollarSign className="w-4 h-4 text-emerald-400" />
                            ${req.amount.toLocaleString()} for {req.equityOffered}% Equity
                          </div>
                          <p className="text-slate-500 mt-1 leading-relaxed max-w-lg">{req.purpose}</p>
                        </div>
                        <div className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-bold text-emerald-400">
                          {req.status}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Milestones Logger */}
            <div className="space-y-6">
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <h3 className="text-sm font-bold text-slate-200 mb-4">Add Traction Milestone</h3>
                <form onSubmit={handleAddMilestone} className="space-y-4">
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                      Milestone Title
                    </label>
                    <input
                      type="text"
                      required
                      value={milestoneTitle}
                      onChange={(e) => setMilestoneTitle(e.target.value)}
                      placeholder="MVP Completed, Pilot signed..."
                      className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                      Short Description
                    </label>
                    <input
                      type="text"
                      required
                      value={milestoneDesc}
                      onChange={(e) => setMilestoneDesc(e.target.value)}
                      placeholder="Describe target traction reached..."
                      className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                      Completion Date
                    </label>
                    <input
                      type="date"
                      required
                      value={milestoneDate}
                      onChange={(e) => setMilestoneDate(e.target.value)}
                      className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 focus:outline-none focus:border-violet-600 transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={msLoading}
                    className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5"
                  >
                    {msLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Log Milestone
                  </button>
                </form>
              </div>

              {/* Milestones log list */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <h3 className="text-sm font-bold text-slate-200 mb-4">Traction Log Timeline</h3>
                <div className="relative pl-4 border-l border-slate-800 space-y-6">
                  {startup?.milestones?.length === 0 ? (
                    <div className="text-xs text-slate-600 pl-2">No milestone logs added yet.</div>
                  ) : (
                    startup?.milestones?.map((ms: any) => (
                      <div key={ms.id} className="relative">
                        <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-violet-500 ring-4 ring-slate-950" />
                        <h4 className="text-xs font-bold text-slate-200">{ms.title}</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">{ms.description}</p>
                        <span className="text-[9px] text-slate-600 block mt-1 font-mono">{new Date(ms.dateAchieved).toLocaleDateString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: INVESTOR MATCHES */}
        {activeTab === 'matches' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Compass className="w-4.5 h-4.5 text-violet-400" />
              GeoMatch Location-Based Matching Feed
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {matches.length === 0 ? (
                <div className="text-center py-12 text-slate-600 col-span-2">Calculating matching indexes... Register and fill profile fields.</div>
              ) : (
                matches.map((item: any) => (
                  <div key={item.id} className="glass-panel rounded-2xl border border-slate-900/60 p-6 flex flex-col justify-between shadow-glass">
                    <div>
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h4 className="text-sm font-bold text-slate-200">{item.investor.name}</h4>
                          <span className="text-[10px] text-slate-500">{item.investor.organization}</span>
                        </div>
                        <div className="px-2.5 py-1 rounded-full bg-violet-600/10 border border-violet-500/20 text-xs font-extrabold text-violet-400">
                          {item.score}% Match
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-4">{item.investor.bio}</p>
                      
                      <div className="flex flex-wrap gap-1 mb-4">
                        {item.investor.preferredIndustries?.map((ind: string, i: number) => (
                          <span key={i} className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[9px] text-slate-500">{ind}</span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-900/60 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Range: <b>${item.investor.investmentRangeMin.toLocaleString()} - ${item.investor.investmentRangeMax.toLocaleString()}</b></span>
                      <button
                        onClick={() => handleStartChat(item.investor.id)}
                        className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-extrabold text-[10px] flex items-center gap-1 transition-all"
                      >
                        Start Pitching
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MESSAGING CENTER */}
        {activeTab === 'chat' && (
          <div className="glass-panel rounded-2xl border border-slate-900 h-[600px] flex overflow-hidden">
            
            {/* Rooms sidebar list */}
            <div className="w-1/3 border-r border-slate-900 flex flex-col">
              <div className="p-4 border-b border-slate-900 font-bold text-xs text-slate-400">Conversations</div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-900/40">
                {chatRooms.length === 0 ? (
                  <div className="text-center py-12 text-[10px] text-slate-600">No conversations. Pitch investors in Matches tab.</div>
                ) : (
                  chatRooms.map(room => (
                    <button
                      key={room.id}
                      onClick={() => {
                        setActiveRoom(room);
                        loadMessages(room.id);
                      }}
                      className={`w-full text-left p-4 hover:bg-slate-900/20 transition-all flex flex-col gap-1 ${
                        activeRoom?.id === room.id ? 'bg-violet-500/5' : ''
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-200">{room.investor.name}</div>
                      <span className="text-[10px] text-slate-500">{room.investor.organization}</span>
                      {room.latestMessage && (
                        <p className="text-[10px] text-slate-600 line-clamp-1 mt-1">{room.latestMessage.text}</p>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Room messages panel */}
            <div className="flex-1 flex flex-col justify-between bg-slate-950/20">
              {activeRoom ? (
                <>
                  <div className="p-4 border-b border-slate-900 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-200">{activeRoom.investor.name}</div>
                      <span className="text-[9px] text-slate-500 uppercase font-semibold">{activeRoom.investor.organization}</span>
                    </div>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto space-y-4">
                    {messages.length === 0 ? (
                      <div className="text-center text-[10px] text-slate-600 py-12">No messages. Send a message to start pitching!</div>
                    ) : (
                      messages.map((m: any) => {
                        const isMe = m.senderId === user?.id;
                        return (
                          <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[70%] p-3 rounded-2xl text-xs leading-relaxed ${
                              isMe ? 'bg-violet-600 text-white rounded-tr-none' : 'bg-slate-900 text-slate-200 border border-slate-850 rounded-tl-none'
                            }`}>
                              {m.text}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-900 flex gap-2">
                    <input
                      type="text"
                      value={typedMessage}
                      onChange={(e) => setTypedMessage(e.target.value)}
                      placeholder="Type message or share pitch deck..."
                      className="flex-1 bg-slate-900/60 border border-slate-800 rounded-xl px-4 text-xs text-slate-200 focus:outline-none focus:border-violet-600 transition-all"
                    />
                    <button
                      type="submit"
                      className="p-3 bg-violet-600 hover:bg-violet-500 rounded-xl text-white transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-600">
                  <MessageSquare className="w-8 h-8 text-slate-700 mb-2" />
                  <span className="text-xs font-semibold">Select a conversation to start messaging</span>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 5: DOCUMENTS VAULT */}
        {activeTab === 'documents' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Upload form */}
            <div className="glass-panel rounded-2xl border border-slate-900 p-6 h-fit">
              <h3 className="text-sm font-bold text-slate-200 mb-4">Upload Vetting Document</h3>
              <form onSubmit={handleUploadDoc} className="space-y-4">
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                    Document Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="Articles of Incorporation, Tax Registration..."
                    className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 transition-all"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">
                    File Format
                  </label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-xs text-slate-400 focus:outline-none focus:border-violet-600 transition-all"
                  >
                    <option value="pdf">PDF File Format (.pdf)</option>
                    <option value="docx">Microsoft Word Document (.docx)</option>
                    <option value="png">PNG Image (.png)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={docLoading}
                  className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5"
                >
                  {docLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  Submit to Verification Vault
                </button>
              </form>
            </div>

            {/* Document logs */}
            <div className="lg:col-span-2 glass-panel rounded-2xl border border-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-200 mb-4">Verification Registry Status</h3>
              <div className="space-y-3">
                {startup?.documents?.length === 0 ? (
                  <div className="text-center py-12 text-xs text-slate-600">No documents submitted. Upload registration certification for trust score increases.</div>
                ) : (
                  startup?.documents?.map((doc: any) => (
                    <div key={doc.id} className="p-4 rounded-xl bg-slate-900/50 border border-slate-850 text-xs flex items-start justify-between gap-4">
                      <div>
                        <span className="font-bold text-slate-200 block">{doc.name}</span>
                        <span className="text-[9px] font-mono text-slate-500 mt-1 block uppercase">{doc.fileType} format</span>
                        {doc.comments && (
                          <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed bg-slate-950/40 p-2 rounded-lg border border-slate-900 font-mono">
                            <b>Audit Log:</b> {doc.comments}
                          </p>
                        )}
                      </div>
                      
                      <div className={`px-2.5 py-1 rounded-full text-[9px] font-bold border shrink-0 ${
                        doc.verificationStatus === 'VERIFIED'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : doc.verificationStatus === 'REJECTED'
                          ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                          : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                      }`}>
                        {doc.verificationStatus}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

      </main>
    </div>
  );
}
