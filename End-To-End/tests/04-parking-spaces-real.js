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

  const checklistMaster = [
    {
      id: 'chk-1',
      label: 'Ownership Proof Verified',
      description: 'Deed or electricity bill matches host name',
      category: 'Documents',
      mandatory: true,
      active: true,
      order: 1,
    },
    {
      id: 'chk-2',
      label: 'Gate Clearance Adequate',
      description: 'Minimum 9ft entrance',
      category: 'Site inspection',
      mandatory: false,
      active: true,
      order: 2,
    },
  ];

  const spacesDb = [
    {
      id: 'spc-pending-1',
      spaceReference: 'SP-100001',
      title: 'Indiranagar Gated Plaza',
      address: '100 Feet Road, Bengaluru',
      city: 'Bengaluru',
      imageUrl: null,
      imageCount: 0,
      hostName: 'Ananya Krishnan',
      hostMobile: '+91 97412 88990',
      carSlots: 8,
      bikeSlots: 12,
      pricePerHour: 50,
      pricePerDay: 300,
      features: ['CCTV', 'Covered'],
      status: 'pending',
      available: true,
      reapplyCount: 0,
      createdAt: '2026-11-28T09:15:00Z',
      reviewedAt: null,
      description: 'Clean covered residential bays',
      lat: 12.9719,
      lng: 77.6412,
      timezone: 'Asia/Kolkata',
      imageUrls: [],
      hostEmail: 'ananya@park.in',
      hostPhoneVerified: true,
      reviewedByName: null,
      rejectionReason: null,
      disabledReason: null,
      disabledAt: null,
      disabledByName: null,
      upcomingBookingsCount: 0,
      checklist: [
        {
          itemId: 'chk-1',
          label: 'Ownership Proof Verified',
          description: 'Deed or electricity bill matches host name',
          category: 'Documents',
          mandatory: true,
          active: true,
          state: 'pending',
          remark: null,
          verifiedByName: null,
          verifiedAt: null,
        },
        {
          itemId: 'chk-2',
          label: 'Gate Clearance Adequate',
          description: 'Minimum 9ft entrance',
          category: 'Site inspection',
          mandatory: false,
          active: true,
          state: 'pending',
          remark: null,
          verifiedByName: null,
          verifiedAt: null,
        },
      ],
    },
    {
      id: 'spc-pending-2',
      spaceReference: 'SP-100002',
      title: 'Gachibowli Open Yard',
      address: 'Telecom Nagar, Hyderabad',
      city: 'Hyderabad',
      imageUrl: null,
      imageCount: 0,
      hostName: 'Karthik Reddy',
      hostMobile: '+91 99890 22334',
      carSlots: 20,
      bikeSlots: 30,
      pricePerHour: 30,
      pricePerDay: 200,
      features: ['24/7 Access'],
      status: 'pending',
      available: true,
      reapplyCount: 1,
      createdAt: '2026-11-27T09:15:00Z',
      reviewedAt: null,
      description: 'Open yard near IT corridor',
      lat: 17.4401,
      lng: 78.3489,
      timezone: 'Asia/Kolkata',
      imageUrls: [],
      hostEmail: 'karthik@park.in',
      hostPhoneVerified: false,
      reviewedByName: null,
      rejectionReason: null,
      disabledReason: null,
      disabledAt: null,
      disabledByName: null,
      upcomingBookingsCount: 0,
      checklist: [
        {
          itemId: 'chk-1',
          label: 'Ownership Proof Verified',
          description: 'Deed or electricity bill matches host name',
          category: 'Documents',
          mandatory: true,
          active: true,
          state: 'pending',
          remark: null,
          verifiedByName: null,
          verifiedAt: null,
        },
      ],
    },
    {
      id: 'spc-live-1',
      spaceReference: 'SP-100003',
      title: 'Nexus Mall Basement Hub',
      address: 'Koramangala, Bengaluru',
      city: 'Bengaluru',
      imageUrl: null,
      imageCount: 0,
      hostName: 'Sunil Rao',
      hostMobile: '+91 98450 12345',
      carSlots: 16,
      bikeSlots: 25,
      pricePerHour: 60,
      pricePerDay: 400,
      features: ['CCTV', 'Guard'],
      status: 'live',
      available: true,
      reapplyCount: 0,
      createdAt: '2026-09-10T09:15:00Z',
      reviewedAt: '2026-09-12T11:00:00Z',
      description: 'Premier mall basement hub',
      lat: 12.9352,
      lng: 77.6245,
      timezone: 'Asia/Kolkata',
      imageUrls: [],
      hostEmail: 'sunil@parkhost.in',
      hostPhoneVerified: true,
      reviewedByName: 'Kunal Verma',
      rejectionReason: null,
      disabledReason: null,
      disabledAt: null,
      disabledByName: null,
      upcomingBookingsCount: 3,
      checklist: [
        {
          itemId: 'chk-1',
          label: 'Ownership Proof Verified',
          description: 'Deed or electricity bill matches host name',
          category: 'Documents',
          mandatory: true,
          active: true,
          state: 'verified',
          remark: null,
          verifiedByName: 'Kunal Verma',
          verifiedAt: '2026-09-12T11:00:00Z',
        },
      ],
    },
  ];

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

    if (path.endsWith('/admin/parking-spaces/filtered-cities') && method === 'GET') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ cities: ['Bengaluru', 'Hyderabad'] }) });
    }

    // List spaces
    if (path.endsWith('/admin/parking-spaces') && method === 'GET') {
      if ('limit' in params) throw new Error(`Protocol violation: GET /admin/parking-spaces received limit=${params.limit}`);
      let filtered = [...spacesDb];
      if (params.status) filtered = filtered.filter((s) => s.status === params.status);
      if (params.city) filtered = filtered.filter((s) => s.city === params.city);
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter((s) => s.title.toLowerCase().includes(q) || s.spaceReference.toLowerCase().includes(q));
      }
      const counts = {
        all: spacesDb.length,
        pending: spacesDb.filter((s) => s.status === 'pending').length,
        live: spacesDb.filter((s) => s.status === 'live').length,
        disabled: spacesDb.filter((s) => s.status === 'disabled').length,
        rejected: spacesDb.filter((s) => s.status === 'rejected').length,
      };
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ data: filtered, counts, page: 1, limit: 20, total: filtered.length, totalPages: 1 }),
      });
    }

    // Checklist management
    if (path.endsWith('/admin/verification-checklist') && method === 'GET') {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(checklistMaster) });
    }
    if (path.endsWith('/admin/verification-checklist/create') && method === 'POST') {
      const created = {
        id: `chk-${checklistMaster.length + 1}`,
        label: postBody.label,
        description: postBody.description || null,
        category: postBody.category,
        mandatory: Boolean(postBody.mandatory),
        active: true,
        order: checklistMaster.length + 1,
      };
      checklistMaster.push(created);
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(created) });
    }
    const chkUpdate = path.match(/\/admin\/verification-checklist\/update\/([^/]+)$/);
    if (chkUpdate && method === 'PATCH') {
      const item = checklistMaster.find((c) => c.id === chkUpdate[1]);
      Object.assign(item, postBody);
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(item) });
    }

    // Reviews endpoint (renamed by user to /admin/reviews/{id})
    const reviewsMatch = path.match(/\/admin\/reviews\/([^/]+)$/);
    if (reviewsMatch && method === 'GET') {
      if ('limit' in params) throw new Error(`Protocol violation: GET /admin/reviews received limit=${params.limit}`);
      const pg = Math.max(1, parseInt(params.page || '1', 10));
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [
            {
              id: `rev-${pg}-1`,
              userId: 'usr-1',
              reviewerName: pg === 1 ? 'Aarav Sharma' : 'Meera Nair',
              bookingId: 'bkg-1',
              rating: 5,
              reviewText: pg === 1 ? 'Smooth entry and great security.' : 'Page 2 review item.',
              createdAt: '2026-12-01T10:00:00Z',
              updatedAt: '2026-12-01T12:00:00Z',
              isEdited: pg === 1,
            },
            {
              id: `rev-${pg}-2`,
              userId: 'usr-2',
              reviewerName: 'Rohan Verma',
              bookingId: null,
              rating: 4,
              reviewText: null,
              createdAt: '2026-11-30T10:00:00Z',
              updatedAt: '2026-11-30T10:00:00Z',
              isEdited: false,
            },
          ],
          page: pg,
          limit: 20,
          total: 22,
          totalPages: 2,
          summary: {
            reviewCount: 22,
            averageRating: 4.5,
            fiveStar: 12,
            fourStar: 10,
            threeStar: 0,
            twoStar: 0,
            oneStar: 0,
            latestReviewAt: '2026-12-01T10:00:00Z',
          },
        }),
      });
    }

    // Space verification PUT
    const verMatch = path.match(/\/admin\/parking-spaces\/([^/]+)\/verification$/);
    if (verMatch && method === 'PUT') {
      const spc = spacesDb.find((s) => s.id === verMatch[1]);
      for (const patchItem of postBody.items || []) {
        const entry = spc.checklist.find((c) => c.itemId === patchItem.itemId);
        if (entry) {
          entry.state = patchItem.state;
          entry.remark = patchItem.remark;
          entry.verifiedByName = 'Kunal Verma';
          entry.verifiedAt = '2026-12-01T12:00:00Z';
        }
      }
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(spc) });
    }

    // Space review POST
    const revActionMatch = path.match(/\/admin\/parking-spaces\/([^/]+)\/review$/);
    if (revActionMatch && method === 'POST') {
      const spc = spacesDb.find((s) => s.id === revActionMatch[1]);
      if (postBody.action === 'approve') {
        spc.status = 'live';
        spc.available = true;
        spc.reviewedAt = '2026-12-01T12:05:00Z';
        spc.reviewedByName = 'Kunal Verma';
      } else if (postBody.action === 'reject') {
        spc.status = 'rejected';
        spc.available = false;
        spc.rejectionReason = postBody.reason;
        spc.reviewedAt = '2026-12-01T12:05:00Z';
        spc.reviewedByName = 'Kunal Verma';
      }
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(spc) });
    }

    // Space availability POST
    const availMatch = path.match(/\/admin\/parking-spaces\/([^/]+)\/availability$/);
    if (availMatch && method === 'POST') {
      const spc = spacesDb.find((s) => s.id === availMatch[1]);
      spc.available = Boolean(postBody.available);
      spc.status = spc.available ? 'live' : 'disabled';
      spc.disabledReason = spc.available ? null : postBody.reason;
      spc.disabledAt = spc.available ? null : '2026-12-01T12:10:00Z';
      spc.disabledByName = spc.available ? null : 'Kunal Verma';
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(spc) });
    }

    // Space detail GET
    const detailMatch = path.match(/\/admin\/parking-spaces\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const spc = spacesDb.find((s) => s.id === detailMatch[1]);
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify(spc) });
    }

    return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false }) });
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:3000/parking-spaces', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Parking Spaces' }).waitFor({ timeout: 10000 });

  // 1. Verify initial requests & Add Space hidden in real mode
  assert('Calls GET /admin/parking-spaces without limit', requests.some((r) => r.path.endsWith('/admin/parking-spaces') && !('limit' in r.params)));
  assert('Calls GET /admin/parking-spaces/filtered-cities', requests.some((r) => r.path.endsWith('/admin/parking-spaces/filtered-cities')));
  const addSpaceCount = await page.getByRole('button', { name: /Add Parking Space/i }).count();
  assert('Add Parking Space button hidden in real mode', addSpaceCount === 0);

  // 2. Open pending space -> Verification tab default, Reviews NOT fetched eagerly
  await page.locator('article').filter({ hasText: 'Indiranagar Gated Plaza' }).getByRole('button', { name: /Review & verify/i }).click();
  await page.getByText('Ownership Proof Verified').waitFor({ timeout: 10000 });
  assert(
    'Reviews endpoint NOT fetched when opening Verification tab',
    !requests.some((r) => r.path.includes('/reviews/'))
  );

  // 3. Click Reviews tab -> lazy fetch hits renamed /admin/reviews/{id}?page=1 (no limit)
  await page.getByRole('tab', { name: /Reviews/i }).click();
  await page.getByText('Aarav Sharma').waitFor({ timeout: 10000 });
  await page.getByText('Edited').waitFor({ timeout: 10000 });
  await page.getByText('No written review').waitFor({ timeout: 10000 });
  assert(
    'Reviews tab hits renamed /admin/reviews/{id} without limit',
    requests.some((r) => r.path.endsWith('/admin/reviews/spc-pending-1') && r.params.page === '1' && !('limit' in r.params))
  );
  // Page 2 of reviews
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByText('Meera Nair').waitFor({ timeout: 10000 });
  assert('Reviews pagination page 2 hits /admin/reviews/spc-pending-1?page=2', requests.some((r) => r.path.endsWith('/admin/reviews/spc-pending-1') && r.params.page === '2'));

  // 4. Switch back to Verification tab -> verify mandatory item, N/A with remark, save, then Approve
  await page.getByRole('tab', { name: /Verification/i }).click();
  // Mark chk-1 Verified
  const verifiedButtons = page.getByRole('button', { name: 'Verified', exact: true });
  await verifiedButtons.first().click();
  // Save checklist
  await page.getByRole('button', { name: /Save progress/i }).click();
  await page.waitForTimeout(300);
  assert('PUT /verification called', requests.some((r) => r.method === 'PUT' && r.path.endsWith('/admin/parking-spaces/spc-pending-1/verification')));

  // Approve space
  await page.getByRole('button', { name: /Approve & Publish Live/i }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: /Approve & Publish Live/i }).click();
  await page.waitForTimeout(350);
  assert(
    'Approve calls POST /review with action=approve',
    requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/parking-spaces/spc-pending-1/review') && r.postBody?.action === 'approve')
  );

  // Close modal if still open
  const closeDialogBtn = page.getByLabel('Close space details');
  if (await closeDialogBtn.isVisible().catch(() => false)) {
    await closeDialogBtn.click();
  }

  // 5. Reject second pending space
  await page.locator('article').filter({ hasText: 'Gachibowli Open Yard' }).getByRole('button', { name: /Review & verify/i }).click();
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  await page.locator('textarea').last().fill('Insufficient boundary lighting and unclear gate access');
  await page.getByRole('button', { name: /Reject space/i }).click();
  await page.waitForTimeout(350);
  assert(
    'Reject calls POST /review with action=reject',
    requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/parking-spaces/spc-pending-2/review') && r.postBody?.action === 'reject')
  );
  if (await page.getByLabel('Close space details').isVisible().catch(() => false)) {
    await page.getByLabel('Close space details').click();
  }

  // 6. Open Live space -> Reviews tab should be default; test Disable availability
  await page.locator('article').filter({ hasText: 'Nexus Mall Basement Hub' }).getByRole('button', { name: /View details/i }).click();
  await page.getByText('4.5').waitFor({ timeout: 10000 });
  assert('Live space defaults to Reviews tab', requests.some((r) => r.path.endsWith('/admin/reviews/spc-live-1')));
  await page.getByLabel('Close space details').click();

  // Disable from card action
  await page.locator('article').filter({ hasText: 'Nexus Mall Basement Hub' }).getByRole('button', { name: 'Disable', exact: true }).click();
  await page.locator('textarea').last().fill('Scheduled basement ceiling maintenance');
  await page.getByRole('button', { name: /Disable space/i }).click();
  await page.waitForTimeout(350);
  assert(
    'Disable calls POST /availability with available=false',
    requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/parking-spaces/spc-live-1/availability') && r.postBody?.available === false)
  );

  // 7. Checklist Manager dialog: GET, create, update
  await page.getByRole('button', { name: /Checklist/i }).click();
  await page.getByText('Ownership Proof Verified').waitFor({ timeout: 10000 });
  await page.locator('#checklist-new-label').fill('Fire Extinguisher Present');
  await page.getByRole('button', { name: /Add item/i }).click();
  await page.waitForTimeout(300);
  assert('Checklist create calls POST /admin/verification-checklist/create', requests.some((r) => r.method === 'POST' && r.path.endsWith('/admin/verification-checklist/create')));
  await page.getByLabel('Close checklist manager').click();

  assert('No uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));
  assert('No unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));

  return {
    suite: '04-parking-spaces-real',
    passed: true,
    assertionCount: assertions.length,
    assertions,
    anomalies,
  };
}
