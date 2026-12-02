import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSpacesQuery,
  buildAdminSpacesParams,
  getInitialSortOrderForSpaceField,
  formatSpaceCapacity,
  buildChecklistDraft,
  getSpaceMandatoryProgress,
  getChecklistValidationErrors,
  getChangedChecklistItems,
  canEditSpaceVerification,
  canToggleSpaceAvailability,
  canManageChecklistItems,
  formatSpaceErrorMessage,
  formatSpaceIstDate,
  getDefaultSpaceDetailTab,
  getReviewerInitial,
  getRatingBarPercentage,
  formatReviewCountLabel,
  formatSpaceReviewsErrorMessage,
} from './spaces';
import { AdminSpaceChecklistEntry } from '../types';

test('normalizeSpacesQuery trims strings, drops empty/all/default values, and never sets limit', () => {
  const normalized = normalizeSpacesQuery({
    search: '  Indiranagar  ',
    status: 'all',
    city: '  all ',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 0,
    limit: 50,
  } as any);

  assert.deepEqual(normalized, {
    search: 'Indiranagar',
    page: 1,
  });
  assert.equal('limit' in normalized, false);
});

test('normalizeSpacesQuery preserves non-default sort, valid status, city, and positive integer page', () => {
  const normalized = normalizeSpacesQuery({
    search: '   ',
    status: 'pending',
    city: ' Bengaluru ',
    sortBy: 'price',
    sortOrder: 'asc',
    page: 3.7,
  });

  assert.deepEqual(normalized, {
    status: 'pending',
    city: 'Bengaluru',
    sortBy: 'price',
    sortOrder: 'asc',
    page: 3,
  });
});

test('normalizeSpacesQuery drops invalid status and invalid sortBy', () => {
  const normalized = normalizeSpacesQuery({
    status: 'under_review' as any,
    sortBy: 'invalid_field' as any,
    sortOrder: 'asc',
    page: 2,
  });

  assert.deepEqual(normalized, {
    sortOrder: 'asc',
    page: 2,
  });
});

test('buildAdminSpacesParams resolves canonical defaults and never includes limit', () => {
  const params = buildAdminSpacesParams({
    search: 'Metro',
    status: 'live',
    city: 'Mumbai',
    page: 2,
  });

  assert.deepEqual(params, {
    search: 'Metro',
    status: 'live',
    city: 'Mumbai',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 2,
  });
  assert.equal('limit' in params, false);
});

test('getInitialSortOrderForSpaceField chooses descending for createdAt and price, ascending otherwise', () => {
  assert.equal(getInitialSortOrderForSpaceField('createdAt'), 'desc');
  assert.equal(getInitialSortOrderForSpaceField('price'), 'desc');
  assert.equal(getInitialSortOrderForSpaceField('title'), 'asc');
  assert.equal(getInitialSortOrderForSpaceField('host'), 'asc');
  assert.equal(getInitialSortOrderForSpaceField('city'), 'asc');
  assert.equal(getInitialSortOrderForSpaceField('status'), 'asc');
});

test('formatSpaceCapacity formats non-zero car and bike bays cleanly', () => {
  assert.equal(formatSpaceCapacity(12, 20), '12 car bays · 20 bike bays');
  assert.equal(formatSpaceCapacity(1, 1), '1 car bay · 1 bike bay');
  assert.equal(formatSpaceCapacity(8, 0), '8 car bays');
  assert.equal(formatSpaceCapacity(0, 15), '15 bike bays');
  assert.equal(formatSpaceCapacity(0, 0), '0 bays');
});

const SAMPLE_CHECKLIST: AdminSpaceChecklistEntry[] = [
  {
    itemId: 'chk-1',
    label: 'Ownership Proof',
    description: null,
    category: 'Documents',
    mandatory: true,
    active: true,
    state: 'verified',
    remark: null,
    verifiedByName: 'Kunal',
    verifiedAt: '2026-11-20T10:00:00Z',
  },
  {
    itemId: 'chk-2',
    label: 'Entry Clearance',
    description: null,
    category: 'Site inspection',
    mandatory: true,
    active: true,
    state: 'pending',
    remark: null,
    verifiedByName: null,
    verifiedAt: null,
  },
  {
    itemId: 'chk-3',
    label: 'Signage Poster',
    description: null,
    category: 'Site inspection',
    mandatory: false,
    active: true,
    state: 'pending',
    remark: null,
    verifiedByName: null,
    verifiedAt: null,
  },
  {
    itemId: 'chk-4',
    label: 'Retired Mandatory Rule',
    description: null,
    category: 'Documents',
    mandatory: true,
    active: false,
    state: 'pending',
    remark: null,
    verifiedByName: null,
    verifiedAt: null,
  },
];

test('getSpaceMandatoryProgress ignores inactive items and tracks active mandatory count', () => {
  const draft = buildChecklistDraft(SAMPLE_CHECKLIST);
  assert.deepEqual(getSpaceMandatoryProgress(SAMPLE_CHECKLIST, draft), {
    verifiedMandatory: 1,
    totalMandatory: 2,
    allMandatoryVerified: false,
  });

  draft['chk-2'] = { state: 'verified', remark: '' };
  assert.deepEqual(getSpaceMandatoryProgress(SAMPLE_CHECKLIST, draft), {
    verifiedMandatory: 2,
    totalMandatory: 2,
    allMandatoryVerified: true,
  });
});

