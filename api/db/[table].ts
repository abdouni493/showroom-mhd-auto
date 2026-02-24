import { VercelRequest, VercelResponse } from '@vercel/node';
import { createPool } from '@neondatabase/serverless';
import fetch from 'node-fetch';

const pool = createPool(process.env.NEON_DATABASE_URL || '');

function isValidIdentifier(name: string) {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
}

async function getUserFromToken(token?: string) {
  if (!token) return null;
  const SUPABASE_URL = process.env.SUPABASE_URL;
  if (!SUPABASE_URL) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const table = Array.isArray(req.query.table) ? req.query.table[0] : req.query.table;
  if (!table || !isValidIdentifier(table)) return res.status(400).json({ error: 'invalid table' });

  const authHeader = (req.headers.authorization || '') as string;
  const token = authHeader.split(' ')[1];
  const user = await getUserFromToken(token);

  if (!user?.id) return res.status(401).json({ error: 'unauthenticated' });

  try {
    if (req.method === 'GET') {
      const id = req.query.id as string | undefined;
      if (id) {
        const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1 LIMIT 1`, [id]);
        return res.status(200).json(rows[0] ?? null);
      }

      // Build simple filters from query params (excluding table and limit)
      const filters: string[] = [];
      const params: any[] = [];
      let idx = 1;
      for (const [k, v] of Object.entries(req.query || {})) {
        if (k === 'limit' || k === 'table') continue;
        if (!isValidIdentifier(k)) continue;
        filters.push(`"${k}" = $${idx}`);
        params.push(v as string);
        idx++;
      }

      const limit = Number(req.query.limit || 100);
      let sql = `SELECT * FROM ${table}`;
      if (filters.length > 0) sql += ' WHERE ' + filters.join(' AND ');
      sql += ` ORDER BY created_at DESC LIMIT $${idx}`;
      params.push(limit);
      const { rows } = await pool.query(sql, params);
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const payload = req.body || {};
      const keys = Object.keys(payload).filter(isValidIdentifier);
      if (keys.length === 0) return res.status(400).json({ error: 'empty payload' });
      const cols = keys.map(k => `"${k}"`).join(', ');
      const vals = keys.map((_, i) => `$${i + 1}`).join(', ');
      const params = keys.map(k => payload[k]);
      const { rows } = await pool.query(`INSERT INTO ${table} (${cols}) VALUES (${vals}) RETURNING *`, params);
      return res.status(201).json(rows[0]);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const payload = req.body || {};
      const id = payload.id || req.query.id;
      if (!id) return res.status(400).json({ error: 'missing id' });
      const keys = Object.keys(payload).filter(k => k !== 'id' && isValidIdentifier(k));
      if (keys.length === 0) return res.status(400).json({ error: 'empty payload' });
      const sets = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');
      const params = keys.map(k => payload[k]).concat([id]);
      const sql = `UPDATE ${table} SET ${sets} WHERE id = $${params.length} RETURNING *`;
      const { rows } = await pool.query(sql, params);
      return res.status(200).json(rows[0] ?? null);
    }

    if (req.method === 'DELETE') {
      const id = req.query.id as string | undefined;
      if (!id) return res.status(400).json({ error: 'missing id' });
      const { rows } = await pool.query(`DELETE FROM ${table} WHERE id = $1 RETURNING *`, [id]);
      return res.status(200).json(rows[0] ?? null);
    }

    return res.status(405).json({ error: 'method not allowed' });
  } catch (err: any) {
    console.error('DB handler error', err?.message || err);
    return res.status(500).json({ error: 'internal' });
  }
}
