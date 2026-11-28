import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('session_token')?.value;

  let sessionUser: { userId: string; email: string; role: string; status?: string } | null = null;
  if (token) {
    try {
      sessionUser = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'));
    } catch {
      sessionUser = null;
    }
  }

  // Purge any legacy mock users from older sessions
  const isMockUser =
    sessionUser &&
    (sessionUser.userId === 'usr-emp-1' ||
      sessionUser.userId === 'usr-admin-1' ||
      sessionUser.userId === 'usr-hr-1' ||
      sessionUser.email === 'employee@company.com' ||
      sessionUser.email === 'admin@company.com');

  if (isMockUser) {
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete('session_token');
    return response;
  }

  const isAuthPage = pathname === '/login';
  const isPendingPage = pathname === '/pending-approval';
  const isProtectedPage = pathname.startsWith('/chat') || pathname.startsWith('/policies') || pathname.startsWith('/admin');

  // 1. Not authenticated -> redirect to /login
  if (!sessionUser && (isProtectedPage || isPendingPage)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Authenticated but Pending Approval -> restrict to /pending-approval
  if (sessionUser && sessionUser.status === 'pending') {
    if (!isPendingPage) {
      return NextResponse.redirect(new URL('/pending-approval', request.url));
    }
    return NextResponse.next();
  }

  // 3. Authenticated and Approved -> cannot stay on /pending-approval or /login
  if (sessionUser && sessionUser.status !== 'pending') {
    if (isPendingPage || isAuthPage) {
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