test('getChecklistValidationErrors requires non-empty remark <= 300 chars for N/A items', () => {
  const draft = buildChecklistDraft(SAMPLE_CHECKLIST);
  draft['chk-3'] = { state: 'na', remark: '   ' };
  assert.equal(getChecklistValidationErrors(SAMPLE_CHECKLIST, draft).length, 1);

  draft['chk-3'] = { state: 'na', remark: 'Society wall already painted' };
  assert.equal(getChecklistValidationErrors(SAMPLE_CHECKLIST, draft).length, 0);

  draft['chk-3'] = { state: 'na', remark: 'x'.repeat(301) };
  assert.equal(getChecklistValidationErrors(SAMPLE_CHECKLIST, draft).length, 1);
});

test('getChangedChecklistItems emits ONLY active items modified vs server state', () => {
  const draft = buildChecklistDraft(SAMPLE_CHECKLIST);
  // No changes initially
  assert.deepEqual(getChangedChecklistItems(SAMPLE_CHECKLIST, draft), []);

  // Modify chk-2 and chk-3
  draft['chk-2'] = { state: 'verified', remark: ' Verified gate width ' };
  draft['chk-3'] = { state: 'na', remark: 'Not applicable for open plot' };
  // Inactive item chk-4 should be ignored even if touched
  draft['chk-4'] = { state: 'verified', remark: '' };

  assert.deepEqual(getChangedChecklistItems(SAMPLE_CHECKLIST, draft), [
    { itemId: 'chk-2', state: 'verified', remark: 'Verified gate width' },
    { itemId: 'chk-3', state: 'na', remark: 'Not applicable for open plot' },
  ]);
});

test('Role permission helpers match Parking Spaces RBAC rules', () => {
  assert.equal(canEditSpaceVerification('superadmin', 'pending'), true);
  assert.equal(canEditSpaceVerification('admin', 'pending'), true);
  assert.equal(canEditSpaceVerification('fieldofficer', 'pending'), true);
  assert.equal(canEditSpaceVerification('operations', 'pending'), false);
  assert.equal(canEditSpaceVerification('admin', 'live'), false);

  assert.equal(canToggleSpaceAvailability('operations', 'live'), true);
  assert.equal(canToggleSpaceAvailability('fieldofficer', 'disabled'), true);
  assert.equal(canToggleSpaceAvailability('finance', 'live'), false);
  assert.equal(canToggleSpaceAvailability('admin', 'pending'), false);

  assert.equal(canManageChecklistItems('superadmin'), true);
  assert.equal(canManageChecklistItems('admin'), true);
  assert.equal(canManageChecklistItems('operations'), true);
  assert.equal(canManageChecklistItems('fieldofficer'), false);
});

test('formatSpaceErrorMessage maps backend error codes cleanly', () => {
  assert.equal(
    formatSpaceErrorMessage({ response: { status: 404, data: { error: 'SPACE_NOT_FOUND' } } }),
    'This parking space no longer exists'
  );
  assert.equal(
    formatSpaceErrorMessage({ response: { status: 409, data: { error: 'SPACE_NOT_PENDING' } } }),
    'This space is no longer pending review. Refreshing...'
  );
  assert.equal(
    formatSpaceErrorMessage({ response: { status: 409, data: { error: 'SPACE_NOT_APPROVED' } } }),
    'Only approved spaces can be disabled or enabled. Refreshing...'
  );
  assert.equal(
    formatSpaceErrorMessage({ response: { status: 403, data: { error: 'FORBIDDEN_ROLE' } } }, 'list'),
    "You don't have permission to view parking spaces"
  );
  assert.equal(
    formatSpaceErrorMessage({ response: { status: 403, data: { error: 'FORBIDDEN_ROLE' } } }, 'review'),
    "Your role can't do this"
  );
});

test('getDefaultSpaceDetailTab defaults to Verification for pending and Reviews otherwise', () => {
  assert.equal(getDefaultSpaceDetailTab('pending'), 'verification');
  assert.equal(getDefaultSpaceDetailTab(undefined), 'verification');
  assert.equal(getDefaultSpaceDetailTab('live'), 'reviews');
  assert.equal(getDefaultSpaceDetailTab('disabled'), 'reviews');
  assert.equal(getDefaultSpaceDetailTab('rejected'), 'reviews');
});

test('Reviews formatting and bar percentage helpers work for edge cases', () => {
  assert.equal(getReviewerInitial('  aarav Sharma '), 'A');
  assert.equal(getReviewerInitial(''), '?');
  assert.equal(getReviewerInitial(null), '?');

  assert.equal(getRatingBarPercentage(0, 0), 0);
  assert.equal(getRatingBarPercentage(2, 5), 40);
  assert.equal(getRatingBarPercentage(10, 5), 100);

  assert.equal(formatReviewCountLabel(0), '0 reviews');
  assert.equal(formatReviewCountLabel(1), '1 review');
  assert.equal(formatReviewCountLabel(5), '5 reviews');

  // 20:00 UTC on 01 Dec 2026 is 01:30 IST on 02 Dec 2026
  assert.equal(formatSpaceIstDate('2026-12-01T20:00:00Z'), '02 Dec 2026');
});

test('formatSpaceReviewsErrorMessage maps 404, 403, and generic retry messages cleanly', () => {
  assert.equal(
    formatSpaceReviewsErrorMessage({ response: { status: 404, data: { error: 'SPACE_NOT_FOUND' } } }),
    'This parking space no longer exists'
  );
  assert.equal(
    formatSpaceReviewsErrorMessage({ response: { status: 403, data: { error: 'FORBIDDEN_ROLE' } } }),
    "You don't have permission to view reviews"
  );
  assert.equal(
    formatSpaceReviewsErrorMessage({ response: { status: 403, data: { error: 'NOT_AN_ADMIN' } } }),
    "You don't have permission to view reviews"
  );
  assert.equal(
    formatSpaceReviewsErrorMessage({ response: { status: 500, data: { message: 'Internal boom' } } }),
    'Unable to load reviews. Please try again.'
  );
});
