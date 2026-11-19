import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

/**
 * Protected Server-Side Admin Provisioning CLI
 *
 * Reads all configuration and credentials strictly from environment variables:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   ADMIN_PROVISION_EMAIL
 *   ADMIN_PROVISION_PASSWORD
 *   ADMIN_PROVISION_NAME (optional)
 *
 * Usage:
 *   ADMIN_PROVISION_EMAIL="admin@domain" ADMIN_PROVISION_PASSWORD="..." npx tsx scripts/provision-admin.ts
 */
async function main() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const adminEmail = (process.env.ADMIN_PROVISION_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PROVISION_PASSWORD || '';
  const adminName = (process.env.ADMIN_PROVISION_NAME || 'S0 BUILD Administrator').trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in environment.');
  }
  if (!adminEmail || adminPassword.length < 6) {
    throw new Error(
      'ADMIN_PROVISION_EMAIL and ADMIN_PROVISION_PASSWORD (min 6 chars) must be supplied via environment.'
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userList, error: listErr } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    throw new Error(`Failed to list Supabase Auth users: ${listErr.message}`);
  }

  const existing = userList.users.find(
    (u) => (u.email || '').trim().toLowerCase() === adminEmail
  );

  let targetUserId = existing?.id;

  if (!existing) {
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: {
        full_name: adminName,
      },
    });
    if (createErr || !created.user) {
      throw new Error(`Failed to create auth user: ${createErr?.message || 'Unknown error'}`);
    }
    targetUserId = created.user.id;
  } else {
    const { error: updErr } = await adminClient.auth.admin.updateUserById(existing.id, {
      password: adminPassword,
      email_confirm: true,
    });
    if (updErr) {
      throw new Error(`Failed to confirm/update auth user: ${updErr.message}`);
    }
  }

  if (!targetUserId) {
    throw new Error('Unable to resolve provisioned user ID.');
  }

  const { error: profErr } = await adminClient.from('profiles').upsert(
    {
      id: targetUserId,
      email: adminEmail,
      full_name: adminName,
      role: 'ADMIN',
    },
    { onConflict: 'id' }
  );

  if (profErr) {
    throw new Error(`Failed to assign ADMIN role in profiles: ${profErr.message}`);
  }

  console.log(`Provisioned verified ADMIN profile for user ID: ${targetUserId}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
