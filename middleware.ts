import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

const USER_ALLOWED_PATHS = [
  '/dashboard/my-tasks',
  '/dashboard/my-payments',
  '/dashboard/agenda',
  '/dashboard/daily-work',
];

const ADMIN_PATHS = [
  '/dashboard/payments',
  '/dashboard/expenses',
  '/dashboard/salaries',
  '/dashboard/tasks',
  '/dashboard/users',
  '/dashboard/clients',
  '/dashboard/dashboard',
  '/dashboard/agenda',
  '/dashboard/new-clients-tasks',
  '/dashboard/employee-of-the-month',
  '/dashboard/attendance',
  '/dashboard/monthly-summary',
];

const CLIENT_PATHS = ['/dashboard/client-tasks'];
const COMMON_PATHS = ['/dashboard/profile'];
const CO_ADMIN_PATHS = [
  '/dashboard/tasks',
  '/dashboard/agenda',
  '/dashboard/daily-work',
  '/dashboard/attendance',
  '/dashboard/monthly-summary',
];

export default withAuth(
  function middleware(req) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = (req.nextauth?.token as any)?.user?.role;
    const path = req.nextUrl.pathname;

    if (COMMON_PATHS.some((commonPath) => path.startsWith(commonPath))) {
      return NextResponse.next();
    }

    if (role === 'USER' || role === 'EMPLOYEE') {
      if (ADMIN_PATHS.some((adminPath) => path.startsWith(adminPath))) {
        return NextResponse.redirect(new URL('/dashboard/my-tasks', req.url));
      }

      const isAllowedPath = USER_ALLOWED_PATHS.some((userPath) =>
        path.startsWith(userPath)
      );

      if (!isAllowedPath) {
        return NextResponse.redirect(new URL('/dashboard/my-tasks', req.url));
      }
    }

    if (role === 'CO_ADMIN') {
      if (!CO_ADMIN_PATHS.some((coAdminPath) => path.startsWith(coAdminPath))) {
        return NextResponse.redirect(new URL('/dashboard/tasks', req.url));
      }
      const isAllowedPath = CO_ADMIN_PATHS.some((coAdminPath) =>
        path.startsWith(coAdminPath)
      );
      if (!isAllowedPath) {
        return NextResponse.redirect(new URL('/dashboard/tasks', req.url));
      }
    }

    if (role === 'ADMIN') {
      if (CLIENT_PATHS.some((clientPath) => path.startsWith(clientPath))) {
        return NextResponse.redirect(new URL('/dashboard/dashboard', req.url));
      }
    }

    if (role === 'CLIENT') {
      if (
        ADMIN_PATHS.some((clientPath) => path.startsWith(clientPath)) ||
        USER_ALLOWED_PATHS.some((clientPath) => path.startsWith(clientPath))
      ) {
        return NextResponse.redirect(
          new URL('/dashboard/client-tasks', req.url)
        );
      }
      const isAllowedPath = CLIENT_PATHS.some((clientPath) =>
        path.startsWith(clientPath)
      );
      if (!isAllowedPath) {
        return NextResponse.redirect(
          new URL('/dashboard/client-tasks', req.url)
        );
      }
    }

    if (role === 'ADMIN') {
      return NextResponse.next();
    }

    if (!role) {
      return NextResponse.redirect(new URL('/signin', req.url));
    }

    return NextResponse.next();
  },
  {
    secret: process.env.NEXT_PUBLIC_AUTH_SECRET,
    callbacks: {
      authorized: async ({ token }) => {
        return !!token;
      },
    },
    pages: {
      signIn: '/signin',
      error: '/signin',
    },
  }
);

export const config = { matcher: ['/dashboard/:path*'] };
