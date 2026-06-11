import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');
  if (!token) {
    return NextResponse.redirect(new URL('/login?verified=false', req.url));
  }
  // In a real system, verify token and mark email verified
  return NextResponse.redirect(new URL('/login?verified=true', req.url));
}
