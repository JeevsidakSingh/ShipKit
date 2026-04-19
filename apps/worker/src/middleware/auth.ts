import crypto from 'crypto';
import type { RequestHandler } from 'express';
import { supabase } from '../db/supabase';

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

  const { data } = await supabase
    .from('users')
    .select('id, plan, scans_this_month')
    .eq('api_key_hash', keyHash)
    .single();

  if (!data) {
    res.status(401).json({ error: 'Invalid API key' });
    return;
  }

  req.user = {
    id: data.id as string,
    plan: data.plan as string,
    scansThisMonth: data.scans_this_month as number,
  };

  next();
};
