import { NextRequest, NextResponse } from 'next/server';
import { AuthService } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { refreshToken } = body;
    if (!refreshToken) {
      return NextResponse.json({ message: 'Refresh token required' }, { status: 400 });
    }
    const rotated = await AuthService.rotateRefreshToken(refreshToken);
    if (!rotated) {
      return NextResponse.json({ message: 'Invalid or expired refresh token' }, { status: 401 });
    }
    return NextResponse.json({ token: rotated.accessToken, refreshToken: rotated.refreshToken });
  } catch (err: any) {
    return NextResponse.json({ message: err.message || 'Token refresh failed' }, { status: 500 });
  }
}
