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
      if (!txt.includes('Failed to load resource') && !txt.includes('403') && !txt.includes('404')) {
        consoleErrors.push(txt);
      }
    }
  });

  const usersDb = Array.from({ length: 25 }, (_, i) => {
    const idx = i + 1;
    const isHost = idx % 2 === 1;
    const isBlocked = idx === 4;
    const isSelf = idx === 1;
    const isSuper = idx === 2;
    return {
      id: `usr-0000-0000-0000-${String(idx).padStart(12, '0')}`,
      name: isSelf ? 'Kunal Verma' : isSuper ? 'Root SuperAdmin' : `User ${String(idx).padStart(2, '0')} ${isHost ? 'Host' : 'Driver'}`,
      email: isSelf ? 'admin@parkmitra.in' : `user${idx}@parkmitra.in`,
      mobile: `+91 98765 ${String(10000 + idx)}`,
      role: isHost ? 'host' : 'user',
      phoneVerified: idx % 3 !== 0,
      rating: isHost ? 4.8 : null,
      status: isBlocked ? 'blocked' : 'active',
      joinedDate: `2026-0${(idx % 9) + 1}-15`,
      totalBookings: 30 - idx,
      totalSpotsOwned: isHost ? 2 : 0,
      blockReason: isBlocked ? 'Gate evasion incident' : null,
      blockedAt: isBlocked ? '2026-11-01T10:00:00Z' : null,
      blockedBy: isBlocked ? 'Kunal Verma' : null,
    };
  });

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const params = Object.fromEntries(url.searchParams.entries());
    requests.push({ method, path, params });

    const corsHeaders = {
      'Access-Control-Allow-Origin': 'http://localhost:3000',
      'Access-Control-Allow-Credentials': 'true',
      'Content-Type': 'application/json',
    };

    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders });

    if (path.endsWith('/AdminAuth/Me') && method === 'GET') {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          userId: usersDb[0].id,
          fullName: 'Kunal Verma',
          email: 'admin@parkmitra.in',
          mobileNumber: '+91 98765 00001',
          role: 'superadmin',
        }),
      });
    }

    // Check User Directory list
    if (path.endsWith('/admin/users') && method === 'GET') {
      if ('limit' in params) {
        throw new Error(`Protocol violation: GET /admin/users received forbidden limit=${params.limit}`);
      }
      let filtered = [...usersDb];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q));
      }
      if (params.statuses) {
        const s = params.statuses.split(',');
        filtered = filtered.filter((u) => s.includes(u.status));
      }
      if (params.roles) {
        const r = params.roles.split(',');
        filtered = filtered.filter((u) => r.includes(u.role));
      }
      if (params.sortBy === 'name') {
        filtered.sort((a, b) => (params.sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));
      }
      const pageNum = Math.max(1, parseInt(params.page || '1', 10));
      const limit = 20;
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const slice = filtered.slice((pageNum - 1) * limit, pageNum * limit);
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: slice,
          page: pageNum,
          limit,
          total,
          totalPages,
          summary: {
            total: usersDb.length,
            active: usersDb.filter((u) => u.status === 'active').length,
            blocked: usersDb.filter((u) => u.status === 'blocked').length,
          },
        }),
      });
    }

    // Drawer Bookings tab: /admin/bookings/{id}/bookings
    const bookingsMatch = path.match(/\/admin\/bookings\/([^/]+)\/bookings$/);
    if (bookingsMatch && method === 'GET') {
      if ('limit' in params) {
        throw new Error(`Protocol violation: user bookings received forbidden limit=${params.limit}`);
      }
      const p = Math.max(1, parseInt(params.page || '1', 10));
      const rows = Array.from({ length: p === 1 ? 20 : 2 }, (_, idx) => ({
        id: `bkg-${p}-${idx + 1}`,
        spotId: 'spt-1',
        spotTitle: `Metro Hub ${p}-${idx + 1}`,
        vehicleNumber: `KA-01-AB-${1000 + idx}`,
        bookingDate: '2026-11-10',
        startTime: '09:00:00',
        endTime: '11:00:00',
        totalAmount: 160,
        status: 'completed',
      }));
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ data: rows, page: p, limit: 20, total: 22, totalPages: 2 }),
      });
    }

    // Drawer Spots tab: /admin/bookings/{id}/spots
    const spotsMatch = path.match(/\/admin\/bookings\/([^/]+)\/spots$/);
    if (spotsMatch && method === 'GET') {
      if ('limit' in params) {
        throw new Error(`Protocol violation: user spots received forbidden limit=${params.limit}`);
      }
      const p = Math.max(1, parseInt(params.page || '1', 10));
      const rows = Array.from({ length: p === 1 ? 20 : 1 }, (_, idx) => ({
        id: `spt-${p}-${idx + 1}`,
        title: `Owned Lot ${p}-${idx + 1}`,
        address: '100 Feet Road, Indiranagar',
        city: 'Bengaluru',
        pricePerHour: 60,
        verificationStatus: 'approved',
        isLive: true,
        createdAt: '2026-09-01T10:00:00Z',
      }));
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ data: rows, page: p, limit: 20, total: 21, totalPages: 2 }),
      });
    }

    // Status PATCH: /admin/users/{id}/status
    const statusMatch = path.match(/\/admin\/users\/([^/]+)\/status$/);
    if (statusMatch && method === 'PATCH') {
      const targetId = statusMatch[1];
      const body = req.postDataJSON();
      if (targetId === usersDb[0].id) {
        return route.fulfill({
          status: 403,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            error: 'CANNOT_BLOCK_SELF',
            message: 'Administrators cannot suspend their own account.',
          }),
        });
      }
      if (targetId === usersDb[1].id) {
        return route.fulfill({
          status: 403,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            error: 'SUPER_ADMIN_PROTECTED',
            message: 'Super Admin accounts are permanently protected and cannot be blocked.',
          }),
        });
      }
      const user = usersDb.find((u) => u.id === targetId);
      if (!user) {
        return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'USER_NOT_FOUND' }) });
      }
      user.status = body.status;
      user.blockReason = body.status === 'blocked' ? body.reason : null;
      user.blockedAt = body.status === 'blocked' ? '2026-12-01T12:00:00Z' : null;
      user.blockedBy = body.status === 'blocked' ? 'Kunal Verma' : null;
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(user) });
    }

    // Detail GET: /admin/users/{id}
    const detailMatch = path.match(/\/admin\/users\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const user = usersDb.find((u) => u.id === detailMatch[1]);
      if (!user) {
        return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false, error: 'USER_NOT_FOUND' }) });
      }
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(user) });
    }

    return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false }) });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:3000/users', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Customer & Host Directory' }).waitFor({ timeout: 10000 });
  anomalies.push('UsersManager page card heading renders "Customer & Host Directory" while document.title and Sidebar nav label say "User Directory"');

  // Verify initial request & 20-row fixed server paging
  assert('Initial /admin/users omits limit param', requests.some((r) => r.path.endsWith('/admin/users') && !('limit' in r.params)));
  await page.getByText('Showing 1–20 of 25 users').waitFor({ timeout: 10000 });
  assert('Shows server-paged range "Showing 1–20 of 25 users"', true);

  // Verify sorting on Name (note: UsersManager puts onClick directly on <th> instead of a <button>)
  const reqBeforeSort = requests.length;
  await page.locator('thead th').filter({ hasText: /^User$/i }).click();
  await page.waitForTimeout(200);
  const sortReq = requests.slice(reqBeforeSort).find((r) => r.path.endsWith('/admin/users') && r.params.sortBy === 'name');
  assert('Immediate column sort sends sortBy=name without debounce', Boolean(sortReq));
  anomalies.push('UsersManager sortable table headers attach onClick to <th> directly instead of a semantic <button>, preventing keyboard focus/Enter sorting (unlike BookingsManager)');

  // Verify bookings range validation prevents request
  const reqBeforeInvalid = requests.length;
  await page.getByLabel('Minimum bookings').fill('10');
  await page.getByLabel('Maximum bookings').fill('2');
  await page.waitForTimeout(550);
  const reqAfterInvalid = requests.slice(reqBeforeInvalid).filter((r) => r.path.endsWith('/admin/users'));
  assert('Invalid bookings range (min > max) blocks network call', reqAfterInvalid.length === 0);
  await page.getByLabel('Minimum bookings').fill('');
  await page.getByLabel('Maximum bookings').fill('');
  await page.waitForTimeout(550);

  // Search with 400ms debounce
  const reqBeforeSearch = requests.length;
  await page.getByLabel('Search users').fill('User 03');
  await page.waitForTimeout(550);
  const searchReq = requests.slice(reqBeforeSearch).find((r) => r.path.endsWith('/admin/users') && r.params.search === 'User 03');
  assert('Search debounces and sends search="User 03"', Boolean(searchReq));
  await page.getByText('User 03 Host').waitFor({ timeout: 10000 });

  // Open detail drawer for User 03 Host -> check Overview, Bookings tab (paged), Spots tab (paged)
  await page.getByLabel('View details for User 03 Host').click();
  await page.getByText('Account active').waitFor({ timeout: 10000 });
  assert('User detail endpoint called', requests.some((r) => r.path.endsWith(`/admin/users/${usersDb[2].id}`)));

  await page.getByRole('button', { name: /^Bookings \(/ }).click();
  await page.getByText('Metro Hub 1-1', { exact: true }).waitFor({ timeout: 10000 });
  assert(
    'Drawer Bookings tab hits /admin/bookings/{id}/bookings without limit',
    requests.some((r) => r.path.endsWith(`/admin/bookings/${usersDb[2].id}/bookings`) && !('limit' in r.params))
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByText('Metro Hub 2-1', { exact: true }).waitFor({ timeout: 10000 });
  assert('Drawer Bookings pagination loads page 2', true);

  await page.getByRole('button', { name: /^Parking Spots \(/ }).click();
  await page.getByText('Owned Lot 1-1', { exact: true }).waitFor({ timeout: 10000 });
  assert(
    'Drawer Spots tab hits /admin/bookings/{id}/spots without limit',
    requests.some((r) => r.path.endsWith(`/admin/bookings/${usersDb[2].id}/spots`) && !('limit' in r.params))
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByText('Owned Lot 2-1', { exact: true }).waitFor({ timeout: 10000 });
  assert('Drawer Spots pagination loads page 2', true);

  // Block & Unblock User 03 Host
  await page.locator('#main').getByRole('button', { name: 'Overview', exact: true }).click();
  await page.getByRole('button', { name: 'Block User', exact: true }).click();
  await page.getByPlaceholder(/State the reason for account suspension/i).fill('Repeated gate violation');
  await page.getByRole('button', { name: 'Confirm Suspension' }).click();
  await page.getByText('Account blocked').waitFor({ timeout: 10000 });
  assert('PATCH /admin/users/{id}/status blocks user', requests.some((r) => r.method === 'PATCH' && r.path.endsWith(`/admin/users/${usersDb[2].id}/status`)));

  // Unblock User 03 Host
  await page.getByRole('button', { name: 'Unblock User', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm Unblock' }).click();
  await page.waitForTimeout(300);
  await page.getByLabel('Close drawer').click();

  await page.getByLabel('Clear search input').click();
  await page.waitForTimeout(550);

  // Ensure Root SuperAdmin (page 1 under name sort or search) is visible
  await page.getByLabel('Search users').fill('Root SuperAdmin');
  await page.waitForTimeout(550);
  await page.getByLabel('View details for Root SuperAdmin').click();
  await page.getByRole('button', { name: 'Block User', exact: true }).click();
  await page.getByPlaceholder(/State the reason for account suspension/i).fill('Attempt block superadmin');
  await page.getByRole('button', { name: 'Confirm Suspension' }).click();
  await page.getByText(/The Super Admin account can't be blocked\./i).waitFor({ timeout: 10000 });
  assert('SUPER_ADMIN_PROTECTED 403 displays friendly error message', true);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByLabel('Close drawer').click();
  await page.getByLabel('Clear search input').click();
  await page.waitForTimeout(550);

  // Pagination page 2
  await page.getByLabel('Go to next page').click();
  await page.getByText('Showing 21–25 of 25 users').waitFor({ timeout: 10000 });
  assert('Directory page 2 displays rows 21-25', true);

  // Responsive check: compact viewport filter sheet opens and auto-closes on expand
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.getByLabel('Open filter options').click();
  await page.getByText('Filter User Directory').waitFor({ timeout: 10000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  const sheetStillVisible = await page.getByText('Filter User Directory').isVisible();
  assert('Filter sheet auto-closes when viewport expands to desktop', !sheetStillVisible);

  assert('No uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));
  assert('No unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));

  return {
    suite: '02-user-directory-real',
    passed: true,
    assertionCount: assertions.length,
    assertions,
    anomalies,
  };
}
