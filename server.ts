import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import {
  isValidAdminStatusTransition,
  isValidDbUserRole,
  isValidDeveloperStatusTransition,
  isValidEmail,
  isValidMobile,
  normalizeMobileDigits,
} from './src/lib/validation.ts';
import type { DbProjectStatus } from './src/types/platform.ts';

dotenv.config();

type DbUserRole = 'CUSTOMER' | 'ADMIN' | 'DEVELOPER';

interface AuthenticatedProfile {
  id: string;
  email: string;
  full_name: string;
  mobile_number: string;
  role: DbUserRole;
  is_active?: boolean;
}

interface AuthedRequest extends Request {
  authUser?: AuthenticatedProfile;
  accessToken?: string;
}

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const isServerSupabaseReady =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY) &&
  !SUPABASE_URL.includes('your-project-ref');

const VALID_STATUSES: DbProjectStatus[] = [
  'REQUEST_SUBMITTED',
  'UNDER_REVIEW',
  'REQUIREMENT_DISCUSSION',
  'QUOTATION_SENT',
  'APPROVED',
  'DEVELOPMENT',
  'TESTING',
  'COMPLETED',
  'REJECTED',
];

function isMissingSchemaError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = err.code || '';
  const msg = (err.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42P01' ||
    code === '42703' ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the') ||
    msg.includes('does not exist')
  );
}

function createServerAdminClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || SUPABASE_URL.includes('your-project-ref')) {
    return null;
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createUserScopedClient(accessToken: string): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('your-project-ref')) {
    return null;
  }
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function safeCreateNotification(
  adminClient: SupabaseClient,
  input: {
    userId: string;
    projectId?: string | null;
    title: string;
    body: string;
    eventType: string;
  }
): Promise<void> {
  const { error } = await adminClient.from('notifications').insert({
    user_id: input.userId,
    project_id: input.projectId ?? null,
    title: input.title,
    body: input.body,
    event_type: input.eventType,
  });
  if (error && !isMissingSchemaError(error)) {
    console.error('Notification insert error:', error.message);
  }
}

/**
 * Verifies the Supabase JWT on the server and loads the authoritative profile + role
 * directly from `public.profiles`—never trusting any role supplied by the client.
 */
export async function requireSupabaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer access token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty access token.' });
    return;
  }

  if (!isServerSupabaseReady) {
    res.status(503).json({
      error: 'Supabase server configuration is missing. Set SUPABASE_URL and keys first.',
    });
    return;
  }

  const adminClient = createServerAdminClient();
  const verificationClient = adminClient ?? createUserScopedClient(token);
  if (!verificationClient) {
    res.status(503).json({ error: 'Supabase verification client unavailable.' });
    return;
  }

  try {
    const { data: userResult, error: userError } = await verificationClient.auth.getUser(token);
    if (userError || !userResult.user) {
      res.status(401).json({ error: 'Unauthorized: Session invalid or expired.' });
      return;
    }

    const { data: profile, error: profileError } = await verificationClient
      .from('profiles')
      .select('*')
      .eq('id', userResult.user.id)
      .single();

    if (profileError || !profile) {
      res.status(403).json({ error: 'Forbidden: Authoritative user profile not found.' });
      return;
    }

    const typedProfile = profile as AuthenticatedProfile;
    if (!isValidDbUserRole(typedProfile.role)) {
      res.status(403).json({
        error: 'Forbidden: Account role is missing or invalid. Access denied.',
      });
      return;
    }
    if (typedProfile.is_active === false) {
      res.status(403).json({
        error: 'Forbidden: Your account has been deactivated by an administrator.',
      });
      return;
    }

    req.authUser = typedProfile;
    req.accessToken = token;
    next();
  } catch (err) {
    console.error('Server auth verification error:', err);
    res.status(500).json({ error: 'Failed to verify authentication token.' });
  }
}

