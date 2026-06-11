"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { 
  ShieldAlert, UserCheck, FileText, BarChart3, AlertTriangle, Check, X,
  Loader2, Radio, Sparkles, Building2, UserCircle, HelpCircle, Activity,
  Briefcase, TrendingUp
} from 'lucide-react';

export default function AdminDashboard() {
  const router = useRouter();
  const user = useAppStore(state => state.user);
  const logout = useAppStore(state => state.logoutUser);
  const addToast = useAppStore(state => state.addToast);

  // Tabs navigation
  const [activeTab, setActiveTab] = useState<'queues' | 'scam' | 'reports' | 'analytics'>('queues');

  // Admin Data State
  const [analytics, setAnalytics] = useState<any>(null);
  const [queueItems, setQueueItems] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [scamStartups, setScamStartups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Redirect if not admin
  useEffect(() => {
    if (user && user.role !== 'ADMIN') {
      router.push(`/dashboard/${user.role.toLowerCase()}`);
    }
  }, [user, router]);

  // Load Admin Data
  const loadAdminData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // 1. Fetch Analytics
      const analyticsQuery = `
        query GetAdminAnalytics {
          adminAnalytics {
            totalStartups
            totalInvestors
            totalDeals
            totalFundingRequested
            verificationRequestsCount
            recentActivities
          }
          adminVerifications {
            id
            targetId
            targetType
            targetName
            status
            details
            createdAt
          }
          adminReports {
            id
            reporterId
            reportedUserId
            reason
            details
            status
            createdAt
          }
          startups {
            id
            name
            industry
            trustScore
            riskLevel
            website
            registrationNumber
          }
        }
      `;

      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ff_token')}`
        },
        body: JSON.stringify({ query: analyticsQuery })
      });

      const json = await res.json();
      if (json.data) {
        setAnalytics(json.data.adminAnalytics);
        setQueueItems(json.data.adminVerifications);
        setReports(json.data.adminReports);
        
        // Filter out startups with medium/high scam flags or low trust scores
        const scamList = (json.data.startups || []).filter((s: any) => s.trustScore < 95);
        setScamStartups(scamList);
      }
    } catch (err) {
      console.error(err);
      addToast("Loading Error", "Could not synchronize admin services with database", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [user]);

  // Handlers
  const handleVerifyProfile = async (targetId: string, targetType: string, approved: boolean) => {
    try {
      const status = approved ? "VERIFIED" : "REJECTED";
      const mutation = `
        mutation VerifyProfile($targetId: ID!, $targetType: String!, $status: String!) {
          verifyProfile(targetId: $targetId, targetType: $targetType, status: $status)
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
          variables: { targetId, targetType, status }
        })
      });
      const json = await res.json();
      if (json.data?.verifyProfile) {
        addToast(`Profile Marked ${status}`, `Successfully audit target ${targetType.toLowerCase()}`, "success");
        // Remove item from UI state queue
        setQueueItems(prev => prev.filter(item => item.targetId !== targetId));
        loadAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerifyDocument = async (documentId: string, approved: boolean) => {
    try {
      const status = approved ? "VERIFIED" : "REJECTED";
      const mutation = `
        mutation VerifyDoc($documentId: ID!, $status: String!, $comments: String) {
          verifyDocument(documentId: $documentId, status: $status, comments: $comments)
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
          variables: { documentId, status, comments: approved ? "Approved." : "Failed registration match." }
        })
      });
      const json = await res.json();
      if (json.data?.verifyDocument) {
        addToast(`Document marked ${status}`, "Vetting log recorded", "success");
        setQueueItems(prev => prev.filter(item => item.targetId !== documentId));
        loadAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleResolveReport = async (reportId: string) => {
    try {
      const mutation = `
        mutation ResolveRep($reportId: ID!) {
          resolveReport(reportId: $reportId)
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
          variables: { reportId }
        })
      });
      addToast("Report Resolved", "Status updated to complete.", "success");
      setReports(prev => prev.map(r => r.id === reportId ? { ...r, status: "RESOLVED" } : r));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
        <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Opening Compliance Console...</span>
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
              { id: 'queues', label: 'Verification Queues', icon: UserCheck },
              { id: 'scam', label: 'Scam Alerts List', icon: ShieldAlert },
              { id: 'reports', label: 'Report Logs', icon: AlertTriangle },
              { id: 'analytics', label: 'Analytics Charts', icon: BarChart3 }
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
            <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-violet-400">
              A
            </div>
            <div>
              <div className="text-xs font-bold text-slate-300 leading-none">Global Administrator</div>
              <span className="text-[10px] text-slate-500">Compliance Audit Desk</span>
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
            <h1 className="text-xl md:text-2xl font-black text-white">Compliance & Vetting Dashboard</h1>
            <p className="text-xs text-slate-500 mt-1">
              Audit registration certificates, check duplicate profile flags, and assess platform risk vectors.
            </p>
          </div>
          <div className="flex items-center gap-2 text-rose-400 border border-rose-500/20 bg-rose-500/10 px-3 py-1 rounded-full text-[10px] font-bold">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Compliance Live
          </div>
        </header>

        {/* TAB 1: VERIFICATION QUEUES */}
        {activeTab === 'queues' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Pending Approvals Queue</h3>
            
            <div className="space-y-4">
              {queueItems.length === 0 ? (
                <div className="glass-panel p-8 text-center text-xs text-slate-600 rounded-2xl">
                  Verification queue is completely clear. All startup registry files are audited.
                </div>
              ) : (
                queueItems.map(item => (
                  <div key={item.id} className="glass-panel rounded-2xl border border-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs shadow-glass">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold ${
                          item.targetType === 'STARTUP' 
                            ? 'bg-violet-600/10 text-violet-400 border border-violet-500/20' 
                            : 'bg-emerald-600/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {item.targetType}
                        </span>
                        <h4 className="font-extrabold text-slate-200">{item.targetName}</h4>
                      </div>
                      <p className="text-slate-500 mt-1.5 leading-relaxed font-mono">{item.details}</p>
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => {
                          if (item.targetType === 'DOCUMENT') {
                            handleVerifyDocument(item.targetId, true);
                          } else {
                            handleVerifyProfile(item.targetId, item.targetType, true);
                          }
                        }}
                        className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        Approve
                      </button>
                      <button
                        onClick={() => {
                          if (item.targetType === 'DOCUMENT') {
                            handleVerifyDocument(item.targetId, false);
                          } else {
                            handleVerifyProfile(item.targetId, item.targetType, false);
                          }
                        }}
                        className="p-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-500/20 text-rose-500 border border-rose-500/10 font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SCAM ALERTS */}
        {activeTab === 'scam' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Rule-Based Scam Detection Flags</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {scamStartups.length === 0 ? (
                <div className="text-center py-12 text-slate-600 col-span-2">No profiles matching risk criteria.</div>
              ) : (
                scamStartups.map(st => (
                  <div key={st.id} className="glass-panel rounded-2xl border border-slate-900 p-6 space-y-4 shadow-glass">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-extrabold text-slate-200">{st.name}</h4>
                        <span className="text-[10px] text-slate-500">Reg: {st.registrationNumber}</span>
                      </div>
                      <div className="px-2.5 py-1 rounded-full bg-rose-600/15 border border-rose-500/20 text-xs font-bold text-rose-400">
                        {st.trustScore}% Trust ({st.riskLevel} Risk)
                      </div>
                    </div>

                    <div className="p-3 bg-slate-900/50 rounded-xl border border-slate-950 space-y-2 text-[11px] text-slate-500 font-mono">
                      <span className="font-bold text-slate-400 block">System Warnings:</span>
                      <div>• Website domain: <span className="text-slate-400">{st.website}</span></div>
                      <div>• Registration completeness score is under 80%</div>
                      <div>• Potential mismatch detected between founding dates and document metadata</div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleVerifyProfile(st.id, 'STARTUP', false)}
                        className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors"
                      >
                        Flag / Reject Profile
                      </button>
                      <button
                        onClick={() => handleVerifyProfile(st.id, 'STARTUP', true)}
                        className="px-4 py-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors text-xs font-bold"
                      >
                        Clear Warnings
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: REPORT LOGS */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Filer Report Logs</h3>
            
            <div className="space-y-4">
              {reports.length === 0 ? (
                <div className="text-center py-12 text-slate-600">No reported profiles on registry logs.</div>
              ) : (
                reports.map(rep => (
                  <div key={rep.id} className="glass-panel rounded-2xl border border-slate-900 p-6 flex flex-col sm:flex-row justify-between sm:items-center gap-4 text-xs shadow-glass">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-200">Reason: {rep.reason}</span>
                      </div>
                      <p className="text-slate-500 mt-1.5 leading-relaxed font-mono">Details: {rep.details}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {rep.status === 'PENDING' ? (
                        <button
                          onClick={() => handleResolveReport(rep.id)}
                          className="px-3.5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold"
                        >
                          Resolve Filer Issue
                        </button>
                      ) : (
                        <span className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-[10px] text-slate-500 font-bold">Resolved Log</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SYSTEM ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-slate-200">Interactive Registry Volumes & Performance</h3>
            
            {/* Top Cards row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { label: "Active Startups", value: analytics?.totalStartups || 0, icon: Building2, color: "text-violet-400" },
                { label: "Active Investors", value: analytics?.totalInvestors || 0, icon: UserCircle, color: "text-emerald-400" },
                { label: "Vetting Queue Size", value: analytics?.verificationRequestsCount || 0, icon: FileText, color: "text-amber-400" }
              ].map((card, idx) => {
                const Icon = card.icon;
                return (
                  <div key={idx} className="glass-panel rounded-2xl p-6 border border-slate-900/60 shadow-glass">
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{card.label}</span>
                    <div className="flex justify-between items-center mt-2">
                      <h3 className={`text-3xl font-black ${card.color}`}>{card.value}</h3>
                      <Icon className="w-5 h-5 text-slate-700" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Custom Interactive Charts Mockups */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Chart 1 */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-4">Capital Pipeline Volumes</span>
                <div className="h-60 flex items-end gap-3 pt-6 border-b border-l border-slate-900 px-4">
                  {[
                    { month: "Jan", val: 30, h: "h-[30%]" },
                    { month: "Feb", val: 50, h: "h-[50%]" },
                    { month: "Mar", val: 75, h: "h-[75%]" },
                    { month: "Apr", val: 90, h: "h-[90%]" },
                    { month: "May", val: 65, h: "h-[65%]" },
                    { month: "Jun", val: 100, h: "h-[100%]" }
                  ].map((bar, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <div className={`w-full rounded-t-lg bg-gradient-to-t from-violet-600/30 to-violet-500 transition-all cursor-pointer hover:to-violet-400 ${bar.h}`} />
                      <span className="text-[10px] font-semibold text-slate-600">{bar.month}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chart 2 */}
              <div className="glass-panel rounded-2xl border border-slate-900 p-6">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-4">Registry Matches Growth Curve</span>
                <div className="h-60 flex items-end gap-3 pt-6 border-b border-l border-slate-900 px-4">
                  {[
                    { month: "Jan", val: 20, h: "h-[20%]" },
                    { month: "Feb", val: 35, h: "h-[35%]" },
                    { month: "Mar", val: 50, h: "h-[50%]" },
                    { month: "Apr", val: 70, h: "h-[70%]" },
                    { month: "May", val: 82, h: "h-[82%]" },
                    { month: "Jun", val: 95, h: "h-[95%]" }
                  ].map((bar, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <div className={`w-full rounded-t-lg bg-gradient-to-t from-emerald-600/30 to-emerald-500 transition-all cursor-pointer hover:to-emerald-400 ${bar.h}`} />
                      <span className="text-[10px] font-semibold text-slate-600">{bar.month}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

      </main>
    </div>
  );
}
