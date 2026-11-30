import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/security/session';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const sessionUser = await verifySessionToken(token);

  const isRootPage = pathname === '/';
  const isAuthPage = pathname === '/login';
  const isPendingPage = pathname === '/pending-approval';
  const isProtectedPage =
    pathname.startsWith('/chat') ||
    pathname.startsWith('/policies') ||
    pathname.startsWith('/admin');

  // If a tampered/legacy/expired cookie exists, purge it cleanly
  if (token && !sessionUser) {
    if (isProtectedPage || isPendingPage || isRootPage) {
      const loginUrl = new URL('/login', request.url);
      if (isProtectedPage) loginUrl.searchParams.set('redirect', pathname);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete(SESSION_COOKIE_NAME);
      return response;
    }
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  // 1. Not authenticated -> redirect directly to /login
  if (!sessionUser && (isProtectedPage || isPendingPage || isRootPage)) {
    const loginUrl = new URL('/login', request.url);
    if (isProtectedPage) loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Authenticated but Pending Approval -> restrict to /pending-approval
  if (sessionUser && sessionUser.status === 'pending') {
    if (!isPendingPage) {
      return NextResponse.redirect(new URL('/pending-approval', request.url));
    }
    return NextResponse.next();
  }

  // 3. Authenticated and Approved -> go straight to /chat (never stay on /, /login, or /pending-approval)
  if (sessionUser && sessionUser.status !== 'pending') {
    if (isPendingPage || isAuthPage || isRootPage) {
      return NextResponse.redirect(new URL('/chat', request.url));
    }

    // Role check: Only admin and hr can access /admin and /policies directory
    if (pathname.startsWith('/admin') || pathname.startsWith('/policies')) {
      if (sessionUser.role !== 'admin' && sessionUser.role !== 'hr') {
        return NextResponse.redirect(new URL('/chat', request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/chat/:path*', '/policies/:path*', '/admin/:path*', '/pending-approval', '/login', '/'],
};
