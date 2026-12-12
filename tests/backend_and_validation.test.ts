import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  ALL_DB_PROJECT_STATUSES,
  MAX_PROJECT_FILE_BYTES,
  formatDbProjectStatus,
  formatDbQuotationStatus,
  getDashboardRouteForRole,
  isValidAdminStatusTransition,
  isValidDbUserRole,
  isValidDeveloperStatusTransition,
  isValidEmail,
  isValidHttpUrl,
  isValidMobile,
  normalizeMobileDigits,
  sanitizeStorageFilename,
  validateProjectFile,
} from '../src/lib/validation.ts';
import {
  getIsSupabaseConfigured,
  getSupabaseClient,
  isSupabaseConfigured,
  requireSupabaseClient,
  supabase,
} from '../src/lib/supabase.ts';
import {
  buildSessionDiagnosticSnapshot,
  logSupabaseSessionDiagnostics,
} from '../src/lib/authDiagnostics.ts';
import { createApiApp } from '../server.ts';

const ROOT_DIR = process.cwd();

test('validation: accepts allowed file types within 10 MB and rejects oversized or unsafe files', () => {
  assert.deepEqual(
    validateProjectFile({ name: 'requirements.pdf', size: 1024 * 500, type: 'application/pdf' }),
    { valid: true }
  );
  assert.deepEqual(
    validateProjectFile({ name: 'mockup.png', size: MAX_PROJECT_FILE_BYTES, type: 'image/png' }),
    { valid: true }
  );

  const emptyFile = validateProjectFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' });
  assert.equal(emptyFile.valid, false);

  const oversized = validateProjectFile({
    name: 'huge.zip',
    size: MAX_PROJECT_FILE_BYTES + 1,
    type: 'application/zip',
  });
  assert.equal(oversized.valid, false);

  const executable = validateProjectFile({
    name: 'payload.exe',
    size: 4096,
    type: 'application/x-msdownload',
  });
  assert.equal(executable.valid, false);
});

