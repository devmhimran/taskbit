import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertCreateLimits,
  assertEditLimits,
  computeDayLeaveBreakdown,
  computeMonthlySummaryStats,
  getBusinessDate,
} from '../utils/business-date';
import {
  attendanceQuerySchema,
  createDailyUpdateSchema,
} from '../lib/validations/daily-update';

test('getBusinessDate maps 6pm-2am Asia/Dhaka shift to business date', () => {
  assert.equal(
    getBusinessDate(new Date('2026-11-28T18:00:00+06:00')).businessDate,
    '2026-11-28'
  );
  assert.equal(
    getBusinessDate(new Date('2026-11-28T23:59:00+06:00')).businessDate,
    '2026-11-28'
  );
  assert.equal(
    getBusinessDate(new Date('2026-11-29T00:30:00+06:00')).businessDate,
    '2026-11-28'
  );
  assert.equal(
    getBusinessDate(new Date('2026-11-29T01:59:00+06:00')).businessDate,
    '2026-11-28'
  );
  assert.equal(
    getBusinessDate(new Date('2026-11-29T02:00:00+06:00')).businessDate,
    '2026-11-28'
  );
  assert.equal(
    getBusinessDate(new Date('2026-11-29T02:01:00+06:00')).businessDate,
    '2026-11-29'
  );
});

test('createDailyUpdateSchema allows repeatable entries, enforces 0.5 step and <= 8 hours', () => {
  assert.equal(
    createDailyUpdateSchema.safeParse({
      businessDate: '2026-11-28',
      entries: [
        { title: 'Paper A', description: 'Draft', hours: 4.5 },
        { title: 'Paper B', hours: 3.5 },
      ],
    }).success,
    true
  );

  assert.equal(
    createDailyUpdateSchema.safeParse({
      businessDate: '2026-11-28',
      entries: [
        { title: 'A', hours: 2 },
        { title: 'B', hours: 3 },
        { title: 'C', hours: 3 },
      ],
    }).success,
    true
  );

  assert.equal(
    createDailyUpdateSchema.safeParse({
      businessDate: '2026-11-28',
      entries: [{ title: 'A', hours: 4.3 }],
    }).success,
    false
  );

  assert.equal(
    createDailyUpdateSchema.safeParse({
      businessDate: '2026-11-28',
      entries: [
        { title: 'A', hours: 5 },
        { title: 'B', hours: 4 },
      ],
    }).success,
    false
  );
});

test('submission, edit, and 8h caps enforce limits cleanly', () => {
  assert.deepEqual(
    assertCreateLimits({
      existingSubmissionCount: 1,
      existingTotalHours: 4,
      newEntriesHours: 4,
    }),
    { ok: true, nextTotal: 8 }
  );

  assert.equal(
    assertCreateLimits({
      existingSubmissionCount: 2,
      existingTotalHours: 4,
      newEntriesHours: 1,
    }).ok,
    false
  );

  assert.equal(
    assertCreateLimits({
      existingSubmissionCount: 1,
      existingTotalHours: 5,
      newEntriesHours: 4,
    }).ok,
    false
  );

  assert.equal(
    assertEditLimits({
      existingEditCount: 2,
      otherSubmissionsHours: 4,
      editedEntriesHours: 4,
    }).ok,
    false
  );
});

test('leave breakdown and 176h monthly summary deductions calculate accurately', () => {
  const halfSick = computeDayLeaveBreakdown({
    totalHours: 4,
    isHalfLeave: true,
    isSickLeave: true,
    isOtherLeave: false,
  });
  assert.deepEqual(halfSick, {
    missingHours: 4,
    sickLeaveHours: 4,
    halfLeaveHours: 0,
    otherLeaveHours: 0,
  });

  assert.deepEqual(
    computeDayLeaveBreakdown({
      totalHours: 0,
      isHalfLeave: false,
      isSickLeave: true,
      isOtherLeave: false,
    }),
    {
      missingHours: 8,
      sickLeaveHours: 8,
      halfLeaveHours: 0,
      otherLeaveHours: 0,
    }
  );

  assert.deepEqual(
    computeDayLeaveBreakdown({
      totalHours: 0,
      isHalfLeave: true,
      isSickLeave: false,
      isOtherLeave: false,
    }),
    {
      missingHours: 8,
      sickLeaveHours: 0,
      halfLeaveHours: 4,
      otherLeaveHours: 0,
    }
  );

  const stats = computeMonthlySummaryStats({
    workedHours: 164,
    halfLeaveHours: 4,
    sickLeaveHours: 4,
    otherLeaveHours: 0,
  });
  assert.equal(stats.targetHours, 176);
  assert.equal(stats.totalLeaveHours, 8);
  assert.equal(stats.shortfallHours, 12);
  assert.equal(stats.remainingHours, 4);
});

test('attendanceQuerySchema parses pagination and defaults', () => {
  const parsed = attendanceQuerySchema.parse({
    search: 'ayesha',
    page: '2',
    limit: '10',
  });
  assert.equal(parsed.page, 2);
  assert.equal(parsed.limit, 10);
  assert.equal(parsed.search, 'ayesha');
});
