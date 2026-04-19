import crypto from 'crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { supabase } from '../db/supabase';

const UserRowSchema = z.object({
  id: z.string(),
  plan: z.string(),
  scans_this_month: z.number(),
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user: { id: string; plan: string; scansThisMonth: number };
    }
  }
}

/**
 * Express middleware that verifies a Bearer API key from the Authorization header.
 * SHA-256 hashes the key, queries Supabase `users` table, and attaches `req.user`.
 * @param req - Express request object
 * @param res - Express response object
 * @param next - Express next function
 */
export const verifyApiKey: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing API key' });
    return;
  }

  const key = authHeader.slice('Bearer '.length);
  const keyHash = crypto.createHash('sha256').update(key).digest('hex');

  const { data, error } = await supabase
    .from('users')
    .select('id, plan, scans_this_month')
    .eq('api_key_hash', keyHash)
    .single();

  if (error && error.code !== 'PGRST116') {
    // PGRST116 = no rows found — that's expected "not found", not a DB error
    res.status(503).json({ error: 'Service temporarily unavailable' });
    return;
  }
  if (!data) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  const user = UserRowSchema.parse(data);
  req.user = {
    id: user.id,
    plan: user.plan,
    scansThisMonth: user.scans_this_month,
  };

  next();
};
