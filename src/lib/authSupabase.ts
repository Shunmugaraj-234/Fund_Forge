import { supabaseAdmin } from '@/lib/supabaseAdmin';

export type AppRole = 'STARTUP' | 'INVESTOR' | 'ADMIN';

export interface AuthContext {
  userId: string;
  email: string;
  role: AppRole;
  token?: string;
}

function normalizeRole(role: any): AppRole {
  const value = String(role || '').toLowerCase();
  if (value === 'startup') return 'STARTUP';
  if (value === 'investor') return 'INVESTOR';
  if (value === 'admin') return 'ADMIN';
  return 'INVESTOR';
}

export async function verifyAccessTokenFromSupabase(token: string): Promise<AuthContext | null> {
  if (!token) return null;

  // Verify using Supabase Auth Admin
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;

  const user = data.user;

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError) return null;

  const role = normalizeRole(profile?.role || 'investor');
  return { userId: user.id, email: user.email || '', role, token };
}