export function requireRole(allowedRoles: DbUserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Forbidden: Requires role ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 's0-build-api',
      supabaseConfigured: isServerSupabaseReady,
      serviceRoleConfigured: Boolean(SUPABASE_SERVICE_ROLE_KEY),
    });
  });

  // Public client configuration endpoint (strictly exposes public URL + anon key only, NEVER service_role key)
  app.get('/api/public-config', (_req: Request, res: Response) => {
    const configured =
      Boolean(SUPABASE_URL) &&
      Boolean(SUPABASE_ANON_KEY) &&
      !SUPABASE_URL.includes('your-project-ref') &&
      !SUPABASE_ANON_KEY.includes('your-supabase-anon');

    res.json({
      configured,
      supabaseUrl: configured ? SUPABASE_URL : '',
      supabaseAnonKey: configured ? SUPABASE_ANON_KEY : '',
    });
  });

  // Authoritative current-user endpoint
  app.get('/api/auth/me', requireSupabaseAuth, (req: AuthedRequest, res: Response) => {
    res.json({ profile: req.authUser });
  });

  function matchesMobileDigits(storedMobile: string, inputDigits: string): boolean {
    const storedDigits = normalizeMobileDigits(storedMobile);
    if (!storedDigits || !inputDigits) return false;
    if (storedDigits === inputDigits) return true;
    if (inputDigits.length >= 10 && storedDigits.length >= 10) {
      return storedDigits.slice(-10) === inputDigits.slice(-10);
    }
    return false;
  }

  // First-time Admin provisioning status check (no PII or secrets exposed)
  app.get('/api/auth/admin-setup-status', async (_req: Request, res: Response) => {
    const adminClient = createServerAdminClient();
    if (!adminClient) {
      res.status(503).json({
        adminConfigured: false,
        needsFirstTimeSetup: false,
        serviceRoleConfigured: false,
        error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server.',
      });
      return;
    }

    const { count, error } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'ADMIN');

    if (error) {
      res.status(500).json({ error: 'Unable to verify Admin provisioning status.' });
      return;
    }

    const adminCount = count ?? 0;
    res.json({
      adminConfigured: adminCount > 0,
      needsFirstTimeSetup: adminCount === 0,
      serviceRoleConfigured: true,
    });
  });

  // Protected one-time first-Admin setup endpoint.
  // Automatically locks permanently with 403 once any ADMIN exists in public.profiles.
  app.post('/api/auth/first-time-admin-setup', async (req: Request, res: Response) => {
    const adminClient = createServerAdminClient();
    if (!adminClient) {
      res.status(503).json({
        error: 'Server-side provisioning requires SUPABASE_SERVICE_ROLE_KEY.',
      });
      return;
    }

    const expectedBootstrapSecret = (process.env.ADMIN_BOOTSTRAP_SECRET || '').trim();
    if (expectedBootstrapSecret) {
      const provided = String(req.headers['x-bootstrap-secret'] || '');
      const a = Buffer.from(provided);
      const b = Buffer.from(expectedBootstrapSecret);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'Forbidden: Invalid provisioning secret.' });
        return;
      }
    }

    const { count, error: countErr } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'ADMIN');

    if (countErr) {
      res.status(500).json({ error: 'Unable to check existing administrator records.' });
      return;
    }

    if ((count ?? 0) > 0) {
      res.status(403).json({
        error:
          'Forbidden: Initial Admin account is already configured. Subsequent role updates require an authenticated Admin.',
      });
      return;
    }

    const { email, mobile, password, fullName } = req.body as {
      email?: string;
      mobile?: string;
      password?: string;
      fullName?: string;
    };

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const trimmedMobile = typeof mobile === 'string' ? mobile.trim() : '';
    const inputDigits = normalizeMobileDigits(trimmedMobile);
    const trimmedName =
      typeof fullName === 'string' && fullName.trim().length >= 2
        ? fullName.trim()
        : 'S0 BUILD Administrator';

    if (!isValidEmail(normalizedEmail)) {
      res.status(400).json({ error: 'Valid Admin email address is required.' });
      return;
    }
    if (!isValidMobile(trimmedMobile) || inputDigits.length < 10) {
      res.status(400).json({ error: 'Valid 10+ digit Admin mobile number is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    // Check existing Supabase Auth user by email (prevents duplicate accounts)
    const { data: userList, error: listErr } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      res.status(500).json({ error: `Unable to inspect Supabase Auth users: ${listErr.message}` });
      return;
    }

    const existingAuthUser = userList.users.find(
      (u) => (u.email || '').trim().toLowerCase() === normalizedEmail
    );

    let targetUserId = existingAuthUser?.id;

    if (existingAuthUser) {
      const { error: updAuthErr } = await adminClient.auth.admin.updateUserById(
        existingAuthUser.id,
        {
          password,
          email_confirm: true,
          user_metadata: {
            ...(existingAuthUser.user_metadata ?? {}),
            full_name: trimmedName,
            mobile_number: trimmedMobile,
          },
        }
      );
      if (updAuthErr) {
        res.status(400).json({ error: `Failed to update existing Auth user: ${updAuthErr.message}` });
        return;
      }
    } else {
      const { data: createdAuth, error: createAuthErr } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: trimmedName,
          mobile_number: trimmedMobile,
        },
      });
      if (createAuthErr || !createdAuth.user) {
        res.status(400).json({
          error: `Failed to create Admin Auth user: ${createAuthErr?.message || 'Unknown error'}`,
        });
        return;
      }
      targetUserId = createdAuth.user.id;
    }

    if (!targetUserId) {
      res.status(500).json({ error: 'Unable to determine Admin user ID.' });
      return;
    }

    const { data: adminProfile, error: profErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: targetUserId,
          full_name: trimmedName,
          email: normalizedEmail,
          mobile_number: trimmedMobile,
          role: 'ADMIN',
        },
        { onConflict: 'id' }
      )
      .select('id, email, mobile_number, role')
      .single();

    if (profErr || !adminProfile) {
      res.status(500).json({
        error: `Failed to assign ADMIN role in profiles: ${profErr?.message || 'Unknown error'}`,
      });
      return;
    }

    res.status(201).json({
      configured: true,
      reusedExistingAuthUser: Boolean(existingAuthUser),
      profile: adminProfile,
    });
  });

  // Public registration mobile guard: prevents claiming an already-registered mobile number
  app.post('/api/auth/validate-signup-mobile', async (req: Request, res: Response) => {
    const { mobile } = req.body as { mobile?: string };
    if (typeof mobile !== 'string' || !isValidMobile(mobile)) {
      res.status(400).json({ error: 'Please enter a valid mobile number.' });
      return;
    }
    const inputDigits = normalizeMobileDigits(mobile);
    const adminClient = createServerAdminClient();
    if (!adminClient) {
      res.json({ available: true });
      return;
    }

    const { data: candidates, error } = await adminClient
      .from('profiles')
      .select('id, mobile_number')
      .neq('mobile_number', '');

    if (error) {
      res.json({ available: true });
      return;
    }

    const conflict = (candidates ?? []).some((row) =>
      matchesMobileDigits(String(row.mobile_number || ''), inputDigits)
    );
    if (conflict) {
      res.status(409).json({
        error: 'An account with this mobile number already exists. Please sign in instead.',
      });
      return;
    }

    res.json({ available: true });
  });

  // Mobile number + password login (resolves registered mobile server-side via admin client
  // without exposing user emails or bypassing Supabase Auth verification)
  app.post('/api/auth/login-with-mobile', async (req: Request, res: Response) => {
    const { mobile, password } = req.body as { mobile?: string; password?: string };

    if (typeof mobile !== 'string' || !isValidMobile(mobile)) {
      res.status(400).json({ error: 'Enter a valid mobile number.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('your-project-ref')) {
      res.status(503).json({ error: 'Supabase authentication service is not configured.' });
      return;
    }

    const inputDigits = normalizeMobileDigits(mobile);
    if (inputDigits.length < 7) {
      res.status(400).json({ error: 'Enter a valid mobile number.' });
      return;
    }

    const adminClient = createServerAdminClient();
    const authAnonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (adminClient) {
      const { data: candidates, error: lookupErr } = await adminClient
        .from('profiles')
        .select('*')
        .neq('mobile_number', '');

      if (lookupErr) {
        console.error('Mobile login lookup error:', lookupErr.message);
        res.status(500).json({ error: 'Unable to verify mobile authentication credentials.' });
        return;
      }

      const matches = (candidates ?? []).filter((row) =>
        matchesMobileDigits(String(row.mobile_number || ''), inputDigits)
      );

      if (matches.length > 1) {
        res.status(409).json({
          error:
            'Multiple accounts share this mobile number. Please sign in with your email address.',
        });
        return;
      }

      if (matches.length === 1) {
        const matched = matches[0] as AuthenticatedProfile;
        if (matched.is_active === false) {
          res.status(403).json({
            error: 'Your account has been deactivated by an administrator.',
          });
          return;
        }
        if (!isValidDbUserRole(matched.role)) {
          res.status(403).json({
            error: 'Your account role is missing or invalid. Access denied.',
          });
          return;
        }

        const { data: signInData, error: signInErr } =
          await authAnonClient.auth.signInWithPassword({
            email: matched.email,
            password,
          });

        if (signInErr || !signInData.session) {
          res.status(401).json({ error: 'Invalid login credentials.' });
          return;
        }

        res.json({
          session: {
            access_token: signInData.session.access_token,
            refresh_token: signInData.session.refresh_token,
          },
          profile: matched,
        });
        return;
      }
    }

    // Fallback: attempt native Supabase Phone Auth if configured on project
    const trimmedMobile = mobile.trim();
    const e164Phone = trimmedMobile.startsWith('+') ? trimmedMobile : `+${inputDigits}`;
    const { data: phoneData, error: phoneErr } = await authAnonClient.auth.signInWithPassword({
      phone: e164Phone,
      password,
    });

    if (!phoneErr && phoneData.session) {
      res.json({
        session: {
          access_token: phoneData.session.access_token,
          refresh_token: phoneData.session.refresh_token,
        },
      });
      return;
    }

    const phoneMsg = (phoneErr?.message || '').toLowerCase();
    if (!adminClient && phoneMsg.includes('phone')) {
      res.status(400).json({
        error:
          'Phone provider login is not enabled on Supabase Auth and server mobile lookup requires SUPABASE_SERVICE_ROLE_KEY. Use email login instead.',
      });
      return;
    }

    res.status(401).json({ error: 'Invalid login credentials.' });
  });

  // ============================================================================
  // Customer Endpoints
  // ============================================================================

  app.get(
    '/api/customer/projects',
    requireSupabaseAuth,
    requireRole(['CUSTOMER', 'ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data, error } = await client
        .from('projects')
        .select('*, project_requirements(*)')
        .eq('customer_id', req.authUser!.id)
        .order('created_at', { ascending: false });

      if (error) {
        res.status(500).json({ error: 'Failed to load customer projects.' });
        return;
      }

      res.json({ projects: data ?? [] });
    }
  );

  // Save extended intake columns if migration 004 has been applied
  app.patch(
    '/api/projects/:id/extended-fields',
    requireSupabaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data: existing, error: fetchErr } = await client
        .from('projects')
        .select('id, customer_id')
        .eq('id', req.params.id)
        .maybeSingle();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      if (existing.customer_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Forbidden: Cannot update another customer project.' });
        return;
      }

      const adminOrUser = createServerAdminClient() ?? client;
      const body = req.body as Record<string, unknown>;
      const payload: Record<string, string | null> = {};
      if (typeof body.usageType === 'string') payload.usage_type = body.usageType.trim() || null;
      if (typeof body.preferredPlatform === 'string') {
        payload.preferred_platform = body.preferredPlatform.trim() || null;
      }
      if (typeof body.designPreferences === 'string') {
        payload.design_preferences = body.designPreferences.trim() || null;
      }
      if (typeof body.problemStatement === 'string') {
        payload.problem_statement = body.problemStatement.trim() || null;
      }
      if (typeof body.additionalRequirements === 'string') {
        payload.additional_requirements = body.additionalRequirements.trim() || null;
      }

      if (Object.keys(payload).length === 0) {
        res.json({ updated: false });
        return;
      }

      const { error: updErr } = await adminOrUser
        .from('projects')
        .update(payload)
        .eq('id', req.params.id);

      if (updErr) {
        if (isMissingSchemaError(updErr)) {
          res.json({ updated: false, migration004Pending: true });
          return;
        }
        res.status(400).json({ error: updErr.message });
        return;
      }

      res.json({ updated: true });
    }
  );

  // ============================================================================
  // Shared Authenticated Endpoints (Notifications, Ticket Threads, Payments)
  // ============================================================================

  app.get('/api/notifications', requireSupabaseAuth, async (req: AuthedRequest, res: Response) => {
    const client = createUserScopedClient(req.accessToken || '');
    if (!client) {
      res.status(503).json({ error: 'Supabase client unavailable.' });
      return;
    }

    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', req.authUser!.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      if (isMissingSchemaError(error)) {
        res.json({ notifications: [], migration004Applied: false });
        return;
      }
      res.status(500).json({ error: 'Failed to load notifications.' });
      return;
    }

    res.json({ notifications: data ?? [], migration004Applied: true });
  });

  app.patch(
    '/api/notifications/:id/read',
    requireSupabaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data, error } = await client
        .from('notifications')
        .update({ is_read: true })
        .eq('id', req.params.id)
        .eq('user_id', req.authUser!.id)
        .select('*')
        .maybeSingle();

      if (error) {
        if (isMissingSchemaError(error)) {
          res.status(400).json({ error: 'Migration 004 must be applied for notifications.' });
          return;
        }
        res.status(400).json({ error: error.message });
        return;
      }

      if (!data) {
        res.status(404).json({ error: 'Notification not found.' });
        return;
      }

      res.json({ notification: data });
    }
  );

  app.patch(
    '/api/notifications/read-all',
    requireSupabaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { error } = await client
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', req.authUser!.id)
        .eq('is_read', false);

      if (error) {
        if (isMissingSchemaError(error)) {
          res.json({ ok: true, migration004Applied: false });
          return;
        }
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ ok: true, migration004Applied: true });
    }
  );

  app.get(
    '/api/tickets/:id/messages',
    requireSupabaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const client =
        req.authUser!.role === 'ADMIN'
          ? createServerAdminClient() ?? createUserScopedClient(req.accessToken || '')
          : createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data: ticket, error: ticketErr } = await client
        .from('support_tickets')
        .select('id, customer_id')
        .eq('id', req.params.id)
        .maybeSingle();

      if (ticketErr || !ticket) {
        res.status(404).json({ error: 'Support ticket not found.' });
        return;
      }

      if (ticket.customer_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Forbidden: You cannot access another customer ticket.' });
        return;
      }

      const { data, error } = await client
        .from('support_ticket_messages')
        .select('*, sender:profiles!support_ticket_messages_sender_id_fkey(full_name, role)')
        .eq('ticket_id', req.params.id)
        .order('created_at', { ascending: true });

      if (error) {
        if (isMissingSchemaError(error)) {
          res.json({ messages: [], migration004Applied: false });
          return;
        }
        res.status(500).json({ error: 'Failed to load ticket replies.' });
        return;
      }

      res.json({ messages: data ?? [], migration004Applied: true });
    }
  );

  app.post(
    '/api/tickets/:id/messages',
    requireSupabaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const bodyText = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      if (bodyText.length < 1) {
        res.status(400).json({ error: 'Message body cannot be empty.' });
        return;
      }

      const adminClient = createServerAdminClient();
      const client =
        req.authUser!.role === 'ADMIN'
          ? adminClient ?? createUserScopedClient(req.accessToken || '')
          : createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data: ticket, error: ticketErr } = await client
        .from('support_tickets')
        .select('id, customer_id, subject, project_id, ticket_code')
        .eq('id', req.params.id)
        .maybeSingle();

      if (ticketErr || !ticket) {
        res.status(404).json({ error: 'Support ticket not found.' });
        return;
      }

      if (ticket.customer_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Forbidden: You cannot reply to another customer ticket.' });
        return;
      }

      const { data, error } = await client
        .from('support_ticket_messages')
        .insert({
          ticket_id: req.params.id,
          sender_id: req.authUser!.id,
          body: bodyText,
        })
        .select('*, sender:profiles!support_ticket_messages_sender_id_fkey(full_name, role)')
        .single();

      if (error) {
        if (isMissingSchemaError(error)) {
          res.status(400).json({
            error: 'Apply migration 004_admin_developer_workflow.sql to enable support replies.',
          });
          return;
        }
        res.status(400).json({ error: error.message });
        return;
      }

      if (req.authUser!.role === 'ADMIN' && adminClient && ticket.customer_id !== req.authUser!.id) {
        await safeCreateNotification(adminClient, {
          userId: ticket.customer_id,
          projectId: ticket.project_id,
          title: `Support Reply: ${ticket.ticket_code}`,
          body: `S0 BUILD team replied to "${ticket.subject}".`,
          eventType: 'SUPPORT_REPLY',
        });
      }

      res.status(201).json({ message: data });
    }
  );

  app.get('/api/payments', requireSupabaseAuth, async (req: AuthedRequest, res: Response) => {
    const client =
      req.authUser!.role === 'ADMIN'
        ? createServerAdminClient() ?? createUserScopedClient(req.accessToken || '')
        : createUserScopedClient(req.accessToken || '');
    if (!client) {
      res.status(503).json({ error: 'Supabase client unavailable.' });
      return;
    }

    const query = client
      .from('payment_records')
      .select('*')
      .order('paid_at', { ascending: false });

    if (req.authUser!.role !== 'ADMIN') {
      query.eq('customer_id', req.authUser!.id);
    }

    const { data, error } = await query;
    if (error) {
      if (isMissingSchemaError(error)) {
        res.json({ payments: [], migration004Applied: false });
        return;
      }
      res.status(500).json({ error: 'Failed to load payment records.' });
      return;
    }

    res.json({ payments: data ?? [], migration004Applied: true });
  });

  // ============================================================================
  // Developer Endpoints (Strictly Assigned Projects Only)
  // ============================================================================

  app.get(
    '/api/developer/projects',
    requireSupabaseAuth,
    requireRole(['DEVELOPER', 'ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const query = client
        .from('projects')
        .select('*, project_requirements(*)')
        .order('created_at', { ascending: false });

      if (req.authUser!.role === 'DEVELOPER') {
        query.eq('assigned_developer_id', req.authUser!.id);
      }

      const { data, error } = await query;
      if (error) {
        res.status(500).json({ error: 'Failed to load assigned developer projects.' });
        return;
      }

      res.json({ projects: data ?? [] });
    }
  );

  app.get(
    '/api/developer/workspace',
    requireSupabaseAuth,
    requireRole(['DEVELOPER', 'ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const client = createUserScopedClient(req.accessToken || '');
      if (!client) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const projectQuery = client
        .from('projects')
        .select(
          `*,
          assigned_manager:profiles!projects_assigned_manager_id_fkey(full_name),
          assigned_developer:profiles!projects_assigned_developer_id_fkey(full_name),
          customer:profiles!projects_customer_id_fkey(full_name, email)`
        )
        .order('updated_at', { ascending: false });

      if (req.authUser!.role === 'DEVELOPER') {
        projectQuery.eq('assigned_developer_id', req.authUser!.id);
      }

      const { data: projRows, error: projErr } = await projectQuery;
      if (projErr) {
        res.status(500).json({ error: 'Failed to load developer projects.' });
        return;
      }

      const projectIds = (projRows ?? []).map((p) => p.id as string);
      if (projectIds.length === 0) {
        const notifRes = await client
          .from('notifications')
          .select('*')
          .eq('user_id', req.authUser!.id)
          .order('created_at', { ascending: false })
          .limit(30);

        res.json({
          projects: [],
          requirements: [],
          files: [],
          messages: [],
          activity: [],
          notifications: notifRes.error ? [] : (notifRes.data ?? []),
          migration004Applied: !isMissingSchemaError(notifRes.error),
        });
        return;
      }

      const [reqRes, fileRes, msgRes, actRes, notifRes] = await Promise.all([
        client.from('project_requirements').select('*').in('project_id', projectIds),
        client
          .from('project_files')
          .select('*')
          .in('project_id', projectIds)
          .order('created_at', { ascending: false }),
        client
          .from('project_messages')
          .select('*, sender:profiles!project_messages_sender_id_fkey(full_name, role)')
          .in('project_id', projectIds)
          .order('created_at', { ascending: true }),
        client
          .from('project_activity')
          .select('*')
          .in('project_id', projectIds)
          .order('created_at', { ascending: false }),
        client
          .from('notifications')
          .select('*')
          .eq('user_id', req.authUser!.id)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      res.json({
        projects: projRows ?? [],
        requirements: reqRes.data ?? [],
        files: fileRes.data ?? [],
        messages: msgRes.data ?? [],
        activity: actRes.data ?? [],
        notifications: notifRes.error ? [] : (notifRes.data ?? []),
        migration004Applied: !isMissingSchemaError(notifRes.error),
      });
    }
  );

  app.patch(
    '/api/developer/projects/:id/progress',
    requireSupabaseAuth,
    requireRole(['DEVELOPER', 'ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient();
      const scopedClient = createUserScopedClient(req.accessToken || '');
      const dbClient = adminClient ?? scopedClient;
      if (!dbClient || !scopedClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { status, progressNote, postToMessages } = req.body as {
        status?: DbProjectStatus;
        progressNote?: string;
        postToMessages?: boolean;
      };

      const { data: project, error: projErr } = await dbClient
        .from('projects')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (projErr || !project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      if (
        req.authUser!.role === 'DEVELOPER' &&
        project.assigned_developer_id !== req.authUser!.id
      ) {
        res.status(403).json({
          error: 'Forbidden: Developers may only update projects assigned to them.',
        });
        return;
      }

      const nextStatus = status ?? (project.status as DbProjectStatus);
      if (status !== undefined) {
        if (!VALID_STATUSES.includes(status)) {
          res.status(400).json({ error: 'Invalid project status.' });
          return;
        }
        if (
          req.authUser!.role === 'DEVELOPER' &&
          !isValidDeveloperStatusTransition(project.status as DbProjectStatus, status)
        ) {
          res.status(400).json({
            error:
              'Developers may only update approved/active projects between Development, Testing, and Completed.',
          });
          return;
        }
      }

      const trimmedNote = typeof progressNote === 'string' ? progressNote.trim() : '';
      if (status === undefined && trimmedNote.length < 3) {
        res.status(400).json({ error: 'Provide a status change or progress note (min 3 chars).' });
        return;
      }

      let updatedProject = project;
      if (status !== undefined && status !== project.status) {
        const { data: updated, error: updErr } = await scopedClient
          .from('projects')
          .update({ status })
          .eq('id', project.id)
          .select('*')
          .single();

        if (updErr || !updated) {
          res.status(400).json({ error: updErr?.message || 'Failed to update project status.' });
          return;
        }
        updatedProject = updated;
      }

      const activityDesc =
        status !== undefined && status !== project.status
          ? `Developer updated status to ${nextStatus}${trimmedNote ? ` — ${trimmedNote}` : ''}`
          : `Developer progress update: ${trimmedNote}`;

      await dbClient.from('project_activity').insert({
        project_id: project.id,
        actor_id: req.authUser!.id,
        action_type:
          status !== undefined && status !== project.status ? 'STATUS_CHANGED' : 'DEVELOPER_UPDATE',
        description: activityDesc,
      });

      if (postToMessages && trimmedNote.length > 0) {
        await dbClient.from('project_messages').insert({
          project_id: project.id,
          sender_id: req.authUser!.id,
          body: trimmedNote,
        });
      }

      if (adminClient) {
        await safeCreateNotification(adminClient, {
          userId: project.customer_id as string,
          projectId: project.id as string,
          title: `Build Update: ${project.name}`,
          body: activityDesc,
          eventType: 'PROJECT_UPDATE',
        });

        if (project.assigned_manager_id) {
          await safeCreateNotification(adminClient, {
            userId: project.assigned_manager_id as string,
            projectId: project.id as string,
            title: `Developer Update: ${project.project_code}`,
            body: activityDesc,
            eventType: 'DEVELOPER_UPDATE',
          });
        }
      }

      res.json({ project: updatedProject });
    }
  );

  // ============================================================================
  // Admin Endpoints (Strict ADMIN Role Only)
  // ============================================================================

  app.get(
    '/api/admin/overview',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const [
        profilesRes,
        projectsRes,
        reqsRes,
        quotesRes,
        ticketsRes,
        filesRes,
        activityRes,
        paymentsRes,
        ticketMsgsRes,
        notificationsRes,
      ] = await Promise.all([
        adminClient.from('profiles').select('*').order('created_at', { ascending: false }),
        adminClient.from('projects').select('*').order('created_at', { ascending: false }),
        adminClient.from('project_requirements').select('*'),
        adminClient.from('quotations').select('*').order('issued_at', { ascending: false }),
        adminClient.from('support_tickets').select('*').order('created_at', { ascending: false }),
        adminClient.from('project_files').select('*').order('created_at', { ascending: false }),
        adminClient
          .from('project_activity')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(120),
        adminClient.from('payment_records').select('*').order('paid_at', { ascending: false }),
        adminClient
          .from('support_ticket_messages')
          .select('*, sender:profiles!support_ticket_messages_sender_id_fkey(full_name, role)')
          .order('created_at', { ascending: true }),
        adminClient
          .from('notifications')
          .select('*')
          .eq('user_id', req.authUser!.id)
          .order('created_at', { ascending: false })
          .limit(40),
      ]);

      if (profilesRes.error || projectsRes.error) {
        res.status(500).json({
          error:
            profilesRes.error?.message ||
            projectsRes.error?.message ||
            'Failed to load admin overview.',
        });
        return;
      }

      const migration004Applied =
        !isMissingSchemaError(paymentsRes.error) &&
        !isMissingSchemaError(ticketMsgsRes.error) &&
        !isMissingSchemaError(notificationsRes.error);

      res.json({
        profiles: profilesRes.data ?? [],
        projects: projectsRes.data ?? [],
        requirements: reqsRes.data ?? [],
        quotations: quotesRes.data ?? [],
        tickets: ticketsRes.data ?? [],
        files: filesRes.data ?? [],
        activity: activityRes.data ?? [],
        payments: paymentsRes.error ? [] : (paymentsRes.data ?? []),
        ticketMessages: ticketMsgsRes.error ? [] : (ticketMsgsRes.data ?? []),
        notifications: notificationsRes.error ? [] : (notificationsRes.data ?? []),
        migration004Applied,
      });
    }
  );

  app.get(
    '/api/admin/projects',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data, error } = await adminClient
        .from('projects')
        .select('*, project_requirements(*)')
        .order('created_at', { ascending: false });

      if (error) {
        res.status(500).json({ error: 'Failed to load all projects.' });
        return;
      }

      res.json({ projects: data ?? [] });
    }
  );

  app.patch(
    '/api/admin/projects/:id',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const {
        status,
        assignedDeveloperId,
        assignedManagerId,
        internalNotes,
        customerUpdateMessage,
      } = req.body as {
        status?: DbProjectStatus;
        assignedDeveloperId?: string | null;
        assignedManagerId?: string | null;
        internalNotes?: string | null;
        customerUpdateMessage?: string;
      };

      const { data: existing, error: fetchErr } = await adminClient
        .from('projects')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (fetchErr || !existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      if (status !== undefined) {
        if (!VALID_STATUSES.includes(status)) {
          res.status(400).json({ error: 'Invalid project status code.' });
          return;
        }
        if (!isValidAdminStatusTransition(existing.status as DbProjectStatus, status)) {
          res.status(400).json({
            error: `Invalid workflow transition from ${existing.status} to ${status}.`,
          });
          return;
        }
      }

      if (assignedDeveloperId) {
        const { data: devProfile } = await adminClient
          .from('profiles')
          .select('id, role, full_name')
          .eq('id', assignedDeveloperId)
          .maybeSingle();

        if (!devProfile || devProfile.role !== 'DEVELOPER') {
          res.status(400).json({ error: 'Assigned developer must have role DEVELOPER.' });
          return;
        }
      }

      const updatePayload: Record<string, unknown> = {};
      if (status !== undefined) updatePayload.status = status;
      if (assignedDeveloperId !== undefined) updatePayload.assigned_developer_id = assignedDeveloperId || null;
      if (assignedManagerId !== undefined) updatePayload.assigned_manager_id = assignedManagerId || null;
      if (internalNotes !== undefined) updatePayload.internal_notes = internalNotes;

      let { data: updated, error: updErr } = await adminClient
        .from('projects')
        .update(updatePayload)
        .eq('id', req.params.id)
        .select('*')
        .single();

      // Gracefully retry without internal_notes if migration 004 hasn't been applied yet
      if (updErr && isMissingSchemaError(updErr) && 'internal_notes' in updatePayload) {
        delete updatePayload.internal_notes;
        const retry = await adminClient
          .from('projects')
          .update(updatePayload)
          .eq('id', req.params.id)
          .select('*')
          .single();
        updated = retry.data;
        updErr = retry.error;
      }

      if (updErr || !updated) {
        res.status(400).json({ error: updErr?.message || 'Failed to update project.' });
        return;
      }

      if (status !== undefined && status !== existing.status) {
        await adminClient.from('project_activity').insert({
          project_id: existing.id,
          actor_id: req.authUser!.id,
          action_type: 'STATUS_CHANGED',
          description: `Admin changed status from ${existing.status} to ${status}`,
        });

        await safeCreateNotification(adminClient, {
          userId: existing.customer_id as string,
          projectId: existing.id as string,
          title: `Project Stage Updated: ${existing.name}`,
          body: `Your project ${existing.project_code} moved to ${status}.`,
          eventType: 'STATUS_CHANGED',
        });
      }

      if (
        assignedDeveloperId !== undefined &&
        assignedDeveloperId !== existing.assigned_developer_id
      ) {
        await adminClient.from('project_activity').insert({
          project_id: existing.id,
          actor_id: req.authUser!.id,
          action_type: 'DEVELOPER_ASSIGNED',
          description: assignedDeveloperId
            ? `Admin assigned developer (${assignedDeveloperId}) to ${existing.project_code}`
            : `Admin unassigned developer from ${existing.project_code}`,
        });

        if (assignedDeveloperId) {
          await safeCreateNotification(adminClient, {
            userId: assignedDeveloperId,
            projectId: existing.id as string,
            title: `New Project Assigned: ${existing.project_code}`,
            body: `You have been assigned to "${existing.name}" (${existing.project_type}).`,
            eventType: 'DEVELOPER_ASSIGNED',
          });
        }
      }

      const trimmedMsg =
        typeof customerUpdateMessage === 'string' ? customerUpdateMessage.trim() : '';
      if (trimmedMsg.length > 0) {
        await adminClient.from('project_messages').insert({
          project_id: existing.id,
          sender_id: req.authUser!.id,
          body: trimmedMsg,
        });
        await adminClient.from('project_activity').insert({
          project_id: existing.id,
          actor_id: req.authUser!.id,
          action_type: 'ADMIN_UPDATE',
          description: `Admin posted customer update: ${trimmedMsg}`,
        });
        await safeCreateNotification(adminClient, {
          userId: existing.customer_id as string,
          projectId: existing.id as string,
          title: `New Team Update: ${existing.name}`,
          body: trimmedMsg,
          eventType: 'PROJECT_MESSAGE',
        });
      }

      res.json({ project: updated });
    }
  );

  // Backwards-compatible assignment endpoint
  app.patch(
    '/api/admin/projects/:id/assign',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { assignedDeveloperId, assignedManagerId, status } = req.body as {
        assignedDeveloperId?: string | null;
        assignedManagerId?: string | null;
        status?: string;
      };

      if (status !== undefined && !VALID_STATUSES.includes(status as DbProjectStatus)) {
        res.status(400).json({ error: 'Invalid project status code.' });
        return;
      }

      const updatePayload: Record<string, unknown> = {};
      if (assignedDeveloperId !== undefined) updatePayload.assigned_developer_id = assignedDeveloperId;
      if (assignedManagerId !== undefined) updatePayload.assigned_manager_id = assignedManagerId;
      if (status !== undefined) updatePayload.status = status;

      const { data, error } = await adminClient
        .from('projects')
        .update(updatePayload)
        .eq('id', req.params.id)
        .select()
        .single();

      if (error) {
        res.status(400).json({ error: error.message || 'Failed to update project assignment.' });
        return;
      }

      res.json({ project: data });
    }
  );

  app.post(
    '/api/admin/quotations',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const {
        projectId,
        proposedPriceInr,
        estimatedDelivery,
        scopeSummary,
        deliverables,
        paymentTerms,
        notes,
      } = req.body as {
        projectId?: string;
        proposedPriceInr?: number;
        estimatedDelivery?: string;
        scopeSummary?: string;
        deliverables?: string[];
        paymentTerms?: string;
        notes?: string;
      };

      const price = Number(proposedPriceInr);
      if (!projectId || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Valid projectId and positive proposedPriceInr are required.' });
        return;
      }
      if (!estimatedDelivery || estimatedDelivery.trim().length < 2) {
        res.status(400).json({ error: 'Estimated delivery timeline is required.' });
        return;
      }
      if (!scopeSummary || scopeSummary.trim().length < 5) {
        res.status(400).json({ error: 'Project scope summary (min 5 chars) is required.' });
        return;
      }

      const { data: project, error: projErr } = await adminClient
        .from('projects')
        .select('id, name, project_code, customer_id, status')
        .eq('id', projectId)
        .maybeSingle();

      if (projErr || !project) {
        res.status(404).json({ error: 'Target project not found.' });
        return;
      }

      const { data: existingQuotes } = await adminClient
        .from('quotations')
        .select('id, status, version')
        .eq('project_id', project.id);

      const nextVersion = (existingQuotes?.length ?? 0) + 1;
      const cleanDeliverables = Array.isArray(deliverables)
        ? deliverables.map((d) => String(d).trim()).filter(Boolean)
        : [];

      const fullPayload: Record<string, unknown> = {
        project_id: project.id,
        customer_id: project.customer_id,
        issued_by: req.authUser!.id,
        proposed_price_inr: price,
        estimated_delivery: estimatedDelivery.trim(),
        scope_summary: scopeSummary.trim(),
        deliverables: cleanDeliverables,
        payment_terms: paymentTerms?.trim() || null,
        notes: notes?.trim() || null,
        version: nextVersion,
      };

      let { data: created, error: insErr } = await adminClient
        .from('quotations')
        .insert(fullPayload)
        .select('*')
        .single();

      // Fallback cleanly if migration 004 quotation columns aren't applied yet
      if (insErr && isMissingSchemaError(insErr)) {
        const retry = await adminClient
          .from('quotations')
          .insert({
            project_id: project.id,
            customer_id: project.customer_id,
            issued_by: req.authUser!.id,
            proposed_price_inr: price,
            estimated_delivery: estimatedDelivery.trim(),
            scope_summary: scopeSummary.trim(),
          })
          .select('*')
          .single();
        created = retry.data;
        insErr = retry.error;
      }

      if (insErr || !created) {
        res.status(400).json({ error: insErr?.message || 'Failed to publish quotation.' });
        return;
      }

      const preQuoteStatuses: DbProjectStatus[] = [
        'REQUEST_SUBMITTED',
        'UNDER_REVIEW',
        'REQUIREMENT_DISCUSSION',
      ];
      if (preQuoteStatuses.includes(project.status as DbProjectStatus)) {
        await adminClient
          .from('projects')
          .update({ status: 'QUOTATION_SENT' })
          .eq('id', project.id);
      }

      await adminClient.from('project_activity').insert({
        project_id: project.id,
        actor_id: req.authUser!.id,
        action_type: 'QUOTATION_CREATED',
        description: `Issued quotation ${created.quotation_code} (v${nextVersion}) for INR ${price}`,
      });

      await safeCreateNotification(adminClient, {
        userId: project.customer_id as string,
        projectId: project.id as string,
        title: `New Quotation Received: ${created.quotation_code}`,
        body: `A quotation of INR ${price.toLocaleString('en-IN')} has been issued for "${project.name}".`,
        eventType: 'QUOTATION_SENT',
      });

      res.status(201).json({ quotation: created });
    }
  );

  app.patch(
    '/api/admin/users/:id/status',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      if (req.params.id === req.authUser!.id) {
        res.status(400).json({ error: 'Admins cannot deactivate their own account.' });
        return;
      }

      const { isActive } = req.body as { isActive?: boolean };
      if (typeof isActive !== 'boolean') {
        res.status(400).json({ error: 'isActive boolean is required.' });
        return;
      }

      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data, error } = await adminClient
        .from('profiles')
        .update({ is_active: isActive })
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error) {
        if (isMissingSchemaError(error)) {
          res.status(400).json({
            error: 'Apply migration 004_admin_developer_workflow.sql to toggle account activation.',
          });
          return;
        }
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ profile: data });
    }
  );

  // Admin-only authoritative role assignment endpoint (never exposed at public signup)
  app.patch(
    '/api/admin/users/:id/role',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      if (req.params.id === req.authUser!.id) {
        res.status(400).json({ error: 'Admins cannot modify their own role from this panel.' });
        return;
      }

      const { role } = req.body as { role?: unknown };
      if (!isValidDbUserRole(role)) {
        res.status(400).json({ error: 'Valid role (CUSTOMER, DEVELOPER, or ADMIN) is required.' });
        return;
      }

      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data, error } = await adminClient
        .from('profiles')
        .update({ role })
        .eq('id', req.params.id)
        .select('*')
        .single();

      if (error || !data) {
        res.status(400).json({ error: error?.message || 'Unable to update user role.' });
        return;
      }

      await safeCreateNotification(adminClient, {
        userId: req.params.id,
        title: 'Account Permissions Updated',
        body: `Your S0 BUILD workspace role has been updated to ${role}.`,
        eventType: 'ROLE_UPDATED',
      });

      res.json({ profile: data });
    }
  );

  app.patch(
    '/api/admin/tickets/:id',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const { status, replyBody } = req.body as {
        status?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
        replyBody?: string;
      };

      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const { data: ticket, error: ticketErr } = await adminClient
        .from('support_tickets')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (ticketErr || !ticket) {
        res.status(404).json({ error: 'Support ticket not found.' });
        return;
      }

      let updatedTicket = ticket;
      if (status && ['OPEN', 'IN_REVIEW', 'RESOLVED'].includes(status)) {
        const { data: upd, error: updErr } = await adminClient
          .from('support_tickets')
          .update({ status })
          .eq('id', req.params.id)
          .select('*')
          .single();

        if (updErr || !upd) {
          res.status(400).json({ error: updErr?.message || 'Failed to update ticket status.' });
          return;
        }
        updatedTicket = upd;
      }

      const trimmedReply = typeof replyBody === 'string' ? replyBody.trim() : '';
      let replyWarning: string | null = null;
      if (trimmedReply.length > 0) {
        const { error: msgErr } = await adminClient.from('support_ticket_messages').insert({
          ticket_id: ticket.id,
          sender_id: req.authUser!.id,
          body: trimmedReply,
        });
        if (msgErr) {
          replyWarning = isMissingSchemaError(msgErr)
            ? 'Ticket status updated, but migration 004 is required for reply threads.'
            : msgErr.message;
        }
      }

      await safeCreateNotification(adminClient, {
        userId: ticket.customer_id as string,
        projectId: (ticket.project_id as string | null) ?? null,
        title: `Support Ticket Updated: ${ticket.ticket_code}`,
        body:
          trimmedReply.length > 0
            ? `Admin replied to "${ticket.subject}".`
            : `Ticket status changed to ${updatedTicket.status}.`,
        eventType: 'SUPPORT_UPDATE',
      });

      res.json({ ticket: updatedTicket, replyWarning });
    }
  );

  app.post(
    '/api/admin/payments',
    requireSupabaseAuth,
    requireRole(['ADMIN']),
    async (req: AuthedRequest, res: Response) => {
      const adminClient = createServerAdminClient() ?? createUserScopedClient(req.accessToken || '');
      if (!adminClient) {
        res.status(503).json({ error: 'Supabase client unavailable.' });
        return;
      }

      const {
        projectId,
        quotationId,
        amountInr,
        paymentMethod,
        paymentReference,
        paymentStatus,
        notes,
      } = req.body as {
        projectId?: string;
        quotationId?: string | null;
        amountInr?: number;
        paymentMethod?: string;
        paymentReference?: string;
        paymentStatus?: 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED';
        notes?: string;
      };

      const amount = Number(amountInr);
      if (!projectId || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Valid projectId and positive amountInr are required.' });
        return;
      }

      const allowedPaymentStatuses = ['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'];
      const statusToSave = paymentStatus && allowedPaymentStatuses.includes(paymentStatus) ? paymentStatus : 'PAID';

      const { data: project, error: projErr } = await adminClient
        .from('projects')
        .select('id, name, project_code, customer_id')
        .eq('id', projectId)
        .maybeSingle();

      if (projErr || !project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      const { data: created, error: insErr } = await adminClient
        .from('payment_records')
        .insert({
          project_id: project.id,
          quotation_id: quotationId || null,
          customer_id: project.customer_id,
          recorded_by: req.authUser!.id,
          amount_inr: amount,
          payment_method: (paymentMethod || 'Bank Transfer / UPI').trim(),
          payment_reference: paymentReference?.trim() || null,
          payment_status: statusToSave,
          notes: notes?.trim() || null,
        })
        .select('*')
        .single();

      if (insErr) {
        if (isMissingSchemaError(insErr)) {
          res.status(400).json({
            error: 'Apply migration 004_admin_developer_workflow.sql to record payment entries.',
          });
          return;
        }
        res.status(400).json({ error: insErr.message });
        return;
      }

      await adminClient.from('project_activity').insert({
        project_id: project.id,
        actor_id: req.authUser!.id,
        action_type: 'PAYMENT_RECORDED',
        description: `Recorded ${statusToSave} payment ${created.payment_code} for INR ${amount}`,
      });

      await safeCreateNotification(adminClient, {
        userId: project.customer_id as string,
        projectId: project.id as string,
        title: `Payment Recorded: ${created.payment_code}`,
        body: `An offline payment record of INR ${amount.toLocaleString('en-IN')} (${statusToSave}) was logged for "${project.name}".`,
        eventType: 'PAYMENT_RECORDED',
      });

      res.status(201).json({ payment: created });
    }
  );

  return app;
}

async function startServer() {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`S0 BUILD server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start S0 BUILD server:', err);
    process.exit(1);
  });
}
