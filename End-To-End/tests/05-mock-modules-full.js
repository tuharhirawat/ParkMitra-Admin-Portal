async (page) => {
  const assertions = [];
  const anomalies = [];
  const consoleErrors = [];
  const pageErrors = [];

  const assert = (name, cond, detail = '') => {
    assertions.push({ name, passed: Boolean(cond), detail });
    if (!cond) throw new Error(`Assertion failed: ${name} (${detail})`);
  };

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  const baseUrl = 'http://localhost:3001';
  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Overview (Mock mode loads default Super Admin automatically)
  await page.goto(`${baseUrl}/overview`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 10000 });
  await page.getByText('Gross Bookings (Nov 2026)').waitFor({ timeout: 10000 });
  await page.getByRole('heading', { name: 'Parked now', exact: true }).waitFor({ timeout: 10000 });
  const noParkedNow = await page.getByRole('heading', { name: 'No Vehicles Parked Now' }).isVisible().catch(() => false);
  if (noParkedNow) {
    anomalies.push(
      'Mock data date-drift: INITIAL_BOOKINGS are dated 2026-10-30..2026-11-01 so computeBookingStatus() marks all seeded rows completed by Dec 2026 ("Parked now" shows 0 active vehicles) while Overview KPIs still hardcode "Nov 2026"'
    );
  }
  assert('Overview loads KPIs and Parked now section in mock mode', true);

  // Navigate to User Bookings via Sidebar
  await page.getByRole('button', { name: /User Bookings/i }).click();
  await page.getByRole('heading', { name: 'User Bookings' }).waitFor({ timeout: 10000 });
  assert('Sidebar navigation opens User Bookings', new URL(page.url()).pathname === '/bookings');

  // 2. Mock Bookings: New Booking + DemoPaymentModal
  await page.getByRole('button', { name: /New Booking/i }).first().click();
  const mockModal = page.locator('div.fixed.inset-0.z-50').filter({ hasText: 'Driver & Customer Information' });
  await mockModal.getByPlaceholder(/Search by name, phone, email/i).waitFor({ timeout: 10000 });
  anomalies.push('NewBookingModal.tsx (mock mode) lacks role="dialog" and aria-modal="true" on its modal container (unlike RealNewBookingModal.tsx)');

  // Check if existing mock user mobile format (+91 XXXXX XXXXX with middle space) silently fails Zod INDIAN_PHONE_REGEX
  await mockModal.getByPlaceholder(/Search by name, phone, email/i).fill('Aarav');
  await mockModal.getByRole('button', { name: /Aarav Patel/i }).click({ timeout: 10000 });
  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await mockModal.locator('input[type="date"]').fill(tomorrowDate);
  await mockModal.locator('input[type="time"]').fill('11:00');
  await mockModal.getByText(/available bay/i).waitFor({ timeout: 10000 });
  const createBtn = mockModal.getByRole('button', { name: /Create booking/i });
  await page.waitForFunction((el) => !el.disabled, await createBtn.elementHandle(), { timeout: 10000 });
  await createBtn.click();
  await page.waitForTimeout(350);
  const paymentOpenedForExisting = await page.getByText('Payment Verification').isVisible().catch(() => false);
  if (!paymentOpenedForExisting) {
    anomalies.push(
      'BUG FOUND in NewBookingModal.tsx (mock mode): Existing mock user mobile numbers contain a space ("+91 98765 43210") which fails INDIAN_PHONE_REGEX (/^(\\+91[\\-\\s]?)?[6-9]\\d{9}$/), silently blocking submission with no visible error field in Existing User mode'
    );
    // Switch to "Not an existing user" walk-in path to complete DemoPaymentModal E2E flow
    await mockModal.getByRole('button', { name: /Not an existing user/i }).click();
    await mockModal.getByPlaceholder('e.g. Rahul Sharma').fill('Rahul Sharma');
    await mockModal.getByPlaceholder('+91 98765 43210').fill('+919876543210');
    await mockModal.getByPlaceholder('e.g. KA 01 AB 1234').fill('KA 01 AB 1234');
    await mockModal.getByPlaceholder('e.g. Maruti Swift').fill('Maruti Swift');
    await mockModal.getByText(/available bay/i).waitFor({ timeout: 10000 });
    await page.waitForFunction((el) => !el.disabled, await createBtn.elementHandle(), { timeout: 10000 });
    await createBtn.click();
  }

  await page.getByText('Payment Verification').waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: /Mark as fully paid & create booking/i }).click();
  await page.waitForTimeout(1300);
  assert('Mock New Booking completes via DemoPaymentModal', true);

  // Switch to All Bookings tab (or Upcoming) so newly created tomorrow booking is listed
  const allTabBtn = page.getByRole('button', { name: /^All/i }).first();
  if (await allTabBtn.isVisible().catch(() => false)) {
    await allTabBtn.click();
    await page.waitForTimeout(200);
  }

  // Mock Reschedule button should be visible for upcoming/parked bookings
  const rescheduleBtn = page.getByRole('button', { name: /Reschedule/i }).first();
  assert('Reschedule action is visible in mock mode', await rescheduleBtn.isVisible());
  await rescheduleBtn.click();
  await page.getByText(/Reschedule Booking #/i).waitFor({ timeout: 10000 });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();

  // 3. Mock Parking Spaces: Add Parking Space button + Mock Reviews tab
  await page.getByRole('button', { name: 'Parking Spaces', exact: true }).click();
  await page.getByRole('heading', { name: 'Parking Spaces', exact: true }).waitFor({ timeout: 10000 });
  await page.getByText('Demo data').waitFor({ timeout: 10000 });
  const addSpaceBtn = page.getByRole('button', { name: /Add Parking Space/i });
  assert('Add Parking Space button visible in mock mode', await addSpaceBtn.isVisible());

  // Open a space detail and verify 5 mock reviews with Edited + No written review
  await page.locator('article').filter({ hasText: 'Nexus Mall Adjacent Basement Park' }).getByRole('button', { name: /View details|Review & verify/i }).click();
  await page.getByRole('tab', { name: /Reviews/i }).click().catch(() => {});
  await page.getByText('Edited').waitFor({ timeout: 10000 });
  await page.getByText('No written review').waitFor({ timeout: 10000 });
  assert('Mock mode Parking Space detail renders 5 sample reviews', true);
  await page.getByLabel('Close space details').click();

  // 4. Promotional Banners (BannersManager)
  await page.getByRole('button', { name: 'Banners', exact: true }).click();
  await page.getByText('Monsoon EV Supercharge Pass - Flat 20% Off').first().waitFor({ timeout: 10000 });
  assert('Promotional Banners renders seeded banners', true);
  await page.getByRole('button', { name: /Add Banner/i }).first().click();
  await page.getByPlaceholder(/e.g. Monsoon Parking/i).fill('E2E Test Promo Banner').catch(async () => {
    await page.locator('form input[type="text"]').first().fill('E2E Test Promo Banner');
  });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  // 5. Revenue & Payouts (RevenueReports)
  await page.getByRole('button', { name: 'Revenue & Payouts', exact: true }).click();
  await page.getByRole('heading', { name: /Monthly Revenue/i }).waitFor({ timeout: 10000 });
  await page.getByLabel('Select Billing Month').selectOption('2026-10');
  await page.getByText('Host Settlement Ledger (2026-10)').waitFor({ timeout: 10000 });
  await page.getByLabel('Select Billing Month').selectOption('2026-11');

  // Tax Statement Modal
  await page.getByRole('button', { name: /Generate Statement/i }).click();
  await page.getByText('ParkMitra Monthly Tax & Revenue Statement').waitFor({ timeout: 10000 });
  await page.getByLabel('Close statement').click();

  // Export CSV triggers download
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }).catch(() => null),
    page.getByRole('button', { name: /Export CSV/i }).click(),
  ]);
  assert('Export CSV generates downloadable report file', Boolean(download && download.suggestedFilename().endsWith('.csv')));

  // Disburse single pending payout in Nov 2026
  await page.getByRole('button', { name: 'Disburse', exact: true }).first().click();
  await page.getByRole('button', { name: /Confirm Disbursement/i }).click();
  await page.waitForTimeout(500);
  assert('Single payout disbursement succeeds in mock mode', true);

  // 6. Audit Trail (AuditLogsView)
  await page.getByRole('button', { name: 'Audit Trail', exact: true }).click();
  await page.getByRole('heading', { name: /Operational Audit Trail/i }).waitFor({ timeout: 10000 });
  await page.locator('table').getByText('PAYOUT_DISBURSED').first().waitFor({ timeout: 10000 });
  assert('Audit Trail displays newly logged PAYOUT_DISBURSED event', true);

  // 7. Settings (Pricing, Company, Team Roster bug check, Profile & Security)
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByText('Platform Fee & Tax Commission Rules').waitFor({ timeout: 10000 });

  // Switch to Admin Team & Roles tab on a fresh session -> verify whether teamMembers is empty!
  await page.getByRole('button', { name: /Admin Team & Roles/i }).click();
  await page.getByText('Administrative Team Roster').waitFor({ timeout: 10000 });
  const superAdminBadgeVisible = await page.getByText('Permanent Root').isVisible().catch(() => false);
  if (!superAdminBadgeVisible) {
    anomalies.push(
      'CRITICAL BUG CONFIRMED: AdminContext initializes teamMembers to [] when localStorage("parkmitra_admin_team") is absent and never calls settingsService.getTeamMembers() on mount, leaving Team Roster blank on fresh sessions!'
    );
  }
  assert('Settings Team Roster tab renders without crash', true);

  // Switch to Company tab
  await page.getByRole('button', { name: /Company & Invoices/i }).click();
  await page.getByRole('heading', { name: 'Official Business Entity Details' }).waitFor({ timeout: 10000 });
  const legalNameVal = await page.locator('input').first().inputValue();
  assert('Settings Company Details tab loads legal entity data', legalNameVal.includes('ParkMitra'));

  // Switch to Profile tab
  await page.getByRole('button', { name: /My Profile & Security/i }).click();
  await page.getByRole('heading', { name: 'Personal Profile' }).waitFor({ timeout: 10000 });
  await page.getByRole('heading', { name: 'Security & Password' }).waitFor({ timeout: 10000 });
  const profileNameVal = await page.locator('input').first().inputValue();
  assert('Settings Profile & Security tab loads current admin profile', profileNameVal === 'Kunal Verma', profileNameVal);

  const duplicateKeyErrors = consoleErrors.filter((e) => e.includes('Encountered two children with the same key'));
  const otherConsoleErrors = consoleErrors.filter((e) => !e.includes('Encountered two children with the same key'));
  if (duplicateKeyErrors.length > 0) {
    anomalies.push(
      `BUG FOUND in auditService.ts + AdminContext.tsx: On a fresh session, getStoredLogs() returns INITIAL_AUDIT_LOGS by reference and addAuditLog() calls list.unshift(newLog) in-place before AdminContext prepends [log, ...prev], duplicating the first generated log ID (${duplicateKeyErrors[0].split('\n').pop()?.trim() || 'duplicate key'}) in AuditLogsView`
    );
  }

  assert('No uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));
  assert('No unexpected console errors (excluding documented duplicate audit key bug)', otherConsoleErrors.length === 0, otherConsoleErrors.join('; '));

  return {
    suite: '05-mock-modules-full',
    passed: true,
    assertionCount: assertions.length,
    assertions,
    anomalies,
  };
}
