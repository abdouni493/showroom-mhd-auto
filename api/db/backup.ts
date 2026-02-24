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
  const authHeader = (req.headers.authorization || '') as string;
  const token = authHeader.split(' ')[1];
  const user = await getUserFromToken(token);
  if (!user?.id) return res.status(401).json({ error: 'unauthenticated' });

  const tables = ['purchases','sales','suppliers','workers','expenses','inspections','showroom_config','receipts','vehicle_expenses','worker_transactions','worker_payments'];
  const out: any = {};
  try {
    for (const t of tables) {
      const { rows } = await pool.query(`SELECT * FROM ${t}`);
      out[t] = rows;
    }
    return res.status(200).json(out);
  } catch (err: any) {
    console.error('backup error', err?.message || err);
    return res.status(500).json({ error: 'backup failed' });
  }
}
