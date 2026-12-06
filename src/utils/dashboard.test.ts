import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCurrentIstYearMonth,
  getDashboardMonthOptions,
  formatDashboardMonthLabel,
  resolveDashboardMonthFromSearch,
  buildAdminDashboardParams,
  formatDashboardIstTime,
  formatDashboardIstDate,
  formatDashboardGrowth,
  formatSpaceBaysSummary,
  computeCityBarPercent,
  computeOccupancyPercent,
  formatDashboardErrorMessage,
} from './dashboard';

test('getCurrentIstYearMonth computes IST month across UTC midnight boundary', () => {
  // 2026-11-30T20:00:00Z is 2026-12-01T01:30:00+05:30 in Asia/Kolkata
  const boundary = new Date('2026-11-30T20:00:00Z');
  const ist = getCurrentIstYearMonth(boundary);
  assert.deepEqual(ist, { year: 2026, month: 12, key: '2026-12' });
});

test('getDashboardMonthOptions generates current IST month plus 11 previous months', () => {
  const now = new Date('2026-12-03T06:00:00Z');
  const options = getDashboardMonthOptions(now);
  assert.equal(options.length, 12);
  assert.deepEqual(options[0], { value: '2026-12', label: 'December 2026' });
  assert.deepEqual(options[1], { value: '2026-11', label: 'November 2026' });
  assert.deepEqual(options[11], { value: '2026-01', label: 'January 2026' });

  // Cross-year boundary check
  const febNow = new Date('2026-02-10T10:00:00Z');
  const febOptions = getDashboardMonthOptions(febNow);
  assert.equal(febOptions.length, 12);
  assert.deepEqual(febOptions[0], { value: '2026-02', label: 'February 2026' });
  assert.deepEqual(febOptions[1], { value: '2026-01', label: 'January 2026' });
  assert.deepEqual(febOptions[2], { value: '2025-12', label: 'December 2025' });
  assert.deepEqual(febOptions[11], { value: '2025-03', label: 'March 2025' });
});

test('resolveDashboardMonthFromSearch accepts only valid 12-month window values', () => {
  const options = getDashboardMonthOptions(new Date('2026-12-03T06:00:00Z'));
  assert.equal(resolveDashboardMonthFromSearch('', options), '2026-12');
  assert.equal(resolveDashboardMonthFromSearch('?month=2026-09', options), '2026-09');
  assert.equal(resolveDashboardMonthFromSearch('?month=2026-01', options), '2026-01');
  // Future month rejected -> fallback to current IST month
  assert.equal(resolveDashboardMonthFromSearch('?month=2027-01', options), '2026-12');
  // Too old month rejected -> fallback
  assert.equal(resolveDashboardMonthFromSearch('?month=2025-12', options), '2026-12');
  // Garbage rejected -> fallback
  assert.equal(resolveDashboardMonthFromSearch('?month=invalid', options), '2026-12');
});

test('buildAdminDashboardParams omits month for current IST month and includes past months', () => {
  assert.deepEqual(buildAdminDashboardParams('2026-12', '2026-12'), {});
  assert.deepEqual(buildAdminDashboardParams('', '2026-12'), {});
  assert.deepEqual(buildAdminDashboardParams('2026-11', '2026-12'), { month: '2026-11' });
});

test('formatDashboardMonthLabel formats yyyy-MM as Month YYYY', () => {
  assert.equal(formatDashboardMonthLabel('2026-12'), 'December 2026');
  assert.equal(formatDashboardMonthLabel('2026-01'), 'January 2026');
});

test('formatDashboardIstTime and formatDashboardIstDate convert UTC ISO to Asia/Kolkata', () => {
  assert.equal(formatDashboardIstTime('2026-12-02T18:45:00Z'), '00:15 IST');
  assert.equal(formatDashboardIstDate('2026-12-02T19:00:00Z'), '03 Dec 2026');
});

test('formatDashboardGrowth formats positive, negative, zero, and null growth clearly', () => {
  assert.deepEqual(formatDashboardGrowth(24.8), {
    text: '+24.8% vs previous month',
    direction: 'up',
  });
  assert.deepEqual(formatDashboardGrowth(-3.14), {
    text: '-3.1% vs previous month',
    direction: 'down',
  });
  assert.deepEqual(formatDashboardGrowth(0), {
    text: '0% vs previous month',
    direction: 'flat',
  });
  assert.deepEqual(formatDashboardGrowth(null), {
    text: 'No data for the previous month',
    direction: 'none',
  });
});

test('formatSpaceBaysSummary omits zero car or bike counts', () => {
  assert.equal(formatSpaceBaysSummary('Bengaluru', 12, 8), 'Bengaluru · 12 car bays · 8 bike bays');
  assert.equal(formatSpaceBaysSummary('Pune', 10, 0), 'Pune · 10 car bays');
  assert.equal(formatSpaceBaysSummary('Mumbai', 0, 15), 'Mumbai · 15 bike bays');
  assert.equal(formatSpaceBaysSummary('Delhi', 0, 0), 'Delhi');
});

test('computeCityBarPercent calculates width relative to largest city GBV', () => {
  assert.equal(computeCityBarPercent(5000, 10000), 50);
  assert.equal(computeCityBarPercent(10000, 10000), 100);
  assert.equal(computeCityBarPercent(0, 10000), 0);
  assert.equal(computeCityBarPercent(500, 0), 0);
});

test('computeOccupancyPercent clamps bay utilization percentage cleanly', () => {
  assert.equal(computeOccupancyPercent(0, 100), 0);
  assert.equal(computeOccupancyPercent(10, 0), 0);
  assert.equal(computeOccupancyPercent(18, 24), 75);
  assert.equal(computeOccupancyPercent(30, 24), 100);
});

test('formatDashboardErrorMessage maps 403 / FORBIDDEN_ROLE / NOT_AN_ADMIN cleanly', () => {
  assert.deepEqual(formatDashboardErrorMessage({ response: { status: 403 } }), {
    message: "You don't have permission to view the overview",
    isForbidden: true,
  });
  assert.deepEqual(
    formatDashboardErrorMessage({ response: { status: 403, data: { error: 'NOT_AN_ADMIN' } } }),
    {
      message: "You don't have permission to view the overview",
      isForbidden: true,
    }
  );
  assert.deepEqual(
    formatDashboardErrorMessage({
      response: { status: 400, data: { error: 'INVALID_INPUT', message: 'Invalid month' } },
    }),
    {
      message: 'Invalid month',
      isForbidden: false,
    }
  );
});
