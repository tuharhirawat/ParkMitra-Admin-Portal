import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBannersQuery,
  buildAdminBannersParams,
  istInputToUtcIso,
  utcIsoToIstInput,
  validateBannerLinkUrl,
  validateHttpsImageUrl,
  validateBannerSchedule,
  validateAdminBannerForm,
  buildBannerUpsertRequest,
  formatBannerErrorMessage,
  LINK_URL_ERROR_MESSAGE,
} from './banners';

test('normalizeBannersQuery trims search, drops empty/all/default values, and omits limit', () => {
  const a = normalizeBannersQuery({
    search: '  Diwali Offer  ',
    status: 'all',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 0,
    limit: 50,
  } as any);

  const b = normalizeBannersQuery({
    search: 'Diwali Offer',
    page: 1,
  });

  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(a, { search: 'Diwali Offer', page: 1 });
  assert.equal('limit' in a, false);
});

test('normalizeBannersQuery preserves valid filters, rejects invalid enums, and keeps non-default sorts', () => {
  const valid = normalizeBannersQuery({
    search: ' /search ',
    status: 'scheduled',
    sortBy: 'order',
    sortOrder: 'asc',
    page: 3,
    limit: 100,
  } as any);

  assert.deepEqual(valid, {
    search: '/search',
    status: 'scheduled',
    sortBy: 'order',
    sortOrder: 'asc',
    page: 3,
  });
  assert.equal('limit' in valid, false);

  const invalid = normalizeBannersQuery({
    status: 'archived',
    sortBy: 'unknownColumn',
    sortOrder: 'sideways',
    page: -4,
  } as any);

  assert.deepEqual(invalid, { page: 1 });
});

test('buildAdminBannersParams resolves canonical defaults and never includes limit', () => {
  const defaultParams = buildAdminBannersParams(normalizeBannersQuery({}));
  assert.deepEqual(defaultParams, {
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });
  assert.equal('limit' in defaultParams, false);

  const fullParams = buildAdminBannersParams(
    normalizeBannersQuery({
      search: 'Monsoon',
      status: 'live',
      sortBy: 'title',
      sortOrder: 'asc',
      page: 2,
    })
  );
  assert.deepEqual(fullParams, {
    search: 'Monsoon',
    status: 'live',
    sortBy: 'title',
    sortOrder: 'asc',
    page: 2,
  });
  assert.equal('limit' in fullParams, false);
});

test('istInputToUtcIso converts IST (UTC+05:30) wall-clock inputs to ISO UTC accurately', () => {
  // 14:30 IST = 09:00 UTC same day
  assert.equal(istInputToUtcIso('2026-12-02T14:30'), '2026-12-02T09:00:00.000Z');

  // Crossing midnight backward: 02:00 IST on Dec 3 = 20:30 UTC on Dec 2
  assert.equal(istInputToUtcIso('2026-12-03T02:00'), '2026-12-02T20:30:00.000Z');

  // Exact midnight IST on Jan 1 = 18:30 UTC on Dec 31 previous year
  assert.equal(istInputToUtcIso('2027-01-01T00:00'), '2026-12-31T18:30:00.000Z');

  // Invalid calendar dates & malformed strings return null
  assert.equal(istInputToUtcIso('2026-02-29T10:00'), null);
  assert.equal(istInputToUtcIso('2026-13-01T10:00'), null);
  assert.equal(istInputToUtcIso('not-a-date'), null);
  assert.equal(istInputToUtcIso(''), null);
});

test('utcIsoToIstInput converts ISO UTC strings to IST datetime-local inputs and round-trips', () => {
  assert.equal(utcIsoToIstInput('2026-12-02T09:00:00.000Z'), '2026-12-02T14:30');
  assert.equal(utcIsoToIstInput('2026-12-02T20:30:00Z'), '2026-12-03T02:00');
  assert.equal(utcIsoToIstInput('2026-12-31T18:30:00'), '2027-01-01T00:00');
  assert.equal(utcIsoToIstInput(null), '');
  assert.equal(utcIsoToIstInput('invalid'), '');

  // Round-trip check across multiple timestamps
  const samples = [
    '2026-03-15T00:00',
    '2026-07-04T05:29',
    '2026-11-12T23:59',
    '2028-02-29T18:45',
  ];
  for (const ist of samples) {
    const utc = istInputToUtcIso(ist);
    assert.ok(utc);
    assert.equal(utcIsoToIstInput(utc), ist);
  }
});

