#!/usr/bin/env node
/**
 * create_admin.js
 *
 * Creates a Supabase Auth user using the Service Role key and inserts/updates
 * a matching `profiles` row with role='admin'.
 *
 * Usage:
 * 1. Copy `.env.admin.example` to `.env.admin` and fill values (SUPABASE_SERVICE_ROLE_KEY required).
 * 2. Run: `node scripts/create_admin.js`
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { createPool } from '@neondatabase/serverless';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const NEON_DATABASE_URL = process.env.NEON_DATABASE_URL;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@admin.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.admin');
  process.exit(1);
}
if (!NEON_DATABASE_URL) {
  console.error('Error: NEON_DATABASE_URL must be set in .env.admin (or environment)');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

const pool = createPool(NEON_DATABASE_URL);

async function upsertProfileToNeon(id, username, full_name, role) {
  const sql = `INSERT INTO profiles(id, username, full_name, role)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (id) DO UPDATE SET
      username = EXCLUDED.username,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role`;
  const client = await pool.connect();
  try {
    await client.query(sql, [id, username, full_name, role]);
  } finally {
    client.release();
  }
}

async function main() {
  try {
    console.log('Creating admin user:', ADMIN_EMAIL);
    const { data, error } = await supabase.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true
    });
    if (error) {
      console.error('Failed to create user:', error);
      process.exit(1);
    }

    const userId = data?.user?.id;
    if (!userId) {
      console.error('Unexpected response, user id missing:', data);
      process.exit(1);
    }

    console.log('Created auth user with id:', userId);

    // Upsert into Neon `profiles` table directly
    await upsertProfileToNeon(userId, 'admin', 'Administrator', 'admin');

    console.log('Profile upserted for user id:', userId);
    console.log('Done. You can now log in using the app.');
    process.exit(0);
  } catch (e) {
    console.error('Unexpected error:', e);
    process.exit(1);
  }
}

main();
