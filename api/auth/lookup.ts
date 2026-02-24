import { VercelRequest, VercelResponse } from '@vercel/node';
import { createPool } from '@neondatabase/serverless';
import fetch from 'node-fetch';

const pool = createPool(process.env.NEON_DATABASE_URL || '');

async function getUserFromToken(token?: string) {
  if (!token) return null;
  const SUPABASE_URL = process.env.SUPABASE_URL;
  if (!SUPABASE_URL) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return res.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  const { identifier } = req.body || {};
  if (!identifier) return res.status(400).json({ error: 'missing identifier' });

  try {
    // Try workers table first
    const { rows: workers } = await pool.query('SELECT id, role, type, fullname, username, email, password FROM workers WHERE username = $1 OR email = $1 LIMIT 1', [identifier]);
    if (workers && workers.length > 0) return res.status(200).json({ type: 'worker', data: workers[0] });

    // Try profiles table
    const { rows: profiles } = await pool.query('SELECT id, username, email, role FROM profiles WHERE username = $1 LIMIT 1', [identifier]);
    if (profiles && profiles.length > 0) return res.status(200).json({ type: 'profile', data: profiles[0] });

    return res.status(404).json({ error: 'not found' });
  } catch (err: any) {
    console.error('lookup error', err?.message || err);
    return res.status(500).json({ error: 'lookup failed' });
  }
}
