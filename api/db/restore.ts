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
  const authHeader = (req.headers.authorization || '') as string;
  const token = authHeader.split(' ')[1];
  const user = await getUserFromToken(token);
  if (!user?.id) return res.status(401).json({ error: 'unauthenticated' });

  const data = req.body;
  if (!data || typeof data !== 'object') return res.status(400).json({ error: 'invalid payload' });

  // Truncate then insert in dependency-safe order
  const tableOrder = ['worker_transactions','worker_payments','vehicle_expenses','inspections','sales','receipts','expenses','store_expenses','purchases','vehicles','suppliers','workers','profiles','showroom_config'];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const t of tableOrder) {
      if (!(t in data)) continue;
      // Truncate table
      await client.query(`TRUNCATE TABLE ${t} RESTART IDENTITY CASCADE`);
      const rows = data[t];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      // Build insert statement
      const keys = Object.keys(rows[0]);
      const cols = keys.map(k => `"${k}"`).join(', ');
      const valuePlaceholders = rows.map((r, i) => '(' + keys.map((_, j) => `$${i * keys.length + j + 1}`).join(',') + ')').join(',');
      const params: any[] = [];
      for (const r of rows) keys.forEach(k => params.push(r[k]));
      const sql = `INSERT INTO ${t} (${cols}) VALUES ${valuePlaceholders}`;
      await client.query(sql, params);
    }
    await client.query('COMMIT');
    return res.status(200).json({ ok: true });
  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('restore error', err?.message || err);
    return res.status(500).json({ error: 'restore failed' });
  } finally {
    client.release();
  }
}
