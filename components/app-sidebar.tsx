'use client';

import {
  CheckSquare,
  CreditCard,
  Users,
  User,
  Banknote,
  LayoutDashboard,
  StickyNote,
  Clock,
  CalendarDays,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { UserNav } from './user.nav';
import { useSession } from 'next-auth/react';

const adminMenuItems = [
  {
    title: 'Dashboard',
    url: '/dashboard/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Agenda Board',
    url: '/dashboard/agenda',
    icon: StickyNote,
  },
  {
    title: 'Tasks',
    url: '/dashboard/tasks',
    icon: CheckSquare,
  },
  {
    title: 'Payments',
    url: '/dashboard/payments',
    icon: CreditCard,
  },
  {
    title: 'Expenses',
    url: '/dashboard/expenses',
    icon: Banknote,
  },
  {
    title: 'Salaries',
    url: '/dashboard/salaries',
    icon: Banknote,
  },
  {
    title: 'Users',
    url: '/dashboard/users',
    icon: Users,
  },
  {
    title: 'Clients',
    url: '/dashboard/clients',
    icon: Users,
  },
  {
    title: 'New Clients',
    url: '/dashboard/new-clients',
    icon: Users,
  },
  {
    title: 'New Clients Tasks',
    url: '/dashboard/new-clients-tasks',
    icon: Users,
  },
  {
    title: 'Employee of the month',
    url: '/dashboard/employee-of-the-month',
    icon: Users,
  },
  {
    title: 'Facebook Client',
    url: '/dashboard/facebook-client',
    icon: Users,
  },
  {
    title: 'Correction Lists',
    url: '/dashboard/correction-lists',
    icon: CheckSquare,
  },
  {
    title: 'Attendance',
    url: '/dashboard/attendance',
    icon: Clock,
  },
  {
    title: 'Monthly Summary',
    url: '/dashboard/monthly-summary',
    icon: CalendarDays,
  },
];

const userMenuItems = [
  {
    title: 'Agenda Board',
    url: '/dashboard/agenda',
    icon: StickyNote,
  },
  {
    title: 'Daily Work',
    url: '/dashboard/daily-work',
    icon: Clock,
  },
  {
    title: 'My Tasks',
    url: '/dashboard/my-tasks',
    icon: User,
  },
  {
    title: 'My Payments',
    url: '/dashboard/my-payments',
    icon: CreditCard,
  },
];

const clientMenuItems = [
  {
    title: 'Client Tasks',
    url: '/dashboard/client-tasks',
    icon: CheckSquare,
  },
];

const coAdminMenuItems = [
  {
    title: 'Agenda Board',
    url: '/dashboard/agenda',
    icon: StickyNote,
  },
  {
    title: 'Daily Work',
    url: '/dashboard/daily-work',
    icon: Clock,
  },
  {
    title: 'Attendance',
    url: '/dashboard/attendance',
    icon: Clock,
  },
  {
    title: 'Monthly Summary',
    url: '/dashboard/monthly-summary',
    icon: CalendarDays,
  },
  {
    title: 'Tasks',
    url: '/dashboard/tasks',
    icon: CheckSquare,
  },
];

const MenuSkeleton = () => (
  <SidebarGroup>
    <SidebarGroupLabel>
      <Skeleton className='h-4 w-20 bg-gray-300 dark:bg-gray-600' />
    </SidebarGroupLabel>
    <SidebarGroupContent>
      <SidebarMenu>
        {Array.from({ length: 3 }).map((_, index) => (
          <SidebarMenuItem key={index}>
            <SidebarMenuButton className=''>
              <Skeleton className='h-4 w-4 bg-gray-300 dark:bg-gray-600' />
              <Skeleton className='h-4 w-16 bg-gray-300 dark:bg-gray-600' />
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroupContent>
  </SidebarGroup>
);

const AGENDA_NEW_UNTIL = new Date('2026-12-03T18:51:14+06:00').getTime();

export function AppSidebar() {
  const { data: session, status } = useSession();
  const userRole = session?.user?.role;
  const pathname = usePathname();
  const userEmail = session?.user?.email ?? '';
  const [showAgendaNewBadge, setShowAgendaNewBadge] = useState(false);

  useEffect(() => {
    setShowAgendaNewBadge(Date.now() < AGENDA_NEW_UNTIL);
  }, []);

  const renderMenuItems = (items: typeof adminMenuItems) =>
    items.map((item) => (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton asChild isActive={pathname === item.url}>
          <Link href={item.url}>
            <item.icon />
            <span>{item.title}</span>
            {item.url === '/dashboard/agenda' && showAgendaNewBadge && (
              <span className='ml-auto rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium leading-none text-primary group-data-[collapsible=icon]:hidden'>
                New
              </span>
            )}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  const allowedFacebookEmails = new Set([
    'sajjadhossainnabil@gmail.com',
    'mizanurrahaman1akash@gmail.com',
    'ishaharior@gmail.com',
    'mahmud.bubt.150@gmail.com',
  ]);
  const canSeeFacebookClient = allowedFacebookEmails.has(userEmail);

  const isDevmhimranTaskbit =
    process.env.NEXT_PUBLIC_DEVMHIMRAN_TASKBIT === 'true';

  const filteredAdminMenuItems = adminMenuItems.filter((item) => {
    if (isDevmhimranTaskbit) {
      return (
        item.url !== '/dashboard/facebook-client' &&
        item.url !== '/dashboard/correction-lists'
      );
    }
    return (
      (item.url !== '/dashboard/facebook-client' &&
        item.url !== '/dashboard/correction-lists') ||
      canSeeFacebookClient
    );
  });

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href='/dashboard'
          className='flex items-center gap-2 px-4 py-2 hover:bg-sidebar-accent rounded-md'
        >
          <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-sidebar-primary-foreground'>
            <CheckSquare className='h-4 w-4' />
          </div>
          <div className='grid flex-1 text-left text-sm leading-tight'>
            <span className='truncate font-semibold'>TaskManager</span>
            <span className='truncate text-xs text-sidebar-foreground/70'>
              Management System
            </span>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {status === 'loading' ? (
          <MenuSkeleton />
        ) : (
          <>
            {userRole === 'ADMIN' && (
              <SidebarGroup>
                <SidebarGroupLabel>Admin Panel</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {renderMenuItems(filteredAdminMenuItems)}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {userRole === 'CLIENT' && (
              <SidebarGroup>
                <SidebarGroupLabel>Client Panel</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>{renderMenuItems(clientMenuItems)}</SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
            {userRole === 'CO_ADMIN' && (
              <SidebarGroup>
                <SidebarGroupLabel>Co Admin Panel</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>{renderMenuItems(coAdminMenuItems)}</SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}

            {(userRole === 'USER' ||
              userRole === 'ADMIN' ||
              userRole === 'EMPLOYEE') && (
              <SidebarGroup>
                <SidebarGroupLabel>
                  {userRole === 'ADMIN' ? 'User Panel' : 'My Dashboard'}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {renderMenuItems(
                      userRole === 'ADMIN'
                        ? userMenuItems.filter(
                            (item) => item.url !== '/dashboard/agenda'
                          )
                        : userMenuItems
                    )}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </>
        )}
      </SidebarContent>
      <SidebarFooter>
        <UserNav />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
