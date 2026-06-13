"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { 
  Compass, Heart, Layers, MessageSquare, Settings, DollarSign,
  Navigation, Award, Percent, Search, SlidersHorizontal, Send,
  Loader2, BadgeAlert, Plus, CheckCircle2, ChevronRight, HelpCircle,
  Calendar, Building2, UserCheck
} from 'lucide-react';

export default function InvestorDashboard() {
  const router = useRouter();
  const user = useAppStore(state => state.user);
  const logout = useAppStore(state => state.logoutUser);
  const addToast = useAppStore(state => state.addToast);

  // Tabs navigation
  const [activeTab, setActiveTab] = useState<'explore' | 'pipeline' | 'saved' | 'chat' | 'preferences'>('explore');

  // Query Filter States
  const [filterIndustry, setFilterIndustry] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterReadiness, setFilterReadiness] = useState('0');

  // Data States
  const [startups, setStartups] = useState<any[]>([]);
  const [geoMatches, setGeoMatches] = useState<any[]>([]);
  const [savedRequestIds, setSavedRequestIds] = useState<string[]>([]);
  const [chatRooms, setChatRooms] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [typedMessage, setTypedMessage] = useState('');
  const [loading, setLoading] = useState(true);

  // Kanban Pipeline State
  const [pipelineDeals, setPipelineDeals] = useState<any>({
    SCOUTED: [] as any[],
    CONTACTED: [] as any[],
    IN_REVIEW: [] as any[],
    TERM_SHEET: [] as any[],
    FUNDED: [] as any[]
  });

  // Redirect if not investor
  useEffect(() => {
    if (user && user.role !== 'INVESTOR') {
      router.push(`/dashboard/${user.role.toLowerCase()}`);
    }
  }, [user, router]);

  // Load Dashboard Data
  const loadInvestorData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // 1. Fetch startups
      const query = `
        query GetInvestorDashboard($industry: String, $country: String, $minReadiness: Int) {
          startups(industry: $industry, country: $country, minReadiness: $minReadiness) {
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
            }
            milestones {
              title
              description
              dateAchieved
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
          query,
          variables: {
            industry: filterIndustry || null,
            country: filterCountry || null,
            minReadiness: parseInt(filterReadiness) || 0
          }
        })
      });

      const json = await res.json();
      if (json.data?.startups) {
        setStartups(json.data.startups);
        
        // 2. Fetch investor profile and matches
        const investorProfile = user.investor || { id: "investor-1" };
        await loadGeoMatchesAndChats(investorProfile.id, json.data.startups);
      }
    } catch (err) {
      console.error(err);
      addToast("Loading Error", "Could not load data from database client", "error");
    } finally {
      setLoading(false);
    }
  };

  const loadGeoMatchesAndChats = async (investorId: string, currentStartups: any[]) => {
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
            query GetGeoMatches($investorId: ID!) {
              geoMatches(investorId: $investorId) {
                id
                score
                factors
                startupId
              }
            }
          `,
          variables: { investorId }
        })
      });
      const matchesJson = await matchesRes.json();
      if (matchesJson.data?.geoMatches) {
        setGeoMatches(matchesJson.data.geoMatches);
      }

      // 2. Chats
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
                startup {
                  id
                  name
                  logo
                  industry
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

      // 3. Build Kanban Deal Flow
      buildPipeline(currentStartups, chatsJson.data?.chatRooms || []);
    } catch (err) {
      console.error(err);
    }
  };

  const buildPipeline = (allStartups: any[], rooms: any[]) => {
    // Distribute startups among stages for demo kanban:
    const scouted = allStartups.slice(0, 1);
    const contacted = allStartups.filter(s => rooms.some(r => r.startup.id === s.id));
    const inReview = allStartups.slice(1, 2);
    const termSheet: any[] = [];
    const funded: any[] = [];

    setPipelineDeals({
      SCOUTED: scouted,
      CONTACTED: contacted,
      IN_REVIEW: inReview,
      TERM_SHEET: termSheet,
      FUNDED: funded
    });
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
    loadInvestorData();
  }, [user, filterIndustry, filterCountry, filterReadiness]);

  // Poll chat messages
  useEffect(() => {
    if (!activeRoom) return;
    const interval = setInterval(() => {
      loadMessages(activeRoom.id);
    }, 3000);
    return () => clearInterval(interval);
  }, [activeRoom]);

  // Handlers
  const handleSaveRequest = async (fundingRequestId: string) => {
    try {
      const mutation = `
        mutation SaveReq($fundingRequestId: ID!) {
          saveFundingRequest(fundingRequestId: $fundingRequestId)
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
          variables: { fundingRequestId }
        })
      });
      const json = await res.json();
      const saved = json.data?.saveFundingRequest;
      if (saved) {
        setSavedRequestIds(prev => [...prev, fundingRequestId]);
        addToast("Added to Pipeline", "Deal Scouted successfully.", "success");
      } else {
        setSavedRequestIds(prev => prev.filter(id => id !== fundingRequestId));
        addToast("Removed from Pipeline", "Removed from bookmarked list.", "info");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartChat = async (startupId: string) => {
    try {
      const mutation = `
        mutation CreateChat($startupId: ID!, $investorId: ID!) {
          createChatRoom(startupId: $startupId, investorId: $investorId) {
            id
            startup {
              id
              name
              logo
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
            startupId,
            investorId: user?.investor?.id || "investor-1"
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
      addToast("Failed to connect", "Could not start chat", "error");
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

  const moveKanbanStage = (startupId: string, currentStage: string, nextStage: string) => {
    const startObj = pipelineDeals[currentStage].find((s: any) => s.id === startupId);
    if (!startObj) return;

    setPipelineDeals((prev: any) => ({
      ...prev,
      [currentStage]: prev[currentStage].filter((s: any) => s.id !== startupId),
      [nextStage]: [...prev[nextStage], startObj]
    }));
    addToast("Deal Pipeline Updated", `EcoTrack IoT moved to ${nextStage.replace('_', ' ')}`, "success");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Hydrating Deal Pipeline...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row">
      
      {/* Sidebar navigation */}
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
              { id: 'explore', label: 'Explore Startups', icon: Compass },
              { id: 'pipeline', label: 'Deal Flow Kanban', icon: Layers },
              { id: 'saved', label: 'Saved Bookmarks', icon: Heart },
              { id: 'chat', label: 'Chats & Pitching', icon: MessageSquare },
              { id: 'preferences', label: 'Preferences', icon: Settings }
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
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-900 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-emerald-400">
              {user?.investor?.name?.[0] || 'I'}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-300 leading-none">{user?.investor?.name || 'Investor'}</div>
              <span className="text-[10px] text-slate-500">{user?.investor?.organization || 'Apex Ventures'}</span>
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

      {/* Main panel content */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <header className="flex justify-between items-center pb-6 border-b border-slate-900 mb-8">
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">Investor Partner Desk</h1>
            <p className="text-xs text-slate-500 mt-1">
              Explore qualified deals verified by automatic scam detectors and document audit tools.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-bold text-emerald-400 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" />
              Verified Investor
            </div>
          </div>
        </header>

        {/* TAB 1: EXPLORE STARTUPS */}
        {activeTab === 'explore' && (
          <div className="space-y-6">
            
            {/* Filters panel */}
            <div className="p-4 bg-slate-900/40 border border-slate-900 rounded-2xl flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 shrink-0">
                <SlidersHorizontal className="w-4 h-4 text-violet-400" />
                Filter Pipeline:
              </div>
              
              <select
                value={filterIndustry}
                onChange={(e) => setFilterIndustry(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-violet-500 transition-all"
              >
                <option value="">All Industries</option>
                <option value="SaaS">SaaS</option>
                <option value="Biotech">Biotech</option>
                <option value="Fintech">Fintech</option>
                <option value="AI">Artificial Intelligence</option>
              </select>

              <select
                value={filterCountry}
                onChange={(e) => setFilterCountry(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-violet-500 transition-all"
              >
                <option value="">All Countries</option>
                <option value="USA">United States</option>
                <option value="UK">United Kingdom</option>
                <option value="Europe">Europe</option>
              </select>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Min Readiness:</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={filterReadiness}
                  onChange={(e) => setFilterReadiness(e.target.value)}
                  className="accent-violet-500 h-1.5 rounded-lg"
                />
                <span className="font-bold text-violet-400 w-6">{filterReadiness}</span>
              </div>
            </div>

            {/* List grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {startups.length === 0 ? (
                <div className="text-center py-12 text-slate-600 col-span-2">No startups matches your filter parameters.</div>
              ) : (
                startups.map(st => {
                  const match = geoMatches.find(gm => gm.startupId === st.id);
                  const activeRequest = st.fundingRequests?.[0];
                  
                  return (
                    <div key={st.id} className="glass-panel rounded-2xl border border-slate-900 p-6 flex flex-col justify-between shadow-glass">
                      <div>
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-3">
                            {st.logo ? (
                              <img src={st.logo} alt={st.name} className="w-10 h-10 rounded-lg object-cover border border-slate-800" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-850 flex items-center justify-center font-bold text-violet-400 text-xs">
                                {st.name[0]}
                              </div>
                            )}
                            <div>
                              <h4 className="text-sm font-extrabold text-slate-200">{st.name}</h4>
                              <span className="text-[10px] text-slate-500">{st.industry} • {st.locationCity}, {st.locationCountry}</span>
                            </div>
                          </div>
                          {match && (
                            <div className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-400">
                              {match.score}% GeoMatch
                            </div>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed mb-4 line-clamp-3">{st.description}</p>
                        
                        {/* Scores Widget */}
                        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
                          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850">
                            <span className="text-[8px] text-slate-500 uppercase block">Readiness</span>
                            <span className="text-xs font-bold text-violet-400">{st.readinessScore}/100</span>
                          </div>
                          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850">
                            <span className="text-[8px] text-slate-500 uppercase block">Trust Level</span>
                            <span className={`text-xs font-bold ${
                              st.riskLevel === 'LOW' ? 'text-emerald-400' : 'text-amber-400'
                            }`}>{st.trustScore}% ({st.riskLevel})</span>
                          </div>
                          <div className="bg-slate-900/50 p-2 rounded-xl border border-slate-850">
                            <span className="text-[8px] text-slate-500 uppercase block">Annual Revenue</span>
                            <span className="text-xs font-bold text-slate-300">${st.revenue.toLocaleString()}</span>
                          </div>
                        </div>

                        {activeRequest && (
                          <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-900 text-[11px] mb-4">
                            <span className="font-semibold text-slate-300 block">Seeking Investment Round:</span>
                            <div className="flex justify-between text-slate-400 mt-1">
                              <span>Round target: <b>${activeRequest.amount.toLocaleString()}</b></span>
                              <span>Equity shares: <b>{activeRequest.equityOffered}%</b></span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-4 border-t border-slate-900/60 flex gap-2">
                        <button
                          onClick={() => handleStartChat(st.id)}
                          className="flex-1 text-center py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-colors"
                        >
                          Pitch Founder
                        </button>
                        {activeRequest && (
                          <button
                            onClick={() => handleSaveRequest(activeRequest.id)}
                            className="px-3 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                          >
                            <Heart className={`w-4 h-4 ${savedRequestIds.includes(activeRequest.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        )}

        {/* TAB 2: PIPELINE KANBAN */}
        {activeTab === 'pipeline' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-200">Interactive Capital Deal Flow Pipeline</h3>
              <span className="text-[10px] text-slate-500">Pipeline moves simulate investment stages</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-[550px] overflow-x-auto">
              
              {/* Kanban Column Builder */}
              {[
                { key: 'SCOUTED', label: 'Scouted (1)', color: 'border-violet-500/20 bg-violet-500/5' },
                { key: 'CONTACTED', label: 'Contacted (1)', color: 'border-indigo-500/20 bg-indigo-500/5' },
                { key: 'IN_REVIEW', label: 'In Review (1)', color: 'border-amber-500/20 bg-amber-500/5' },
                { key: 'TERM_SHEET', label: 'Term Sheet (0)', color: 'border-emerald-500/20 bg-emerald-500/5' },
                { key: 'FUNDED', label: 'Funded Deal (0)', color: 'border-emerald-600/30 bg-emerald-600/5' }
              ].map((col) => (
                <div key={col.key} className={`rounded-2xl border p-4 flex flex-col gap-3 min-w-[200px] h-full ${col.color}`}>
                  <div className="text-xs font-bold text-slate-300 pb-2 border-b border-slate-900">{col.label}</div>
                  
                  <div className="flex-1 overflow-y-auto space-y-3">
                    {pipelineDeals[col.key]?.map((st: any) => (
                      <div key={st.id} className="p-3 bg-slate-950 border border-slate-900 rounded-xl space-y-2 text-xs relative shadow-sm">
                        <div className="font-bold text-slate-200 leading-tight">{st.name}</div>
                        <div className="text-[10px] text-slate-500">{st.industry} • {st.locationCity}</div>
                        <div className="text-[10px] text-violet-400">Readiness: <b>{st.readinessScore}%</b></div>
                        
                        {/* Flow buttons */}
                        <div className="flex justify-end gap-1 pt-1 border-t border-slate-900">
                          {col.key === 'SCOUTED' && (
                            <button onClick={() => moveKanbanStage(st.id, 'SCOUTED', 'CONTACTED')} className="p-1 rounded bg-slate-900 border border-slate-800 text-[9px] text-slate-400 hover:text-slate-200 font-bold">Contact</button>
                          )}
                          {col.key === 'CONTACTED' && (
                            <button onClick={() => moveKanbanStage(st.id, 'CONTACTED', 'IN_REVIEW')} className="p-1 rounded bg-slate-900 border border-slate-800 text-[9px] text-slate-400 hover:text-slate-200 font-bold">Review</button>
                          )}
                          {col.key === 'IN_REVIEW' && (
                            <button onClick={() => moveKanbanStage(st.id, 'IN_REVIEW', 'TERM_SHEET')} className="p-1 rounded bg-slate-900 border border-slate-800 text-[9px] text-slate-400 hover:text-slate-200 font-bold">Term Sheet</button>
                          )}
                          {col.key === 'TERM_SHEET' && (
                            <button onClick={() => moveKanbanStage(st.id, 'TERM_SHEET', 'FUNDED')} className="p-1 rounded bg-emerald-600 text-[9px] text-white hover:bg-emerald-500 font-bold">Close Round</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

            </div>
          </div>
        )}

        {/* TAB 3: SAVED REQUESTS */}
        {activeTab === 'saved' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Saved Investment Targets</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {savedRequestIds.length === 0 ? (
                <div className="text-center py-12 text-slate-600 col-span-2">No bookmarked deals found. Explore startups and bookmark rounds.</div>
              ) : (
                startups.filter(st => st.fundingRequests?.some((r: any) => savedRequestIds.includes(r.id))).map(st => (
                  <div key={st.id} className="glass-panel rounded-2xl border border-slate-900 p-6 flex justify-between items-center text-xs">
                    <div>
                      <h4 className="font-bold text-slate-200">{st.name}</h4>
                      <p className="text-slate-500 mt-1">{st.industry} • Seeking round of ${st.fundingRequests[0].amount.toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => handleStartChat(st.id)}
                      className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-[10px]"
                    >
                      Connect
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CHATS */}
        {activeTab === 'chat' && (
          <div className="glass-panel rounded-2xl border border-slate-900 h-[600px] flex overflow-hidden">
            
            {/* Rooms list */}
            <div className="w-1/3 border-r border-slate-900 flex flex-col">
              <div className="p-4 border-b border-slate-900 font-bold text-xs text-slate-400">Conversations</div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-900/40">
                {chatRooms.length === 0 ? (
                  <div className="text-center py-12 text-[10px] text-slate-600">No rooms active. Reach out to founder to start conversation.</div>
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
                      <div className="font-bold text-xs text-slate-200">{room.startup.name}</div>
                      <span className="text-[10px] text-slate-500">{room.startup.industry}</span>
                      {room.latestMessage && (
                        <p className="text-[10px] text-slate-600 line-clamp-1 mt-1">{room.latestMessage.text}</p>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Room messages */}
            <div className="flex-1 flex flex-col justify-between bg-slate-950/20">
              {activeRoom ? (
                <>
                  <div className="p-4 border-b border-slate-900 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-200">{activeRoom.startup.name}</div>
                      <span className="text-[9px] text-slate-500 uppercase font-semibold">{activeRoom.startup.industry}</span>
                    </div>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto space-y-4">
                    {messages.length === 0 ? (
                      <div className="text-center text-[10px] text-slate-600 py-12">No messages. Introduce yourself to start the pitch!</div>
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
                      placeholder="Type message..."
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
                  <span className="text-xs font-semibold">Select a startup chat to start correspondence</span>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 5: PREFERENCES */}
        {activeTab === 'preferences' && (
          <div className="max-w-xl glass-panel rounded-2xl border border-slate-900 p-6 space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Investment Preferences</h3>
            
            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Preferred Target Sectors</label>
                <div className="flex flex-wrap gap-2">
                  {['SaaS', 'AI', 'Biotech', 'Fintech', 'Clean Energy', 'Healthcare'].map(sec => (
                    <span key={sec} className="px-3 py-1 rounded-xl bg-violet-600/10 border border-violet-500/25 text-xs text-violet-400 font-semibold">{sec}</span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Minimum Target Round</label>
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs font-bold text-slate-300">$100,000</div>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mb-1.5">Maximum Target Round</label>
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs font-bold text-slate-300">$2,000,000</div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
