async (page) => {
  const assertions = [];
  const anomalies = [];
  const consoleErrors = [];
  const pageErrors = [];
  const apiCalls = [];

  const assert = (name, cond, detail = '') => {
    assertions.push({ name, passed: Boolean(cond), detail });
    if (!cond) throw new Error(`Assertion failed: ${name} (${detail})`);
  };

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!txt.includes('Failed to load resource')) {
        consoleErrors.push(txt);
      }
    }
  });

  let meMode = 'unauth'; // 'unauth' | 'superadmin' | 'nonadmin' | 'nullrole'
  let allow401Trigger = false;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    apiCalls.push({ method, path, search: url.search });

    const corsHeaders = {
      'Access-Control-Allow-Origin': 'http://localhost:3000',
      'Access-Control-Allow-Credentials': 'true',
      'Content-Type': 'application/json',
    };

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders });
    }

    if (path.endsWith('/AdminAuth/Me') && method === 'GET') {
      if (meMode === 'unauth') {
        return route.fulfill({ status: 401, headers: corsHeaders, body: '' });
      }
      if (meMode === 'nonadmin') {
        return route.fulfill({
          status: 403,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            error: 'NOT_AN_ADMIN',
            message: 'Account is not active or has no administrative role assigned.',
          }),
        });
      }
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          userId: 'adm-super-01',
          fullName: 'Kunal Verma',
          email: 'admin@parkmitra.in',
          mobileNumber: '+91 98765 00001',
          role: meMode === 'nullrole' ? null : 'superadmin',
        }),
      });
    }

    if (path.endsWith('/AdminAuth/Login') && method === 'POST') {
      const body = req.postDataJSON();
      if (body.password === 'wrong') {
        return route.fulfill({
          status: 400,
          headers: corsHeaders,
          body: JSON.stringify({ success: false, message: 'Invalid email or password.' }),
        });
      }
      if (body.email === 'driver@parkmitra.in') {
        meMode = 'nullrole';
        return route.fulfill({
          status: 200,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            message: 'Signed in successfully',
            admin: {
              userId: 'usr-driver-01',
              fullName: 'Regular Driver',
              email: 'driver@parkmitra.in',
              mobileNumber: '+91 90000 11111',
              role: null,
            },
          }),
        });
      }
      meMode = 'superadmin';
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          message: 'Signed in successfully',
          admin: {
            userId: 'adm-super-01',
            fullName: 'Kunal Verma',
            email: body.email,
            mobileNumber: '+91 98765 00001',
            role: 'superadmin',
          },
        }),
      });
    }

    if (path.endsWith('/AdminAuth/Logout') && method === 'POST') {
      meMode = 'unauth';
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, message: 'Logged out successfully' }),
      });
    }

    if (path.endsWith('/admin/users') && method === 'GET') {
      if (allow401Trigger) {
        meMode = 'unauth';
        return route.fulfill({ status: 401, headers: corsHeaders, body: '' });
      }
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [],
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 1,
          summary: { total: 0, active: 0, blocked: 0 },
        }),
      });
    }

    if (path.endsWith('/admin/bookings/booking-cities')) {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ cities: [] }) });
    }
    if (path.endsWith('/admin/bookings')) {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [],
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 1,
          counts: { all: 0, upcoming: 0, active: 0, completed: 0, cancelled: 0 },
        }),
      });
    }
    if (path.endsWith('/admin/parking-spaces/filtered-cities')) {
      return route.fulfill({ status: 200, headers: corsHeaders, body: JSON.stringify({ cities: [] }) });
    }
    if (path.endsWith('/admin/parking-spaces')) {
      return route.fulfill({
        status: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          data: [],
          counts: { all: 0, pending: 0, live: 0, disabled: 0, rejected: 0 },
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 1,
        }),
      });
    }

    return route.fulfill({ status: 404, headers: corsHeaders, body: JSON.stringify({ success: false, message: 'Not mocked' }) });
  });

  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Unauthenticated /overview redirects to /login after /AdminAuth/Me 401
  await page.goto('http://localhost:3000/overview', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'ParkMitra' }).waitFor({ timeout: 10000 });
  assert('Unauth redirects to /login', new URL(page.url()).pathname === '/login', page.url());
  assert(
    'GET /AdminAuth/Me called on boot',
    apiCalls.some((c) => c.method === 'GET' && c.path.endsWith('/AdminAuth/Me'))
  );

  // 2. Unknown route when unauthenticated redirects to /login (note NotFoundView !isAuthenticated branch is unreachable)
  await page.goto('http://localhost:3000/nonexistent-route-xyz', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'ParkMitra' }).waitFor({ timeout: 10000 });
  assert(
    'Unauth unknown route redirects to /login',
    new URL(page.url()).pathname === '/login',
    page.url()
  );
  anomalies.push(
    'App.tsx redirects unauthenticated unknown routes directly to /login, making NotFoundView.tsx !isAuthenticated "Go to Sign In" branch unreachable dead code'
  );

  // 3. Invalid credentials shows server error message
  await page.locator('input[type="email"]').fill('admin@parkmitra.in');
  await page.locator('input[type="password"]').fill('wrong');
  await page.getByRole('button', { name: /Sign In to Console/i }).click();
  await page.getByText('Invalid email or password.').waitFor({ timeout: 10000 });
  assert('Invalid login displays backend error message', true);

  // 4. Non-admin (role: null) shows UnauthorizedView + Sign Out works
  await page.locator('input[type="email"]').fill('driver@parkmitra.in');
  await page.locator('input[type="password"]').fill('Pass1234!');
  await page.getByRole('button', { name: /Sign In to Console/i }).click();
  await page.getByText("You don't have access to the admin portal").waitFor({ timeout: 10000 });
  assert('Non-admin login shows UnauthorizedView', true);
  await page.getByRole('button', { name: /Sign Out of ParkMitra/i }).click();
  await page.getByRole('heading', { name: 'ParkMitra' }).waitFor({ timeout: 10000 });
  assert('Sign out from UnauthorizedView returns to Login', new URL(page.url()).pathname === '/login');

  // 5. Valid superadmin login -> Overview & localStorage anomaly check
  await page.locator('input[type="email"]').fill('admin@parkmitra.in');
  await page.locator('input[type="password"]').fill('SuperSecret123!');
  await page.getByRole('button', { name: /Sign In to Console/i }).click();
  await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 10000 });
  assert('Valid login navigates to /overview', new URL(page.url()).pathname === '/overview', page.url());

  const mockSessionStoredInRealMode = await page.evaluate(() => localStorage.getItem('parkmitra_mock_session'));
  if (mockSessionStoredInRealMode) {
    anomalies.push('authService.login() wrote parkmitra_mock_session to localStorage even in real API mode');
  }

  // 6. Legacy redirects (/spot-verification and /spots-directory -> /parking-spaces)
  await page.goto('http://localhost:3000/spot-verification', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Parking Spaces', exact: true }).waitFor({ timeout: 10000 });
  assert('Legacy /spot-verification redirects to /parking-spaces', new URL(page.url()).pathname === '/parking-spaces');

  await page.goto('http://localhost:3000/spots-directory', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Parking Spaces', exact: true }).waitFor({ timeout: 10000 });
  assert('Legacy /spots-directory redirects to /parking-spaces', new URL(page.url()).pathname === '/parking-spaces');

  // 7. Unknown route while authenticated -> 404 preserving URL + Return to Overview
  await page.goto('http://localhost:3000/invalid-admin-section', { waitUntil: 'networkidle' });
  await page.getByText('404 NOT FOUND').waitFor({ timeout: 10000 });
  assert('Auth 404 preserves URL', new URL(page.url()).pathname === '/invalid-admin-section');
  await page.getByRole('button', { name: /Return to Operations Overview/i }).click();
  await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 10000 });
  assert('Auth 404 returns to /overview', new URL(page.url()).pathname === '/overview');

  // 8. Role Preview Switcher & TopNav "Platform Settings" RBAC anomaly check
  await page.getByRole('button', { name: 'Admin account menu' }).click();
  await page.getByRole('button', { name: 'Field Officer', exact: true }).click();
  // Field officer cannot access /settings; clicking Platform Settings in TopNav triggers UnauthorizedView
  await page.getByRole('button', { name: 'Admin account menu' }).click();
  const hasPlatformSettingsInDropdown = await page.getByRole('button', { name: 'Platform Settings' }).isVisible();
  if (hasPlatformSettingsInDropdown) {
    anomalies.push('TopNav dropdown renders "Platform Settings" for non-superadmin roles (routes to UnauthorizedView)');
    await page.getByRole('button', { name: 'Platform Settings' }).click();
    await page.getByText("You don't have access to this page").waitFor({ timeout: 10000 });
    const restrictionCopy = await page.locator('p').filter({ hasText: 'does not have permission' }).textContent();
    if (restrictionCopy && restrictionCopy.includes('fieldofficer')) {
      anomalies.push('UnauthorizedView formats role using legacy "field_officer" switch case instead of "fieldofficer", displaying raw "fieldofficer"');
    }
    assert('Role-restricted /settings shows UnauthorizedView for fieldofficer', true);
    await page.getByRole('button', { name: /Return to Operations Overview/i }).click();
    await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 10000 });
  }

  // Restore Super Admin role
  await page.getByRole('button', { name: 'Admin account menu' }).click();
  await page.getByRole('button', { name: 'Super Admin', exact: true }).click();

  // 9. Theme Switcher + Design System Showcase
  await page.getByRole('button', { name: /Current theme:/i }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  const hasDarkClass = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  assert('Theme toggle applies dark class on <html>', hasDarkClass);
  await page.getByRole('button', { name: /Current theme:/i }).click();
  await page.getByRole('button', { name: 'Light', exact: true }).click();

  await page.goto('http://localhost:3000/design', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Design System Review' }).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Amber', exact: true }).click();
  const dataPalette = await page.evaluate(() => document.documentElement.getAttribute('data-palette'));
  assert('Design system switches palette to amber', dataPalette === 'amber');
  await page.getByRole('button', { name: 'Teal (Default)', exact: true }).click();

  // 10. Logout via TopNav
  await page.getByRole('button', { name: 'Admin account menu' }).click();
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await page.getByRole('heading', { name: 'ParkMitra' }).waitFor({ timeout: 10000 });
  assert(
    'Logout calls POST /AdminAuth/Logout and redirects to Login',
    apiCalls.some((c) => c.method === 'POST' && c.path.endsWith('/AdminAuth/Logout')) &&
      new URL(page.url()).pathname === '/login'
  );

  // 11. 401 Global Interceptor redirect on non-Me API call
  await page.locator('input[type="email"]').fill('admin@parkmitra.in');
  await page.locator('input[type="password"]').fill('SuperSecret123!');
  await page.getByRole('button', { name: /Sign In to Console/i }).click();
  await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 10000 });
  allow401Trigger = true;
  await page.goto('http://localhost:3000/users', { waitUntil: 'domcontentloaded' });
  await page.waitForURL('**/login', { timeout: 10000 });
  assert('Global 401 response on /admin/users redirects to /login', new URL(page.url()).pathname === '/login');

  assert('No uncaught page errors', pageErrors.length === 0, pageErrors.join('; '));
  assert('No unexpected console errors', consoleErrors.length === 0, consoleErrors.join('; '));

  return {
    suite: '01-auth-routing-rbac',
    passed: true,
    assertionCount: assertions.length,
    assertions,
    anomalies,
  };
}
