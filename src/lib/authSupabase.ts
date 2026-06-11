import { supabaseAdmin } from '@/lib/supabaseAdmin';

export type AppRole = 'STARTUP' | 'INVESTOR' | 'ADMIN';

export interface AuthContext {
  userId: string;
  email: string;
  role: AppRole;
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

  const role = (profile?.role || 'INVESTOR') as AppRole;
  return { userId: user.id, email: user.email || '', role };
}

