/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// This test file mocks '@/lib/supabase/server' tailored for access tests
vi.mock('@/lib/supabase/server', async () => {
  const db: Record<string, any[]> = {
    follows: [
      { id: 'f1', follower_id: 'viewer-1', pioneer_id: 'p1', created_at: new Date().toISOString() },
    ],
    users: [
      { id: 'p1', name: 'Pioneer One', avatar_url: null, college: 'State', college_tier: null, domain: 'software', target_role: 'engineer', pioneer_score: 99 },
    ],
    skillsets: [
      { id: 's1', name: 'JavaScript', category: 'language', created_at: new Date().toISOString() },
      { id: 's2', name: 'React', category: 'framework', created_at: new Date().toISOString() },
    ],
    threads: [
      { id: 't1', pioneer_id: 'p1', status: 'draft', is_visible: false, created_at: new Date().toISOString() },
      { id: 't2', pioneer_id: 'p1', status: 'published', is_visible: true, created_at: new Date().toISOString() },
    ],
    thread_skillsets: [
      { id: 'ts1', thread_id: 't1', skillset_id: 's1', proficiency: null, source: 'self_declared', created_at: new Date().toISOString(), skillsets: { name: 'JavaScript' } },
      { id: 'ts2', thread_id: 't2', skillset_id: 's2', proficiency: null, source: 'self_declared', created_at: new Date().toISOString(), skillsets: { name: 'React' } },
    ],
  };

  const clone = (x: any) => JSON.parse(JSON.stringify(x));

  function makeClient() {
    return {
      from(table: string) {
        const self = {
          _table: table,
          _filters: [] as ((r: any) => boolean)[],
          _selectCols: null as string | null,
          _limit: null as number | null,
          select(cols?: string, opts?: any) {
            this._selectCols = cols ?? null;
            if (opts && opts.head === true && opts.count === 'exact') (this as any)._headCount = true;
            return this;
          },
          ilike(col: string, pattern: string) { this._filters.push((r: any) => (r[col] ?? '').toLowerCase().includes(pattern.replace(/%/g, '').toLowerCase())); return this; },
          eq(col: string, val: any) { this._filters.push((r: any) => r[col] === val); return this; },
          in(col: string, vals: any[]) { this._filters.push((r: any) => vals.includes(r[col])); return this; },
          order() { return this; },
          limit(n: number) { this._limit = n; return this; },
          range() { return this; },
          async then(resolve: any) {
            const rows = (db[this._table] || []).filter((r: any) => this._filters.every((f: any) => f(r)));
            let out = rows.map(clone);
            if (this._selectCols) {
              if (this._table === 'follows' && this._selectCols.includes('users!follows_pioneer_id_fkey')) {
                out = out.map((row: any) => ({
                  pioneer_id: row.pioneer_id,
                  created_at: row.created_at,
                  users: clone((db.users || []).find((u) => u.id === row.pioneer_id) ?? null),
                }));
              } else {
              const cols = this._selectCols.split(',').map((s: string) => s.trim());
              out = out.map((r: any) => {
                const o: any = {};
                for (const c of cols) o[c] = r[c];
                return o;
              });
              }
            }
            resolve({ data: out, error: null });
          },
          async single() {
            const rows = (db[this._table] || []).filter((r: any) => this._filters.every((f: any) => f(r)));
            return { data: clone(rows[0] ?? null), error: null };
          }
        } as any;
        return self;
      }
    } as any;
  }

  return {
    createClient: async () => ({
      ...makeClient(),
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    }),
    createAdminClient: () => makeClient(),
  };
});

import * as SkillsetsRoute from '@/app/api/skillsets/route';
import * as FollowsRoute from '@/app/api/follows/route';
import * as ThreadSkillsetsRoute from '@/app/api/threads/[thread_id]/skillsets/route';

function makeReq(body?: any, url = 'http://localhost/') {
  return { json: async () => body, url, headers: new Map() } as any;
}

describe('Access behavior tests', () => {
  it('GET /api/skillsets returns list to anonymous', async () => {
    const res = await SkillsetsRoute.GET(makeReq() as any);
    const json = await (res as Response).json();
    expect(res.status).toBe(200);
    expect(Array.isArray(json.skillsets)).toBe(true);
    expect(json.skillsets.length).toBeGreaterThan(0);
  });

  it('GET /api/threads/[thread_id]/skillsets returns 404 for hidden thread to anonymous', async () => {
    const res = await ThreadSkillsetsRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: 't1' }) } as any);
    const json = await (res as Response).json();
    expect(res.status).toBe(404);
    expect(json.error).toBeDefined();
  });

  it('GET /api/threads/[thread_id]/skillsets returns list for pioneer', async () => {
    // Mock createClient to return a user p1
    const mocked = await import('@/lib/supabase/server');
    const originalCreateClient = mocked.createClient;
    (mocked as any).createClient = async () => ({
      ...mocked.createAdminClient(),
      auth: { getUser: async () => ({ data: { user: { id: 'p1' } }, error: null }) },
    } as any);

    const res = await ThreadSkillsetsRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: 't1' }) } as any);
    const json = await (res as Response).json();

    // restore
    (mocked as any).createClient = originalCreateClient;

    // pioneer owns t1 -> should return its skillsets
    expect(res.status).toBe(200);
    expect(Array.isArray(json.skillsets)).toBe(true);
  });

  it('GET /api/follows with user_id returns 200 and following entries', async () => {
    const res = await FollowsRoute.GET(makeReq(undefined, 'http://localhost/?user_id=viewer-1') as any);
    const json = await (res as Response).json();

    expect(res.status).toBe(200);
    expect(Array.isArray(json.following)).toBe(true);
    expect(json.total).toBe(1);
    expect(json.following[0].pioneer_id).toBe('p1');
  });
});
