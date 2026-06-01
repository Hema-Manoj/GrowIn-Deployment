/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase/server', async () => {
  const db: Record<string, any[]> = {
    roles: [],
    role_skillsets: [],
  };

  const clone = (value: any) => JSON.parse(JSON.stringify(value));

  function makeClient() {
    return {
      from(table: string) {
        const chain: any = {
          _table: table,
          _filters: [] as ((row: any) => boolean)[],
          _payload: null as any,
          _inserted: [] as any[],
          _selected: false,
          select() {
            this._selected = true;
            return this;
          },
          eq(col: string, val: any) {
            this._filters.push((row: any) => row[col] === val);
            return this;
          },
          order() { return this; },
          async single() {
            const rows = (db[this._table] ?? []).filter((row) => this._filters.every((fn: any) => fn(row)));
            return { data: clone(rows[0] ?? null), error: null };
          },
          update(payload: any) {
            this._payload = payload;
            return this;
          },
          insert(payload: any) {
            const records = Array.isArray(payload) ? payload : [payload];
            this._inserted = records.map((record) => ({
              ...record,
              id: record.id ?? `role-${Math.random().toString(36).slice(2, 8)}`,
              created_at: record.created_at ?? new Date().toISOString(),
              updated_at: record.updated_at ?? new Date().toISOString(),
              role_skillsets: record.role_skillsets ?? [],
            }));
            db[this._table] = db[this._table] ?? [];
            db[this._table].push(...this._inserted.map(clone));
            return this;
          },
          then(resolve: any, reject: any) {
            try {
              if (this._payload) {
                const rows = db[this._table] ?? [];
                for (let i = 0; i < rows.length; i++) {
                  if (this._filters.every((fn: any) => fn(rows[i]))) {
                    rows[i] = { ...rows[i], ...this._payload, updated_at: new Date().toISOString() };
                  }
                }
                resolve({ data: null, error: null });
                return;
              }

              if (this._selected) {
                const rows = (db[this._table] ?? []).filter((row) => this._filters.every((fn: any) => fn(row)));
                resolve({ data: clone(rows), error: null });
                return;
              }

              resolve({ data: null, error: null });
            } catch (err) {
              reject(err);
            }
          },
        };

        chain.single = async function () {
          if (this._inserted.length > 0) {
            const inserted = this._inserted[0];
            return { data: clone(inserted), error: null };
          }

          const rows = (db[this._table] ?? []).filter((row) => this._filters.every((fn: any) => fn(row)));
          return { data: clone(rows[0] ?? null), error: null };
        };

        chain.update = function (payload: any) {
          this._payload = payload;
          return this;
        };

        return chain;
      },
    };
  }

  return {
    createAuthorizedAdminContext: async () => ({ user: { id: 'user-1' }, admin: makeClient() }),
    __test_db: db,
  };
});

import * as RolesRoute from '@/app/api/users/me/roles/route';

function makeReq(body: any) {
  return {
    json: async () => body,
  } as any;
}

async function getMockDb() {
  const mocked = await import('@/lib/supabase/server');
  return (mocked as any).__test_db as Record<string, any[]>;
}

beforeEach(async () => {
  const db = await getMockDb();
  db.roles.length = 0;
  db.role_skillsets.length = 0;
});

describe('Roles API integration (mocked Supabase)', () => {
  it('demotes existing current roles when creating a new current role', async () => {
    const db = await getMockDb();
    const expectedEndDate = new Date().toISOString().slice(0, 10);

    db.roles.push({
      id: 'role-old',
      user_id: 'user-1',
      title: 'Software Engineer',
      company: 'Old Co',
      company_type: null,
      domain: 'engineering',
      location: 'Remote',
      employment_type: 'full_time',
      status: 'current',
      start_date: '2024-01-01',
      end_date: null,
      description: null,
      target_next_role: null,
      gap_cache_id: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      role_skillsets: [],
    });

    const res = await RolesRoute.POST(makeReq({
      title: 'Senior Engineer',
      company: 'New Co',
      start_date: '2025-02-01',
      status: 'current',
      employment_type: 'full_time',
      company_type: 'startup',
      domain: 'engineering',
      location: 'Hybrid',
      description: 'New role',
      target_next_role: 'Staff Engineer',
    }) as any);

    const json = await (res as Response).json();

    expect((res as Response).status).toBe(201);
    expect(json.title).toBe('Senior Engineer');

    const oldRole = db.roles.find((role) => role.id === 'role-old');
    expect(oldRole.status).toBe('past');
    expect(oldRole.end_date).toBe(expectedEndDate);

    const newRole = db.roles.find((role) => role.title === 'Senior Engineer');
    expect(newRole.status).toBe('current');
    expect(newRole.end_date).toBeNull();
  });
});