test('validation: email, mobile, URL, storage filename, DB status formatters, and role transition guards work properly', () => {
  assert.equal(isValidEmail('founder@company.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);

  assert.equal(isValidMobile('+91 98765 43210'), true);
  assert.equal(isValidMobile('123'), false);

  assert.equal(isValidHttpUrl('https://s0build.example/app'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);

  assert.equal(sanitizeStorageFilename('my scope (v1).pdf'), 'my_scope__v1_.pdf');

  assert.equal(ALL_DB_PROJECT_STATUSES.length, 9);
  assert.equal(formatDbProjectStatus('REQUEST_SUBMITTED'), 'Request Submitted');
  assert.equal(formatDbProjectStatus('REQUIREMENT_DISCUSSION'), 'Requirement Discussion');
  assert.equal(formatDbQuotationStatus('APPROVED'), 'Approved');

  // Workflow transitions
  assert.equal(isValidAdminStatusTransition('REQUEST_SUBMITTED', 'UNDER_REVIEW'), true);
  assert.equal(isValidAdminStatusTransition('REQUEST_SUBMITTED', 'COMPLETED'), false);
  assert.equal(isValidAdminStatusTransition('TESTING', 'COMPLETED'), true);
  assert.equal(isValidAdminStatusTransition('COMPLETED', 'REQUEST_SUBMITTED'), false);

  assert.equal(isValidDeveloperStatusTransition('APPROVED', 'DEVELOPMENT'), true);
  assert.equal(isValidDeveloperStatusTransition('DEVELOPMENT', 'TESTING'), true);
  assert.equal(isValidDeveloperStatusTransition('TESTING', 'COMPLETED'), true);
  assert.equal(isValidDeveloperStatusTransition('REQUEST_SUBMITTED', 'DEVELOPMENT'), false);
  assert.equal(isValidDeveloperStatusTransition('DEVELOPMENT', 'REJECTED'), false);

  // Role routing & mobile normalization
  assert.equal(isValidDbUserRole('ADMIN'), true);
  assert.equal(isValidDbUserRole('CUSTOMER'), true);
  assert.equal(isValidDbUserRole('DEVELOPER'), true);
  assert.equal(isValidDbUserRole('SUPERUSER'), false);
  assert.equal(isValidDbUserRole(null), false);

  assert.equal(getDashboardRouteForRole('ADMIN'), 'admin-dashboard');
  assert.equal(getDashboardRouteForRole('DEVELOPER'), 'developer-dashboard');
  assert.equal(getDashboardRouteForRole('CUSTOMER'), 'customer-dashboard');
  assert.equal(getDashboardRouteForRole('INVALID'), null);
  assert.equal(getDashboardRouteForRole(undefined), null);

  assert.equal(normalizeMobileDigits('+91 98765-43210'), '919876543210');
});

test('supabase client: reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and throws clear error when unconfigured', () => {
  const src = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/supabase.ts'), 'utf8');
  assert.match(src, /VITE_SUPABASE_URL/);
  assert.match(src, /VITE_SUPABASE_ANON_KEY/);
  assert.equal(isSupabaseConfigured, getIsSupabaseConfigured());
  assert.equal(supabase, getSupabaseClient());
  if (!isSupabaseConfigured) {
    assert.equal(supabase, null);
    assert.throws(() => requireSupabaseClient(), /VITE_SUPABASE_URL/);
  }
});

test('security audit: frontend src/ never embeds service_role key or uses localStorage as database', () => {
  const srcDir = path.join(ROOT_DIR, 'src');
  const stack = [srcDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        assert.equal(
          content.includes('SERVICE_ROLE'),
          false,
          `Frontend file ${fullPath} must never reference SERVICE_ROLE key`
        );
        assert.equal(
          content.includes('localStorage'),
          false,
          `Frontend file ${fullPath} must not use localStorage as primary DB`
        );
      }
    }
  }
});

test('database migrations: define all core tables, 004 workflow tables, RLS policies, and private bucket', () => {
  const m1 = fs.readFileSync(path.join(ROOT_DIR, 'supabase/migrations/001_initial_schema.sql'), 'utf8');
  const m2 = fs.readFileSync(path.join(ROOT_DIR, 'supabase/migrations/002_rls_policies.sql'), 'utf8');
  const m3 = fs.readFileSync(path.join(ROOT_DIR, 'supabase/migrations/003_storage_setup.sql'), 'utf8');
  const m4 = fs.readFileSync(
    path.join(ROOT_DIR, 'supabase/migrations/004_admin_developer_workflow.sql'),
    'utf8'
  );

  const requiredTables = [
    'profiles',
    'projects',
    'project_requirements',
    'quotations',
    'project_messages',
    'support_tickets',
    'project_files',
    'project_activity',
  ];

  for (const table of requiredTables) {
    assert.match(m1, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}\\b`));
    assert.match(m2, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
  }

  for (const status of ALL_DB_PROJECT_STATUSES) {
    assert.match(m1, new RegExp(`'${status}'`));
  }

  assert.match(m2, /VALUES\s*\(NEW\.id,\s*v_name,\s*NEW\.email,\s*v_mobile,\s*'CUSTOMER'\)/);
  assert.match(m2, /trg_prevent_role_escalation/);
  assert.match(m2, /app\.quotation_approval_tx/);
  assert.match(m3, /'project-files'/);
  assert.match(m3, /public,\s*file_size_limit[\s\S]*false,\s*\n\s*10485760/);

  // Migration 004 assertions (additive schema & stricter RLS)
  for (const table004 of ['notifications', 'support_ticket_messages', 'payment_records']) {
    assert.match(m4, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table004}\\b`));
    assert.match(m4, new RegExp(`ALTER TABLE public\\.${table004} ENABLE ROW LEVEL SECURITY;`));
  }
  assert.match(m4, /prevent_role_escalation/);
  assert.match(m4, /project_files_insert_policy/);
});

