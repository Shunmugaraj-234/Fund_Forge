import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { refreshToken } = body;
    if (!refreshToken) {
      return NextResponse.json({ message: 'Refresh token required' }, { status: 400 });
    }
    
    const { data, error } = await supabaseAdmin.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) {
      return NextResponse.json({ message: error?.message || 'Invalid or expired refresh token' }, { status: 401 });
    }
    
    return NextResponse.json({ 
      token: data.session.access_token, 
      refreshToken: data.session.refresh_token 
    });
  } catch (err: any) {
    return NextResponse.json({ message: err.message || 'Token refresh failed' }, { status: 500 });
  }
}
