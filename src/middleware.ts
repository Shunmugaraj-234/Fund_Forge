import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Lightweight base64 decode for token payload to stay compatible with Next.js edge-middleware runtime
function parseJwt(token: string) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    if (pad) {
      if (pad === 1) return null;
      base64 += '='.repeat(4 - pad);
    }
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const tokenCookie = request.cookies.get('token');
  const token = tokenCookie ? tokenCookie.value : null;

  const url = request.nextUrl.clone();
  const path = url.pathname;

  const payload = token ? parseJwt(token) : null;
  const isLoggedIn = !!payload;

  if (path.startsWith('/login') || path.startsWith('/register')) {
    if (isLoggedIn) {
      const rawRole = payload?.user_metadata?.role || 'startup';
      url.pathname = `/dashboard/${String(rawRole).toLowerCase()}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const protectedPrefixes = [
    '/dashboard',
    '/messages',
    '/meetings',
    '/notifications',
    '/settings',
    '/startups',
    '/investors',
  ];
  const isProtected = protectedPrefixes.some((prefix) => path.startsWith(prefix));

  if (isProtected) {
    if (!isLoggedIn) {
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/login',
    '/register',
    '/messages/:path*',
    '/meetings/:path*',
    '/notifications/:path*',
    '/startups/:path*',
    '/investors/:path*',
    '/settings/:path*',
  ],
};
