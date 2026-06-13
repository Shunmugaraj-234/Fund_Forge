"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { Shield, Mail, Lock, ArrowRight, Loader2, Sparkles } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const loginUser = useAppStore(state => state.loginUser);
  const addToast = useAppStore(state => state.addToast);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      addToast("Validation Error", "Please fill in all credentials fields", "warning");
      return;
    }

    setLoading(true);
    try {
      const query = `
        mutation Login($email: String!, $password: String!) {
          login(email: $email, password: $password) {
            token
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
          variables: { email, password }
        })
      });

      const json = await res.json();
      
      if (json.errors && json.errors.length > 0) {
        throw new Error(json.errors[0].message);
      }

      const auth = json.data?.login;
      if (!auth) {
        throw new Error('Login failed: Invalid response from server');
      }

      const { token, user } = auth;
        
      // Update state
      loginUser(user, token);
      
      addToast("Login Successful", `Welcome back to FundForge as a ${user.role}!`, "success");
      
      // Route user to role dashboard
      router.push(`/dashboard/${user.role.toLowerCase()}`);
    } catch (err: any) {
      addToast("Login Failed", err.message || "Invalid credentials. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 overflow-hidden">
      {/* Background glow decorator */}
      <div className="absolute w-[40%] h-[40%] bg-violet-600/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Main Container Card */}
      <div className="glass-panel max-w-md w-full rounded-2xl p-8 border border-slate-900 shadow-glass relative bg-slate-950/80">
        
        {/* Header Branding */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 flex items-center justify-center font-bold text-white">
              FF
            </div>
            <span className="text-lg font-bold text-slate-200">
              Fund<span className="text-violet-400">Forge</span>
            </span>
          </Link>
          <h2 className="text-2xl font-bold text-white tracking-tight">Access Your Portal</h2>
          <p className="text-xs text-slate-500 mt-2">
            Secure multi-role dashboard authentication
          </p>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@ecotrack.io or investor@apex.com"
                suppressHydrationWarning
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Password
              </label>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                suppressHydrationWarning
                className="w-full bg-slate-900/60 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600 transition-all"
              />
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
                Vetting Credentials...
              </>
            ) : (
              <>
                Verify & Enter
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Separator and Registration Redirect */}
        <div className="border-t border-slate-900 mt-6 pt-6 text-center">
          <p className="text-xs text-slate-500">
            Don&apos;t have a verified profile yet?
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 text-xs text-violet-400 hover:text-violet-300 font-bold mt-2 transition-all"
          >
            Create startup or investor account
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Quick Demo Credentials Info */}
        <div className="mt-6 p-4 rounded-xl bg-slate-900/40 border border-slate-900 text-[10px] text-slate-500 space-y-1">
          <div className="font-bold text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Quick Demo Sandbox Logins (No DB Config Required):
          </div>
          <div>• Founder: <span className="text-slate-300">founder1@ecotrack.com</span> / password</div>
          <div>• Investor: <span className="text-slate-300">investor1@apexventures.com</span> / password</div>
          <div>• Admin Audit: <span className="text-slate-300">admin@fundforge.com</span> / password</div>
        </div>
      </div>
    </div>
  );
}