test('server API: /api/health responds 200 and all protected customer/developer/admin endpoints enforce Bearer auth', async () => {
  const app = createApiApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as { status: string; service: string };
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.service, 's0-build-api');

    const publicCfgRes = await fetch(`${baseUrl}/api/public-config`);
    assert.equal(publicCfgRes.status, 200);
    const publicCfgText = await publicCfgRes.text();
    assert.equal(publicCfgText.includes('SERVICE_ROLE'), false);
    assert.equal(publicCfgText.includes('service_role'), false);

    const zeroId = '00000000-0000-0000-0000-000000000000';
    const protectedRoutes: { method: string; path: string }[] = [
      { method: 'GET', path: '/api/auth/me' },
      { method: 'GET', path: '/api/customer/projects' },
      { method: 'PATCH', path: `/api/projects/${zeroId}/extended-fields` },
      { method: 'GET', path: '/api/notifications' },
      { method: 'PATCH', path: `/api/notifications/${zeroId}/read` },
      { method: 'PATCH', path: '/api/notifications/read-all' },
      { method: 'GET', path: `/api/tickets/${zeroId}/messages` },
      { method: 'POST', path: `/api/tickets/${zeroId}/messages` },
      { method: 'GET', path: '/api/payments' },
      { method: 'GET', path: '/api/developer/projects' },
      { method: 'GET', path: '/api/developer/workspace' },
      { method: 'PATCH', path: `/api/developer/projects/${zeroId}/progress` },
      { method: 'GET', path: '/api/admin/projects' },
      { method: 'GET', path: '/api/admin/overview' },
      { method: 'PATCH', path: `/api/admin/projects/${zeroId}/assign` },
      { method: 'PATCH', path: `/api/admin/projects/${zeroId}` },
      { method: 'POST', path: '/api/admin/quotations' },
      { method: 'PATCH', path: `/api/admin/users/${zeroId}/status` },
      { method: 'PATCH', path: `/api/admin/users/${zeroId}/role` },
      { method: 'PATCH', path: `/api/admin/tickets/${zeroId}` },
      { method: 'POST', path: '/api/admin/payments' },
    ];

    for (const route of protectedRoutes) {
      const res = await fetch(`${baseUrl}${route.path}`, { method: route.method });
      assert.equal(res.status, 401, `${route.method} ${route.path} must return 401 without token`);
    }

    const badMobileRes = await fetch(`${baseUrl}/api/auth/login-with-mobile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '12', password: 'abc' }),
    });
    assert.equal(badMobileRes.status, 400);

    const adminSetupStatusRes = await fetch(`${baseUrl}/api/auth/admin-setup-status`);
    assert.ok(adminSetupStatusRes.status === 200 || adminSetupStatusRes.status === 503);

    const badSignupMobileRes = await fetch(`${baseUrl}/api/auth/validate-signup-mobile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '12' }),
    });
    assert.equal(badSignupMobileRes.status, 400);

    const validSignupMobileRes = await fetch(`${baseUrl}/api/auth/validate-signup-mobile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: '+91 99999 00001' }),
    });
    assert.equal(validSignupMobileRes.status, 200);

    const badFirstSetupRes = await fetch(`${baseUrl}/api/auth/first-time-admin-setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad', mobile: '12', password: 'short' }),
    });
    assert.ok(
      badFirstSetupRes.status === 400 ||
        badFirstSetupRes.status === 403 ||
        badFirstSetupRes.status === 503
    );

    const forgedRoutes: { method: string; path: string }[] = [
      { method: 'GET', path: '/api/admin/overview' },
      { method: 'GET', path: '/api/developer/workspace' },
      { method: 'GET', path: '/api/notifications' },
      { method: 'PATCH', path: `/api/admin/users/${zeroId}/role` },
    ];
    for (const route of forgedRoutes) {
      const forgedRes = await fetch(`${baseUrl}${route.path}`, {
        method: route.method,
        headers: { Authorization: 'Bearer forged-token' },
      });
      assert.ok(
        forgedRes.status === 401 || forgedRes.status === 503,
        `Forged token on ${route.method} ${route.path} must be rejected with 401 or 503, got ${forgedRes.status}`
      );
    }
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