test('validateBannerLinkUrl accepts / paths and https:// URLs while rejecting dangerous schemes and //host', () => {
  assert.equal(validateBannerLinkUrl(''), null);
  assert.equal(validateBannerLinkUrl('   '), null);
  assert.equal(validateBannerLinkUrl('/search'), null);
  assert.equal(validateBannerLinkUrl('/spaces/sp-12?tab=reviews'), null);
  assert.equal(validateBannerLinkUrl('https://dev.parkmitra.co.in/promo'), null);

  assert.equal(validateBannerLinkUrl('javascript:alert(1)'), LINK_URL_ERROR_MESSAGE);
  assert.equal(validateBannerLinkUrl('http://parkmitra.co.in/promo'), LINK_URL_ERROR_MESSAGE);
  assert.equal(validateBannerLinkUrl('//evil.example.com/phish'), LINK_URL_ERROR_MESSAGE);
  assert.equal(validateBannerLinkUrl('/\\evil.example.com'), LINK_URL_ERROR_MESSAGE);
  assert.equal(validateBannerLinkUrl('data:text/html,hi'), LINK_URL_ERROR_MESSAGE);
  assert.equal(validateBannerLinkUrl('parkmitra.co.in/promo'), LINK_URL_ERROR_MESSAGE);
});

test('validateHttpsImageUrl enforces non-empty https:// image URLs', () => {
  assert.equal(validateHttpsImageUrl('https://cdn.parkmitra.co.in/banners/hero.jpg'), null);
  assert.notEqual(validateHttpsImageUrl(''), null);
  assert.notEqual(validateHttpsImageUrl('http://cdn.parkmitra.co.in/banners/hero.jpg'), null);
  assert.notEqual(validateHttpsImageUrl('/assets/banner.jpg'), null);
});

test('validateBannerSchedule checks future End time and End > Start in IST', () => {
  const nowMs = Date.parse('2026-12-02T10:00:00.000Z'); // 15:30 IST on Dec 2

  const missingEnd = validateBannerSchedule('', '', nowMs);
  assert.ok(missingEnd.endError);

  const pastEnd = validateBannerSchedule('', '2026-12-02T15:00', nowMs);
  assert.ok(pastEnd.endError);

  const endBeforeStart = validateBannerSchedule('2026-12-05T10:00', '2026-12-04T10:00', nowMs);
  assert.ok(endBeforeStart.endError);

  const validNoStart = validateBannerSchedule('', '2026-12-10T23:59', nowMs);
  assert.equal(validNoStart.startError, null);
  assert.equal(validNoStart.endError, null);
  assert.equal(validNoStart.startUtcIso, undefined);
  assert.equal(validNoStart.endUtcIso, '2026-12-10T18:29:00.000Z');
});

test('buildBannerUpsertRequest omits startDate when blank and nulls image/alt for maintenance', () => {
  const maintenanceBody = buildBannerUpsertRequest({
    bannerType: 'maintenance',
    title: 'Scheduled toll payment maintenance window tonight',
    imageUrl: 'https://cdn.parkmitra.co.in/ignored.jpg',
    altText: 'Ignored alt text',
    linkUrl: '   ',
    displayOrder: 2,
    startDate: '',
    endDate: '2026-12-10T23:59',
    isActive: true,
  });

  assert.equal('startDate' in maintenanceBody, false);
  assert.equal(maintenanceBody.imageUrl, null);
  assert.equal(maintenanceBody.altText, null);
  assert.equal(maintenanceBody.linkUrl, null);
  assert.equal(maintenanceBody.endDate, '2026-12-10T18:29:00.000Z');

  const offerErrors = validateAdminBannerForm(
    {
      bannerType: 'offer',
      title: 'Hi',
      imageUrl: 'http://bad.example/img.png',
      altText: 'No',
      linkUrl: 'javascript:void(0)',
      displayOrder: 10000,
      startDate: '',
      endDate: '',
      isActive: true,
    },
    Date.parse('2026-12-02T10:00:00.000Z')
  );

  assert.ok(offerErrors.title);
  assert.ok(offerErrors.imageUrl);
  assert.ok(offerErrors.altText);
  assert.ok(offerErrors.linkUrl);
  assert.ok(offerErrors.displayOrder);
  assert.ok(offerErrors.endDate);
});

test('formatBannerErrorMessage maps 404, 409, 403, and 400 error codes accurately', () => {
  assert.equal(
    formatBannerErrorMessage({ response: { status: 404, data: { error: 'BANNER_NOT_FOUND' } } }),
    'This banner no longer exists'
  );
  assert.equal(
    formatBannerErrorMessage({ response: { status: 409, data: { error: 'BANNER_EXPIRED' } } }),
    "This banner has expired and can't be changed. Use Duplicate to create a new one."
  );
  assert.equal(
    formatBannerErrorMessage({ response: { status: 403, data: { error: 'FORBIDDEN_ROLE' } } }),
    "You don't have permission to manage banners"
  );
  assert.equal(
    formatBannerErrorMessage({
      response: { status: 400, data: { error: 'INVALID_INPUT', message: 'End date must be in the future' } },
    }),
    'End date must be in the future'
  );
});
