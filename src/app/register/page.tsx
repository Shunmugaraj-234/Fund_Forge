"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { Users, Building2, Mail, Lock, ArrowRight, Loader2, Landmark, Check } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const loginUser = useAppStore(state => state.loginUser);
  const addToast = useAppStore(state => state.addToast);

  const [role, setRole] = useState<'STARTUP' | 'INVESTOR'>('STARTUP');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [detail, setDetail] = useState(''); // Startup: Registration Number / Investor: Organization
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !name || !detail) {
      addToast("Required Fields Missing", "Please fill in all information fields", "warning");
      return;
    }

    setLoading(true);
    try {
      const query = `
        mutation Register($email: String!, $password: String!, $role: String!, $name: String!, $detail: String!) {
          register(email: $email, password: $password, role: $role, name: $name, detail: $detail) {
            token
            requiresConfirmation
            user {
              id
              email
              role
              startup {
                id
                name
                verificationStatus
              }
              investor {
                id
                name
                organization
              }
            }
          }
        }
      `;

      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          variables: { email, password, role, name, detail }
        })
      });

      const json = await res.json();
      
      if (json.errors && json.errors.length > 0) {
        throw new Error(json.errors[0].message);
      }

      const auth = json.data?.register;
      
      if (auth?.requiresConfirmation) {
        addToast("Registration Successful", "Please check your email to verify your account before logging in.", "success");
        // Clear form
        setEmail('');
        setPassword('');
        setName('');
        setDetail('');
        setLoading(false);
        return;
      }

      if (!auth?.token) {
        // Fallback for success without auto-login and without confirmation flag
        addToast("Registration Successful", "Your account has been created. You can now log in.", "success");
        setEmail('');
        setPassword('');
        setName('');
        setDetail('');
        setLoading(false);
        return;
      }
      
      const { token, user } = auth;
      
      // Update state
      loginUser(user, token);
      
      addToast("Registry Complete!", `Welcome to FundForge, ${name}! Your initial trust evaluation has been computed.`, "success");
      
      // Redirect to dashboard
      router.push(`/dashboard/${user.role.toLowerCase()}`);
    } catch (err: any) {
      addToast("Registry Blocked", err.message || "Failed to create profile", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 overflow-hidden py-12">
      {/* Background decoration */}
      <div className="absolute w-[45%] h-[45%] bg-violet-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Main card */}
      <div className="glass-panel max-w-lg w-full rounded-3xl p-8 border border-slate-900 shadow-glass relative bg-slate-950/80">
        
        {/* Branding header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white">
              FF
            </div>
            <span className="text-lg font-bold text-slate-200">
              Fund<span className="text-violet-400">Forge</span>
            </span>
          </Link>
          <h2 className="text-2xl font-bold text-white tracking-tight">Create Account</h2>
          <p className="text-xs text-slate-500 mt-2">
            Register for access to the smart fundraising matchmaking pipeline
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-900/80 rounded-2xl border border-slate-900 mb-6">
          <button
            type="button"
            onClick={() => setRole('STARTUP')}
            suppressHydrationWarning
            className={`py-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all ${
              role === 'STARTUP' 
                ? 'bg-violet-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Startup Founder
          </button>
          <button
            type="button"
            onClick={() => setRole('INVESTOR')}
            suppressHydrationWarning
            className={`py-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all ${
              role === 'INVESTOR' 
                ? 'bg-violet-600 text-white shadow-md' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            Investor Profile
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
                {role === 'STARTUP' ? 'Startup Company Name' : 'Investor Full Name'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={role === 'STARTUP' ? "EcoTrack Solutions" : "Marcus Vance"}
                suppressHydrationWarning
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 px-4 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
                {role === 'STARTUP' ? 'Registration / Tax Number' : 'Investment Firm Organization'}
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                  {role === 'STARTUP' ? <Landmark className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                </span>
                <input
                  type="text"
                  required
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder={role === 'STARTUP' ? "REG-US-CA-992384" : "Apex Ventures"}
                  suppressHydrationWarning
                  className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
              Contact Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@company.com or investor@firm.com"
                suppressHydrationWarning
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
              Secure Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-600">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                suppressHydrationWarning
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
              />
            </div>
          </div>

          {/* Engine Compliance Badges */}
          <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-900/80 space-y-2 text-[10px] text-slate-500">
            <span className="font-bold text-slate-400 block mb-1">AUTOMATED REGISTRY AUDIT:</span>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>Duplicate Profile Checker scans registration hashes</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>Domain blacklist analysis & website URL verification</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            suppressHydrationWarning
            className="w-full py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 text-white font-bold text-xs tracking-wide shadow-md shadow-violet-600/25 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Vetting Details & Creating Profile...
              </>
            ) : (
              <>
                Agree & Join FundForge
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="border-t border-slate-900 mt-6 pt-6 text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link href="/login" className="text-violet-400 hover:text-violet-300 font-bold transition-colors">
            Access Portal
          </Link>
        </div>

      </div>
    </div>
  );
}
