import { describe, it, expect } from 'vitest';
import { checkMissingAuth } from '../auth.js';

const ROUTE_PATH = 'app/api/users/route.ts';
const NON_ROUTE_PATH = 'app/lib/utils.ts';

const unprotectedRoute = `
export async function GET(request: Request) {
  const users = await db.query('SELECT * FROM users');
  return Response.json(users);
}
`;

const protectedRoute = `
import { getServerSession } from 'next-auth';
export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) return new Response('Unauthorized', { status: 401 });
  const users = await db.query('SELECT * FROM users');
  return Response.json(users);
}
`;

const nonRouteFile = `
export async function GET(request: Request) {
  return Response.json({ ok: true });
}
`;

describe('checkMissingAuth', () => {
  it('flags a route handler with no auth call', () => {
    const findings = checkMissingAuth(ROUTE_PATH, unprotectedRoute);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.ruleId).toBe('missing-route-auth');
    expect(findings[0]?.severity).toBe('high');
    expect(findings[0]?.category).toBe('auth');
  });

  it('does NOT flag a route that calls getServerSession()', () => {
    const findings = checkMissingAuth(ROUTE_PATH, protectedRoute);
    expect(findings).toHaveLength(0);
  });

  it('does NOT flag a non-route file even with exported GET function', () => {
    const findings = checkMissingAuth(NON_ROUTE_PATH, nonRouteFile);
    expect(findings).toHaveLength(0);
  });

  it('flags POST handler without auth', () => {
    const source = `
export async function POST(request: Request) {
  const body = await request.json();
  await db.insert(body);
  return Response.json({ ok: true });
}
`;
    const findings = checkMissingAuth(ROUTE_PATH, source);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]?.message).toContain('POST');
  });

  it('does NOT flag a route that calls auth()', () => {
    const source = `
import { auth } from '@/lib/auth';
export async function DELETE(request: Request) {
  const session = auth();
  if (!session) return new Response('Forbidden', { status: 403 });
  await db.delete();
  return Response.json({ ok: true });
}
`;
    const findings = checkMissingAuth(ROUTE_PATH, source);
    expect(findings).toHaveLength(0);
  });
});
