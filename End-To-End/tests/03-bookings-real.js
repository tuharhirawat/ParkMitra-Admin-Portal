async (page) => {
  const assertions = [];
  const anomalies = [];
  const consoleErrors = [];
  const pageErrors = [];
  const requests = [];

  const assert = (name, cond, detail = '') => {
    assertions.push({ name, passed: Boolean(cond), detail });
    if (!cond) throw new Error(`Assertion failed: ${name} (${detail})`);
  };

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!txt.includes('Failed to load resource') && !txt.includes('409') && !txt.includes('404')) {
        consoleErrors.push(txt);
      }
    }
  });

  // Control how Razorpay stub behaves ('success' | 'dismiss' | 'fail')
  let rzpOutcome = 'success';
  await page.route('https://checkout.razorpay.com/v1/checkout.js', async (route) => {
    const js = `
      window.Razorpay = function(opts) {
        this._opts = opts;
        this._events = {};
        this.on = function(evt, cb) { this._events[evt] = cb; };
        this.open = function() {
          var mode = window.__E2E_RZP_OUTCOME__ || 'success';
          setTimeout(function() {
            if (mode === 'success') {
              opts.handler({
                razorpay_order_id: opts.order_id,
                razorpay_payment_id: 'pay_e2e_123456',
                razorpay_signature: 'sig_e2e_abcdef'
              });
            } else if (mode === 'dismiss') {
              opts.modal && opts.modal.ondismiss && opts.modal.ondismiss();
            } else if (mode === 'fail' && this._events['payment.failed']) {
              this._events['payment.failed']({ error: { description: 'Card declined in E2E' } });
            }
          }.bind(this), 50);
        };
      };
    `;
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: js });
  });

  // Future date helper in YYYY-MM-DD (tomorrow)
  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const bookingsDb = [
    {
      id: 'bkg-1111-1111-1111-000000000001',
      bookingReference: 'PM-2026-9801',
      driverName: 'Aarav Sharma',
      driverMobile: '+91 98765 43210',
      driverEmail: 'aarav@gmail.com',
      vehicleNumber: 'KA-01-MJ-5021',
      vehicleType: 'car',
      spaceId: 'spt-01',
      spaceTitle: 'Nexus Mall Basement Park',
      spaceAddress: 'Koramangala 7th Block, Bengaluru',
      city: 'Bengaluru',
      ownerName: 'Sunil Rao',
      ownerMobile: '+91 98450 12345',
      ownerEmail: 'sunil@parkhost.in',
      slotLabel: 'B1-04',
      bookingDate: tomorrowDate,
      startTime: '10:00:00',
      endTime: '12:00:00',
      durationMinutes: 120,
      totalAmount: 190,
      status: 'active',
      createdAt: '2026-12-01T08:00:00Z',
      isCreatedByAdmin: false,
      createdByAdminName: null,
      cancelledAt: null,
      isCancelledByAdmin: false,
      cancelledByAdminName: null,
      cancellationReason: null,
      payments: [
        {
          id: 'pay-01',
          type: 'booking',
          status: 'paid',
          basePrice: 160,
          hostCommission: 24,
          platformFee: 24,
          gst: 6,
          hostPayout: 136,
          totalPayable: 190,
          refundAmount: null,
          createdAt: '2026-12-01T08:00:10Z',
          verifiedAt: '2026-12-01T08:00:15Z',
        },
      ],
    },
    {
      id: 'bkg-1111-1111-1111-000000000002',
      bookingReference: 'PM-2026-9802',
      driverName: 'Neha Sen',
      driverMobile: '+91 98201 11223',
      driverEmail: 'neha@gmail.com',
      vehicleNumber: 'MH-02-CZ-5678',
      vehicleType: 'bike',
      spaceId: 'spt-02',
      spaceTitle: 'BKC Surface Hub',
      spaceAddress: 'G-Block BKC, Mumbai',
      city: 'Mumbai',
      ownerName: 'Deepak Mehta',
      ownerMobile: '+91 98201 44556',
      ownerEmail: 'deepak@bkc.in',
      slotLabel: 'TW-02',
      bookingDate: tomorrowDate,
      startTime: '14:00:00',
      endTime: '16:00:00',
      durationMinutes: 120,
      totalAmount: 95,
      status: 'upcoming',
      createdAt: '2026-12-01T07:00:00Z',
      isCreatedByAdmin: true,
      createdByAdminName: 'Kunal Verma',
      cancelledAt: null,
      isCancelledByAdmin: false,
      cancelledByAdminName: null,
      cancellationReason: null,
      payments: [],
    },
  ];

  let forceCancelConflict = false;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const params = Object.fromEntries(url.searchParams.entries());
    const postBody = req.postData() ? (() => { try { return req.postDataJSON(); } catch { return null; } })() : null;
    requests.push({ method, path, params, postBody });

    const corsHeaders = {
      'Access-Control-Allow-Origin': 'http://localhost:3000',
      'Access-Control-Allow-Credentials': 'true',
      'Content-Type': 'application/json',
    };
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders });

    if (path.endsWith('/AdminAuth/Me')) {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          userId: 'adm-1',
          fullName: 'Kunal Verma',
          email: 'admin@parkmitra.in',
          mobileNumber: '+91 98765 00001',
          role: 'superadmin',
        }),
      });
    }

    // Renamed endpoint: /admin/bookings/booking-cities
    if (path.endsWith('/admin/bookings/booking-cities') && method === 'GET') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ cities: ['Bengaluru', 'Mumbai'] }) });
    }

    // User lookup inside RealNewBookingModal
    if (path.endsWith('/admin/users') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [
            {
              id: 'usr-driver-100',
              name: 'Aarav Driver',
              email: 'aarav.d@gmail.com',
              mobile: '+91 98765 43210',
              role: 'user',
              phoneVerified: true,
              rating: null,
              status: 'active',
              joinedDate: '2026-01-01',
              totalBookings: 5,
              totalSpotsOwned: 0,
            },
          ],
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          summary: { total: 1, active: 1, blocked: 0 },
        }),
      });
    }

    // Available spaces lookup: /admin/bookings/available-spaces
    if (path.endsWith('/admin/bookings/available-spaces') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [
            {
              id: 'spt-01',
              title: 'Nexus Mall Basement Park',
              address: 'Koramangala 7th Block',
              city: 'Bengaluru',
              timezone: 'Asia/Kolkata',
              pricePerHour: 80,
              pricePerDay: 450,
              vehicleTypes: ['car', 'bike'],
            },
          ],
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        }),
      });
    }

    // User vehicles lookup
    if (path.includes('/admin/bookings/users/') && path.endsWith('/vehicles') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify([
          { id: 'veh-busy', vehicleType: 'car', brandModel: 'Busy Sedan', registrationNumber: 'KA-01-XX-0001', isBooked: true },
          { id: 'veh-free', vehicleType: 'car', brandModel: 'Tata Nexon EV', registrationNumber: 'KA-01-MJ-5021', isBooked: false },
        ]),
      });
    }

    // Bookable slots lookup: /admin/bookings/spaces/{spaceId}/bookable-slots
    if (path.includes('/admin/bookings/spaces/') && path.endsWith('/bookable-slots') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify([
          { id: 'slt-01', label: 'B1-05', vehicleType: 'car' },
          { id: 'slt-02', label: 'B1-06', vehicleType: 'car' },
        ]),
      });
    }

    // Price preview
    if (path.endsWith('/admin/bookings/price-preview') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          durationMinutes: 60,
          basePrice: 80,
          serviceFee: 12,
          gst: 2.16,
          hostCommission: 12,
          hostPayout: 68,
          totalPayable: 94.16,
        }),
      });
    }

    // Create booking
    if (path.endsWith('/admin/bookings') && method === 'POST') {
      const seq = 9999 + bookingsDb.length;
      const newId = `bkg-new-${seq}`;
      const refNum = bookingsDb.length === 2 ? 'PM-2026-9999' : `PM-2026-${seq}`;
      bookingsDb.unshift({
        ...bookingsDb[1],
        id: newId,
        bookingReference: refNum,
        driverName: 'Aarav Driver',
        spaceTitle: 'Nexus Mall Basement Park',
        slotLabel: 'B1-05',
        bookingDate: postBody.bookingDate,
        startTime: postBody.startTime,
        endTime: postBody.endTime,
        totalAmount: 94.16,
        status: 'upcoming',
      });
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, bookingId: newId, paymentId: `pay-new-${seq}`, totalPayable: 94.16 }),
      });
    }

    // Payments
    if (path.endsWith('/admin/payments/create-order') && method === 'POST') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, orderId: 'order_e2e_123', keyId: 'rzp_test_e2e', amountInPaise: 9416 }),
      });
    }
    if (path.endsWith('/admin/payments/verify') && method === 'POST') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ success: true, message: 'Verified' }) });
    }
    if (path.endsWith('/admin/payments/mark-abandoned') && method === 'POST') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ success: true }) });
    }
    if (path.endsWith('/admin/payments/mark-failed') && method === 'POST') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ success: true }) });
    }

    // Cancel booking
    const cancelMatch = path.match(/\/admin\/bookings\/([^/]+)\/cancel$/);
    if (cancelMatch && method === 'POST') {
      const targetId = cancelMatch[1];
      if (forceCancelConflict) {
        return route.fulfill({
          status: 409,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            error: 'BOOKING_NOT_CANCELLABLE',
            message: 'Booking has already ended or is already cancelled.',
          }),
        });
      }
      const found = bookingsDb.find((b) => b.id === targetId);
      if (found) {
        found.status = 'cancelled';
        found.cancellationReason = postBody.reason;
        found.cancelledAt = '2026-12-01T12:30:00Z';
        found.isCancelledByAdmin = true;
        found.cancelledByAdminName = 'Kunal Verma';
      }
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          bookingId: targetId,
          status: 'cancelled',
          refundStatus: 'pending_manual_review',
          message: 'Booking cancelled',
        }),
      });
    }

    // List bookings: GET /admin/bookings
    if (path.endsWith('/admin/bookings') && method === 'GET') {
      if ('limit' in params) {
        throw new Error(`Protocol violation: GET /admin/bookings received forbidden limit=${params.limit}`);
      }
      let filtered = [...bookingsDb];
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((b) => b.status === params.status);
      }
      if (params.city) {
        filtered = filtered.filter((b) => b.city === params.city);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter((b) => b.driverName.toLowerCase().includes(q) || b.bookingReference.toLowerCase().includes(q));
      }
      const counts = {
        all: bookingsDb.length,
        upcoming: bookingsDb.filter((b) => b.status === 'upcoming').length,
        active: bookingsDb.filter((b) => b.status === 'active').length,
        completed: bookingsDb.filter((b) => b.status === 'completed').length,
        cancelled: bookingsDb.filter((b) => b.status === 'cancelled').length,
      };
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: filtered,
          page: 1,
          limit: 20,
          total: filtered.length,
          totalPages: 1,
          counts,
        }),
      });
    }

    // Detail booking: GET /admin/bookings/{id}
    const detailMatch = path.match(/\/admin\/bookings\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const found = bookingsDb.find((b) => b.id === detailMatch[1]);
      if (!found) {
        return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'BOOKING_NOT_FOUND' }) });
      }
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(found) });
    }

    return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false }) });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:3000/bookings', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'User Bookings' }).waitFor({ timeout: 10000 });

  // 1. Verify endpoints & no limit param
  assert('Calls GET /admin/bookings without limit', requests.some((r) => r.path.endsWith('/admin/bookings') && !('limit' in r.params)));
  assert('Calls renamed GET /admin/bookings/booking-cities', requests.some((r) => r.path.endsWith('/admin/bookings/booking-cities')));
  await page.getByText('PM-2026-9801').waitFor({ timeout: 10000 });

  // 2. Verify Reschedule is hidden in real mode
  const rescheduleCount = await page.getByRole('button', { name: /Reschedule/i }).count();
  assert('Reschedule button hidden in real mode', rescheduleCount === 0);

  // 3. Test sorting on table header
  const reqBeforeSort = requests.length;
  await page.getByRole('button', { name: /^Driver$/i }).click();
  await page.waitForTimeout(150);
  assert(
    'Clicking Driver column triggers immediate sortBy=driver',
    requests.slice(reqBeforeSort).some((r) => r.path.endsWith('/admin/bookings') && r.params.sortBy === 'driver')
  );

  // 4. Test invalid date range validation prevents request
  const reqBeforeDateErr = requests.length;
  await page.getByLabel('From date').fill('2026-12-20');
  await page.getByLabel('To date').fill('2026-12-10');
  await page.waitForTimeout(550);
  assert(
    'Invalid booking date range (dateFrom > dateTo) prevents API request',
    !requests.slice(reqBeforeDateErr).some((r) => r.path.endsWith('/admin/bookings'))
  );
  await page.getByLabel('From date').fill('');
  await page.getByLabel('To date').fill('');
  await page.waitForTimeout(550);

  // 5. Open detail modal
  await page.getByLabel('View booking PM-2026-9801').click();
  await page.getByText('Koramangala 7th Block, Bengaluru').waitFor({ timeout: 10000 });
  assert('Detail modal fetches GET /admin/bookings/{id}', requests.some((r) => r.path.endsWith('/admin/bookings/bkg-1111-1111-1111-000000000001')));
  await page.getByLabel('Close booking details').click();

  // 6. Test Real New Booking with Razorpay success flow
  await page.evaluate(() => { window.__E2E_RZP_OUTCOME__ = 'success'; });
  await page.getByRole('button', { name: /New Booking/i }).first().click();
  let bookingModal = page.getByRole('dialog');
  const userSearchInput = bookingModal.getByPlaceholder(/Search by name, phone, or email/i);
  await userSearchInput.waitFor({ timeout: 10000 });

  // Verify <3 chars doesn't trigger /admin/users search
  const reqBeforeShortUser = requests.length;
  await userSearchInput.fill('Aa');
  await page.waitForTimeout(450);
  assert(
    'User search under 3 chars does not query /admin/users',
    !requests.slice(reqBeforeShortUser).some((r) => r.path.endsWith('/admin/users'))
  );

  await userSearchInput.fill('Aarav');
  await bookingModal.getByRole('button', { name: /Aarav Driver/i }).click({ timeout: 10000 });

  // Select space from available-spaces dropdown
  const spaceSearchInput = bookingModal.getByPlaceholder(/Search approved parking facilities/i);
  await spaceSearchInput.click();
  await bookingModal.getByRole('button', { name: /Nexus Mall Basement Park/i }).click({ timeout: 10000 });
  assert('Space lookup calls /admin/bookings/available-spaces', requests.some((r) => r.path.endsWith('/admin/bookings/available-spaces')));

  // Set booking date to tomorrow & verify vehicles, slots, price preview
  await bookingModal.locator('#real-booking-date').fill(tomorrowDate);
  await bookingModal.locator('#real-booking-start-time').fill('10:00');
  await page.waitForTimeout(450);

  assert('Vehicles lookup called', requests.some((r) => r.path.includes('/admin/bookings/users/') && r.path.endsWith('/vehicles')));
  await bookingModal.locator('#real-booking-vehicle').selectOption('veh-free');
  await page.waitForTimeout(450);

  assert('Slots lookup calls /bookable-slots', requests.some((r) => r.path.endsWith('/bookable-slots')));
  assert('Price preview calls /price-preview', requests.some((r) => r.path.endsWith('/price-preview')));

  await bookingModal.locator('#real-booking-slot').selectOption('slt-01');
  await bookingModal.getByRole('button', { name: /Pay & book/i }).click();

  await page.getByText('PM-2026-9999').first().waitFor({ timeout: 15000 });
  assert('POST /admin/bookings called', requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/bookings')));
  assert('POST /admin/payments/create-order called', requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/payments/create-order')));
  assert('POST /admin/payments/verify called', requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/payments/verify')));

  // BookingsManager auto-opens the detail modal when confirmedBooking arrives; close it before Step 7
  const postCreateCloseBtn = page.getByLabel('Close booking details');
  if (await postCreateCloseBtn.isVisible().catch(() => false)) {
    await postCreateCloseBtn.click();
    await page.waitForTimeout(150);
  }

  // 7. Test Razorpay dismiss -> mark-abandoned
  await page.evaluate(() => { window.__E2E_RZP_OUTCOME__ = 'dismiss'; });
  await page.getByRole('button', { name: /New Booking/i }).first().click();
  bookingModal = page.getByRole('dialog');
  await bookingModal.getByPlaceholder(/Search by name, phone, or email/i).fill('Aarav');
  await bookingModal.getByRole('button', { name: /Aarav Driver/i }).click({ timeout: 10000 });
  await bookingModal.getByPlaceholder(/Search approved parking facilities/i).click();
  await bookingModal.getByRole('button', { name: /Nexus Mall Basement Park/i }).click({ timeout: 10000 });
  await bookingModal.locator('#real-booking-date').fill(tomorrowDate);
  await bookingModal.locator('#real-booking-start-time').fill('15:00');
  await page.waitForTimeout(450);
  await bookingModal.locator('#real-booking-vehicle').selectOption('veh-free');
  await page.waitForTimeout(450);
  await bookingModal.locator('#real-booking-slot').selectOption('slt-02');
  await bookingModal.getByRole('button', { name: /Pay & book/i }).click();
  await page.waitForTimeout(600);
  assert('Razorpay modal dismiss triggers POST /admin/payments/mark-abandoned', requests.some((r) => r.path.endsWith('/admin/payments/mark-abandoned')));
  await bookingModal.getByLabel('Close modal').click();

  // 8. Test Real Cancel Booking on active booking + 409 conflict
  await page.getByLabel('View booking PM-2026-9801').click();
  await page.getByRole('button', { name: /Cancel booking/i }).click();
  await page.getByText('This vehicle is currently parked.').waitFor({ timeout: 10000 });
  await page.locator('#real-cancel-reason').fill('Driver requested early release due to waterlogging');
  await page.getByRole('button', { name: 'Confirm Cancel' }).click();
  await page.waitForTimeout(400);
  assert(
    'Cancel calls POST /admin/bookings/{id}/cancel',
    requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/bookings/bkg-1111-1111-1111-000000000001/cancel'))
  );

  // Close detail modal if still open, test 409 conflict on upcoming PM-2026-9802
  if (await page.getByLabel('Close booking details').isVisible().catch(() => false)) {
    await page.getByLabel('Close booking details').click();
  }
  forceCancelConflict = true;
  await page.getByLabel('View booking PM-2026-9802').click();
  await page.getByRole('button', { name: /Cancel booking/i }).click();
  await page.locator('#real-cancel-reason').fill('Testing 409 conflict handling path');
  await page.getByRole('button', { name: 'Confirm Cancel' }).click();
  await page.getByText(/already ended or.*cancelled/i).waitFor({ timeout: 10000 });
  assert('409 BOOKING_NOT_CANCELLABLE keeps dialog readable with conflict notice', true);
  await page.getByLabel('Close cancel dialog').click();

  assert('No uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));
  assert('No unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));

  return {
    suite: '03-bookings-real',
    passed: true,
    assertionCount: assertions.length,
    assertions,
    anomalies,
  };
}
