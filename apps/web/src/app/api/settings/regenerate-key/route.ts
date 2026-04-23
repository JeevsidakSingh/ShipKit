import { NextResponse } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * POST /api/settings/regenerate-key
 * Generates a new API key, hashes it, and persists the hash to the users table.
 * The raw key is never returned — only a success message is sent back.
 * @returns 200 with { message } on success; 401 if unauthenticated; 500 on DB error
 */
export async function POST(): Promise<NextResponse> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawKey = `sk-ship-${randomUUID().replace(/-/g, '').slice(0, 32)}`;
  const hashedKey = createHash('sha256').update(rawKey).digest('hex');

  const { error } = await supabase
    .from('users')
    .update({ api_key_hash: hashedKey })
    .eq('id', user.id);

  if (error) {
    return NextResponse.json({ error: 'Failed to update API key' }, { status: 500 });
  }

  return NextResponse.json({ message: 'Key regenerated' }, { status: 200 });
}