test('security audit: no hardcoded admin passwords exist in source, server, scripts, or tests', () => {
  const forbiddenTokens = [
    ['Shubham', '@', '96'].join(''),
    ['test', '@', '12345'].join(''),
    ['Shubham', '@', '7'].join(''),
  ];
  const scanRoots = ['src', 'server.ts', 'scripts', 'tests'];
  const collectFiles = (targetPath: string): string[] => {
    if (!fs.existsSync(targetPath)) return [];
    const stat = fs.statSync(targetPath);
    if (stat.isFile()) return [targetPath];
    const results: string[] = [];
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
      const full = path.join(targetPath, entry.name);
      if (entry.isDirectory()) {
        results.push(...collectFiles(full));
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        results.push(full);
      }
    }
    return results;
  };

  for (const root of scanRoots) {
    for (const filePath of collectFiles(path.join(ROOT_DIR, root))) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const token of forbiddenTokens) {
        assert.equal(
          content.includes(token),
          false,
          `Source file ${filePath} must never contain hardcoded credential strings`
        );
      }
    }
  }
});

test('authDiagnostics: logs session state, userId, and metadata only in development mode without leaking tokens', () => {
  const mockSession = {
    access_token: 'secret-access-jwt-never-log',
    refresh_token: 'secret-refresh-token-never-log',
    expires_in: 3600,
    expires_at: 2000000000,
    token_type: 'bearer',
    user: {
      id: 'user-uuid-1234',
      email: 'customer@example.com',
      email_confirmed_at: '2026-11-19T00:00:00Z',
      last_sign_in_at: '2026-11-19T07:55:00Z',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: { full_name: 'Test Founder' },
      aud: 'authenticated',
      created_at: '2026-11-19T00:00:00Z',
    },
  } as unknown as Parameters<typeof buildSessionDiagnosticSnapshot>[1];

  const snapshot = buildSessionDiagnosticSnapshot(
    'test.login',
    mockSession,
    'SIGNED_IN',
    1999999000 * 1000
  );
  assert.equal(snapshot.hasSession, true);
  assert.equal(snapshot.userId, 'user-uuid-1234');
  assert.equal(snapshot.email, 'customer@example.com');
  assert.equal(snapshot.expiresInSeconds, 1000);
  assert.equal(snapshot.isExpired, false);
  assert.deepEqual(snapshot.appMetadata, { provider: 'email', providers: ['email'] });
  assert.deepEqual(snapshot.userMetadata, { full_name: 'Test Founder' });

  const serialized = JSON.stringify(snapshot);
  assert.equal(serialized.includes('secret-access-jwt-never-log'), false);
  assert.equal(serialized.includes('secret-refresh-token-never-log'), false);

  // Suppressed outside dev mode
  let loggedCount = 0;
  const prodResult = logSupabaseSessionDiagnostics('test.prod', mockSession, 'SIGNED_IN', {
    dev: false,
    logger: () => {
      loggedCount++;
    },
  });
  assert.equal(prodResult, null);
  assert.equal(loggedCount, 0);

  // Logged in dev mode
  let capturedLabel = '';
  const devResult = logSupabaseSessionDiagnostics('test.dev', mockSession, 'SIGNED_IN', {
    dev: true,
    logger: (label) => {
      capturedLabel = label;
      loggedCount++;
    },
  });
  assert.ok(devResult !== null);
  assert.equal(loggedCount, 1);
  assert.match(capturedLabel, /test\.dev \(SIGNED_IN\)/);

  // Handles signed-out null session cleanly
  const emptySnapshot = buildSessionDiagnosticSnapshot('test.logout', null, 'SIGNED_OUT');
  assert.equal(emptySnapshot.hasSession, false);
  assert.equal(emptySnapshot.userId, null);
  assert.equal(emptySnapshot.appMetadata, null);
});
