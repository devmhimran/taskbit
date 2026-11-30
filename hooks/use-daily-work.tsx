'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

export interface DailyUpdateEntryDto {
  id: number;
  submissionNo: number;
  title: string;
  description: string | null;
  hours: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyUpdateDto {
  id: number;
  businessDate: string;
  submissionCount: number;
  editCount: number;
  totalHours: number;
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
  leaveNote: string | null;
  createdAt: string;
  updatedAt: string;
  entries?: DailyUpdateEntryDto[];
}

export interface TodayDailyWorkResponse {
  businessDate: string;
  isWindowOpen: boolean;
  submissionsUsed: number;
  maxSubmissions: number;
  editsUsed: number;
  maxEdits: number;
  hoursUsed: number;
  maxHours: number;
  update: DailyUpdateDto | null;
}

export interface AttendanceListRow {
  id: number;
  userId: number;
  userName: string;
  totalHours: number;
  businessDate: string;
  submissionCount: number;
  isHalfLeave: boolean;
  isSickLeave: boolean;
  isOtherLeave: boolean;
}

export interface AttendanceListResponse {
  businessDate: string;
  data: AttendanceListRow[];
  meta: { count: number; page: number; limit: number; totalPages: number };
}

export interface AttendanceDetailsDto extends DailyUpdateDto {
  userId: number;
  userName: string;
  userEmail: string | null;
  entries: DailyUpdateEntryDto[];
}

export interface MonthlySummaryRow {
  userId: number;
  userName: string;
  month: string;
  totalHours: number;
}

export interface MonthlySummaryResponse {
  month: string;
  targetHours: number;
  data: MonthlySummaryRow[];
  meta: { count: number; page: number; limit: number; totalPages: number };
}

export interface UserMonthlyHoursMonth {
  month: string;
  targetHours: number;
  workedHours: number;
  halfLeaveHours: number;
  sickLeaveHours: number;
  otherLeaveHours: number;
  totalLeaveHours: number;
  shortfallHours: number;
  remainingHours: number;
}

export interface UserMonthlyHoursResponse {
  userId: number;
  userName: string;
  targetHours: number;
  months: UserMonthlyHoursMonth[];
}

export class FetchApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public currentBusinessDate?: string
  ) {
    super(message);
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new FetchApiError(
      json.message || 'Request failed',
      res.status,
      json.code,
      json.currentBusinessDate
    );
  }
  return json as T;
}

export function useTodayDailyWork() {
  return useQuery<TodayDailyWorkResponse>({
    queryKey: ['daily-work-today'],
    queryFn: ({ signal }) => fetchJson('/api/daily-updates/today', { signal }),
    staleTime: 30_000,
  });
}

export function useCreateDailyWork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      businessDate: string;
      entries: Array<{ title: string; description?: string; hours: number }>;
    }) =>
      fetchJson<{ success: boolean; data: DailyUpdateDto }>('/api/daily-updates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-work-today'] });
      queryClient.invalidateQueries({ queryKey: ['admin-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-monthly-summary'] });
    },
  });
}

export function useEditDailyWork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      id: number;
      submissionNo: number;
      entries: Array<{ title: string; description?: string; hours: number }>;
    }) =>
      fetchJson<{ success: boolean; data: DailyUpdateDto }>(
        `/api/daily-updates/${payload.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submissionNo: payload.submissionNo,
            entries: payload.entries,
          }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-work-today'] });
      queryClient.invalidateQueries({ queryKey: ['admin-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-monthly-summary'] });
    },
  });
}

export function useAdminAttendanceList(params: {
  search: string;
  from: string;
  to: string;
  page: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.search.trim().length >= 2) qs.set('search', params.search.trim());
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  qs.set('page', String(params.page));
  qs.set('limit', String(params.limit ?? 10));

  return useQuery<AttendanceListResponse>({
    queryKey: ['admin-attendance', qs.toString()],
    queryFn: ({ signal }) =>
      fetchJson(`/api/admin/attendance?${qs.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useAttendanceDetails(id: number | null) {
  return useQuery<{ data: AttendanceDetailsDto }>({
    queryKey: ['admin-attendance-details', id],
    queryFn: ({ signal }) =>
      fetchJson(`/api/admin/attendance/${id}/details`, { signal }),
    enabled: id !== null && id > 0,
    staleTime: Infinity, // Cache for session so repeated opens do not re-hit DB
  });
}

export function useUpdateAttendanceLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      id: number;
      isHalfLeave: boolean;
      isSickLeave: boolean;
      isOtherLeave: boolean;
      leaveNote?: string | null;
    }) =>
      fetchJson<{ success: boolean; data: AttendanceDetailsDto }>(
        `/api/admin/attendance/${payload.id}/leave`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            isHalfLeave: payload.isHalfLeave,
            isSickLeave: payload.isSickLeave,
            isOtherLeave: payload.isOtherLeave,
            leaveNote: payload.leaveNote ?? null,
          }),
        }
      ),
    onSuccess: (res, vars) => {
      queryClient.setQueryData(['admin-attendance-details', vars.id], {
        data: res.data,
      });
      queryClient.invalidateQueries({ queryKey: ['admin-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-monthly-summary'] });
      queryClient.invalidateQueries({
        queryKey: ['admin-user-monthly-hours', res.data.userId],
      });
    },
  });
}

export function useMonthlySummaryList(params: {
  month: string;
  search: string;
  page: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.month) qs.set('month', params.month);
  if (params.search.trim().length >= 2) qs.set('search', params.search.trim());
  qs.set('page', String(params.page));
  qs.set('limit', String(params.limit ?? 10));

  return useQuery<MonthlySummaryResponse>({
    queryKey: ['admin-monthly-summary', qs.toString()],
    queryFn: ({ signal }) =>
      fetchJson(`/api/admin/users/monthly-summary?${qs.toString()}`, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useUserMonthlyHours(
  userId: number | null,
  fromMonth: string,
  toMonth: string
) {
  return useQuery<UserMonthlyHoursResponse>({
    queryKey: ['admin-user-monthly-hours', userId, fromMonth, toMonth],
    queryFn: ({ signal }) =>
      fetchJson(
        `/api/admin/users/${userId}/monthly-hours?fromMonth=${encodeURIComponent(
          fromMonth
        )}&toMonth=${encodeURIComponent(toMonth)}`,
        { signal }
      ),
    enabled: userId !== null && userId > 0,
    staleTime: 60_000,
  });
}

export function useAttendanceUsers(enabled: boolean) {
  return useQuery<{ data: Array<{ id: number; name: string }> }>({
    queryKey: ['admin-attendance-users'],
    queryFn: ({ signal }) =>
      fetchJson('/api/admin/attendance/leave', { signal }),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useMarkAttendanceLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      userId: number;
      businessDate: string;
      isHalfLeave: boolean;
      isSickLeave: boolean;
      isOtherLeave: boolean;
      leaveNote?: string | null;
    }) =>
      fetchJson<{ success: boolean; data: DailyUpdateDto }>(
        '/api/admin/attendance/leave',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin-attendance'] });
      queryClient.invalidateQueries({ queryKey: ['admin-monthly-summary'] });
      queryClient.invalidateQueries({
        queryKey: ['admin-user-monthly-hours', vars.userId],
      });
    },
  });
}
