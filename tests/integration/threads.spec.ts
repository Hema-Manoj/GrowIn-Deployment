/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const { callEdgeFunctionMock, triggerReEmbedMock } = vi.hoisted(() => ({
  callEdgeFunctionMock: vi.fn(),
  triggerReEmbedMock: vi.fn(),
}));

// Use the same import specifiers the app uses so mocking works
vi.mock('@/lib/supabase/server', async () => {
  // In-memory fake DB
  const db: Record<string, any[]> = {
    users: [],
    threads: [],
    thread_sections: [],
  };

  // Simple helper to clone rows
  const clone = (x: any) => JSON.parse(JSON.stringify(x));

  function makeClient() {
    return {
      from(table: string) {
        const self = {
          _table: table,
          _filters: [] as ((r: any) => boolean)[],
          _selectCols: null as string | null,
          _headCount: false,
          select(cols?: string, opts?: any) {
            this._selectCols = cols ?? null;
            if (opts && opts.head === true && opts.count === 'exact') this._headCount = true;
            return this;
          },
          eq(col: string, val: any) {
            this._filters.push((r: any) => r[col] === val);
            return this;
          },
          in(col: string, vals: any[]) {
            this._filters.push((r: any) => vals.includes(r[col]));
            return this;
          },
          order() { return this; },
          range() { return this; },
          async single() {
            const rows = (db[this._table] || []).filter((r) => this._filters.every((f) => f(r)));
            if (this._headCount) return { count: rows.length, data: null, error: null };
            const row = rows[0] ?? null;
            return { data: clone(row), error: null };
          },
          insert(payload: any) {
            const arr = Array.isArray(payload) ? payload : [payload];
            const created: any[] = [];
            for (const p of arr) {
              const id = p.id ?? Math.random().toString(36).slice(2, 9);
              const rec = { ...p, id, created_at: new Date().toISOString() };
              db[this._table] = db[this._table] || [];
              db[this._table].push(rec);
              created.push(clone(rec));
            }
            // Return chainable object to support .select(...).single() chaining used by Supabase client
            const chain = {
              _created: created,
              select() { return this; },
              async single() { return { data: this._created.length === 1 ? this._created[0] : this._created, error: null }; },
            } as any;
            return chain;
          },
          update(payload: any) {
            const parentFilters = this._filters;
            const table = this._table;
            const chain: any = {
              _payload: payload,
              _filters: [...parentFilters],
              _table: table,
              _selectCols: null as string | null,
              select(cols?: string) { this._selectCols = cols ?? null; return this; },
              eq(col: string, val: any) { this._filters.push((r: any) => r[col] === val); return this; },
              in(col: string, vals: any[]) { this._filters.push((r: any) => vals.includes(r[col])); return this; },
              async single() {
                const rowsNow = db[this._table] || [];
                const updatedNow: any[] = [];
                for (let i = 0; i < rowsNow.length; i++) {
                  const r = rowsNow[i];
                  if (this._filters.every((f: any) => f(r))) {
                    rowsNow[i] = { ...r, ...this._payload } as any;
                    updatedNow.push(clone(rowsNow[i]));
                  }
                }
                return { data: updatedNow.length === 1 ? updatedNow[0] : updatedNow, error: null };
              },
            };
            // thenable behavior so callers can 'await' the update chain directly
            chain.then = function (resolve: any, reject: any) {
              try {
                const rowsNow = db[table] || [];
                const updatedNow: any[] = [];
                for (let i = 0; i < rowsNow.length; i++) {
                  const r = rowsNow[i];
                  if (chain._filters.every((f: any) => f(r))) {
                    rowsNow[i] = { ...r, ...chain._payload } as any;
                    updatedNow.push(clone(rowsNow[i]));
                  }
                }
                resolve({ data: updatedNow.length === 1 ? updatedNow[0] : updatedNow, error: null });
              } catch (e) { reject(e); }
            };
            return chain;
          },
          async delete() {
            const rows = db[this._table] || [];
            const remaining = rows.filter((r) => !this._filters.every((f) => f(r)));
            db[this._table] = remaining;
            return { data: null, error: null };
          },
        };
        // Make the query object thenable so `await supabase.from(...).select(...).eq(...)`
        // returns a Postgrest-like response { data, error } or { count, data, error }.
        (self as any).then = function (resolve: any, reject: any) {
          try {
            const rows = (db[this._table] || []).filter((r: any) => this._filters.every((f: any) => f(r)));
            if (this._headCount) return resolve({ count: rows.length, data: null, error: null });
            let out = rows.map(clone);
            if (this._selectCols) {
              const cols = this._selectCols.split(",").map((s: string) => s.trim());
              out = out.map((r: any) => {
                const o: any = {};
                for (const c of cols) {
                  // if column not present, leave undefined (similar to supabase behavior)
                  o[c] = r[c];
                }
                return o;
              });
            }
            resolve({ data: out, error: null });
          } catch (e) {
            reject(e);
          }
        };
        return self;
      },
    };
  }

  // Export mocked functions
  return {
    createClient: async () => ({
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
      },
    }),
    createAuthorizedAdminContext: async () => ({ user: { id: 'user-1' }, admin: makeClient() }),
    createAdminClient: () => makeClient(),
    triggerReEmbed: triggerReEmbedMock,
    callEdgeFunction: callEdgeFunctionMock,
    __test_db: db,
  };
});

// Import handlers after mock is registered
import * as ThreadsRoute from '@/app/api/threads/route';
import * as PublishRoute from '@/app/api/threads/[thread_id]/publish/route';
import * as ThreadDetailRoute from '@/app/api/threads/[thread_id]/route';
import * as QuestionsRoute from '@/app/api/threads/[thread_id]/questions/route';
import * as FollowsRoute from '@/app/api/follows/route';

// Helper to construct a minimal NextRequest-like object
function makeReq(body?: any) {
  return {
    json: async () => body,
    headers: new Map(),
    url: "http://localhost/",
    // keep other fields minimal — route handlers use only json()
  } as any;
}

async function getMockDb() {
  const mocked = await import('@/lib/supabase/server');
  return (mocked as any).__test_db as Record<string, any[]>;
}

beforeEach(async () => {
  const db = await getMockDb();
  db.users.length = 0;
  db.threads.length = 0;
  db.thread_sections.length = 0;
  callEdgeFunctionMock.mockReset();
  callEdgeFunctionMock.mockResolvedValue(null);
  triggerReEmbedMock.mockReset();
  triggerReEmbedMock.mockResolvedValue(null);
});

describe('Threads API integration (mocked Supabase)', () => {
  it('creates a draft thread and returns 201', async () => {
    const req = makeReq({ title: 'My test thread' });
    const res = await ThreadsRoute.POST(req as any);
    // Response is a Web Response — parse JSON
    const json = await (res as Response).json();
    expect((res as Response).status).toBe(201);
    expect(json.id).toBeDefined();
    expect(json.title).toBe('My test thread');
  });

  it('unpublished thread: non-pioneers see nothing (404) for questions list', async () => {
    const db = await getMockDb();
    const threadId = 'unpublished-thread';

    db.threads.push({
      id: threadId,
      title: 'Unpublished Thread',
      pioneer_id: 'other-user',
      status: 'draft',
      is_visible: false,
      created_at: new Date().toISOString(),
    });

    (db as any).thread_questions = [
      { id: 'q-u-1', thread_id: threadId, asker_id: 'asker-1', question: 'Q1', status: 'pending', created_at: new Date().toISOString(), users: { id: 'asker-1', name: 'Asker' } }
    ];

    const getRes = await QuestionsRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();
    expect(getRes.status).toBe(404);
    expect(getJson.error).toBeDefined();
  });

  it('published-but-hidden thread: non-pioneer asker sees only their own questions', async () => {
    const db = await getMockDb();
    const threadId = 'published-hidden-qa';

    db.threads.push({
      id: threadId,
      title: 'Hidden Published Thread',
      pioneer_id: 'other-user',
      status: 'published',
      is_visible: false,
      created_at: new Date().toISOString(),
    });

    (db as any).thread_questions = [
      { id: 'q1', thread_id: threadId, asker_id: 'asker-1', question: 'Private to asker-1', status: 'pending', created_at: new Date().toISOString(), users: { id: 'asker-1', name: 'Asker One' } },
      { id: 'q2', thread_id: threadId, asker_id: 'asker-2', question: 'Private to asker-2', status: 'answered', pioneer_answer: 'ok', created_at: new Date().toISOString(), users: { id: 'asker-2', name: 'Asker Two' } },
    ];

    // ...existing code...
    const mocked = await import('@/lib/supabase/server');
    const originalCreateClient = mocked.createClient;
    mocked.createClient = async () =>
      ({
        auth: { getUser: async () => ({ data: { user: { id: 'asker-1' } }, error: null }) },
      } as any);
    // alternatively: jest.spyOn(mocked, 'createClient').mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: 'asker-1' } }, error: null }) } } as any);
 
    const getRes = await QuestionsRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();
 
    // restore
    mocked.createClient = originalCreateClient;
// ...existing code...

    expect(getRes.status).toBe(200);
    expect(getJson.questions).toHaveLength(1);
    expect(getJson.questions[0].id).toBe('q1');
    expect(getJson.questions[0].is_own).toBe(true);
  });

  it('published-visible thread: anonymous sees only answered questions', async () => {
    const db = await getMockDb();
    const threadId = 'published-visible-qa';

    db.threads.push({
      id: threadId,
      title: 'Visible Published Thread',
      pioneer_id: 'other-user',
      status: 'published',
      is_visible: true,
      created_at: new Date().toISOString(),
    });

    (db as any).thread_questions = [
      { id: 'p1', thread_id: threadId, asker_id: 'a1', question: 'Pending Q', status: 'pending', created_at: new Date().toISOString(), users: { id: 'a1', name: 'A1' } },
      { id: 'p2', thread_id: threadId, asker_id: 'a2', question: 'Answered Q', status: 'answered', pioneer_answer: 'Answer', created_at: new Date().toISOString(), users: { id: 'a2', name: 'A2' } },
    ];

    // anonymous default createClient returns null user
    const getRes = await QuestionsRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();

    expect(getRes.status).toBe(200);
    expect(getJson.questions).toHaveLength(1);
    expect(getJson.questions[0].id).toBe('p2');
  });
  it('publishes a draft thread and triggers pioneer identity embedding when missing', async () => {
    const db = await getMockDb();
    const threadId = 'thread-missing-identity';

    db.threads.push({
      id: threadId,
      title: 'Missing identity',
      pioneer_id: 'user-1',
      status: 'draft',
      is_visible: false,
      pioneer_identity_embedding: null,
      created_at: new Date().toISOString(),
    });
    db.thread_sections.push({
      id: 's1',
      thread_id: threadId,
      section_type: 'background',
      content: 'Some content',
      order_index: 0,
      created_at: new Date().toISOString(),
    });

    const publishRes = await PublishRoute.POST(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) });
    const publishJson = await (publishRes as Response).json();

    expect(publishRes.status).toBe(200);
    expect(publishJson.success).toBe(true);
    expect(publishJson.status).toBe('published');
    expect(callEdgeFunctionMock).toHaveBeenCalledWith(
      'embed_pioneer_identity',
      { thread_id: threadId },
      `[embed_pioneer_identity] ${threadId}`
    );
    expect(triggerReEmbedMock).toHaveBeenCalledWith(threadId);

    const savedThread = db.threads.find((thread) => thread.id === threadId);
    expect(savedThread?.status).toBe('published');
    expect(savedThread?.is_visible).toBe(true);
  });

  it('does not trigger pioneer identity embedding when the thread already has one', async () => {
    const db = await getMockDb();
    const threadId = 'thread-with-identity';

    db.threads.push({
      id: threadId,
      title: 'Has identity',
      pioneer_id: 'user-1',
      status: 'draft',
      is_visible: false,
      pioneer_identity_embedding: 'already-there',
      created_at: new Date().toISOString(),
    });
    db.thread_sections.push({
      id: 's1',
      thread_id: threadId,
      section_type: 'background',
      content: 'Some content',
      order_index: 0,
      created_at: new Date().toISOString(),
    });

    const publishRes = await PublishRoute.POST(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) });
    const publishJson = await (publishRes as Response).json();

    expect(publishRes.status).toBe(200);
    expect(publishJson.success).toBe(true);
    expect(callEdgeFunctionMock).not.toHaveBeenCalled();
    expect(triggerReEmbedMock).toHaveBeenCalledWith(threadId);
  });

  it('returns 404 for published-but-non-visible thread to non-owner (GET) and rejects question posting (POST)', async () => {
    const db = await getMockDb();
    const threadId = 'published-hidden';

    db.threads.push({
      id: threadId,
      title: 'Hidden publish',
      pioneer_id: 'other-user',
      status: 'published',
      is_visible: false,
      pioneer_identity_embedding: null,
      created_at: new Date().toISOString(),
    });

    // GET thread detail should be 404 for non-owner
    const getRes = await ThreadDetailRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();
    expect(getRes.status).toBe(404);
    expect(getJson.error).toBeDefined();

    // POST question should reject since thread is not visible
    const postReq = makeReq({ question: 'Is this allowed?' });
    const postRes = await QuestionsRoute.POST(postReq as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const postJson = await (postRes as Response).json();
    expect(postRes.status).toBe(400);
    expect(postJson.error).toBeDefined();
  });

  it('returns sections and only visible questions in thread detail GET', async () => {
    const db = await getMockDb();
    const threadId = 'thread-with-qa';

    db.threads.push({
      id: threadId,
      title: 'Thread with Q&A',
      pioneer_id: 'other-user',
      status: 'published',
      is_visible: true,
      pioneer_identity_embedding: 'present',
      thread_preview: 'Preview',
      created_at: new Date().toISOString(),
    });
    db.users.push({
      id: 'user-1',
      name: 'Pioneer',
      avatar_url: null,
      college: null,
      college_tier: null,
      pioneer_score: 0,
    });
    db.thread_sections.push({
      id: 's1',
      thread_id: threadId,
      section_type: 'background',
      content: 'Background section',
      order_index: 0,
      created_at: new Date().toISOString(),
    });
    db.thread_sections.push({
      id: 's2',
      thread_id: threadId,
      section_type: 'timeline',
      content: 'Timeline section',
      order_index: 1,
      created_at: new Date().toISOString(),
    });
    (db as Record<string, any[]>).thread_questions = [
      {
        id: 'q1',
        thread_id: threadId,
        asker_id: 'asker-1',
        question: 'Visible to all because answered',
        ai_answer: null,
        pioneer_answer: 'Answered by pioneer',
        status: 'answered',
        ai_answer_rating: 'not_rated',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        pioneer_answered_at: new Date().toISOString(),
        answer_embedded_at: null,
        users: { id: 'asker-1', name: 'Asker One', avatar_url: null },
      },
      {
        id: 'q2',
        thread_id: threadId,
        asker_id: 'asker-2',
        question: 'Visible only to asker and pioneer',
        ai_answer: 'AI answer',
        pioneer_answer: null,
        status: 'ai_answered',
        ai_answer_rating: 'not_rated',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        pioneer_answered_at: null,
        answer_embedded_at: null,
        users: { id: 'asker-2', name: 'Asker Two', avatar_url: null },
      },
    ];

    const getRes = await ThreadDetailRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();

    expect(getRes.status).toBe(200);
    expect(getJson.sections).toHaveLength(2);
    expect(getJson.questions).toHaveLength(1);
    expect(getJson.questions[0].id).toBe('q1');
    expect(getJson.questions[0].asker.id).toBe('asker-1');
  });

  it('allows anonymous users to view a public published thread', async () => {
    const db = await getMockDb();
    const threadId = 'public-thread';

    db.threads.push({
      id: threadId,
      title: 'Public Thread',
      pioneer_id: 'other-user',
      status: 'published',
      is_visible: true,
      thread_preview: 'Preview',
      created_at: new Date().toISOString(),
    });

    const getRes = await ThreadDetailRoute.GET(makeReq() as any, { params: Promise.resolve({ thread_id: threadId }) } as any);
    const getJson = await (getRes as Response).json();

    expect(getRes.status).toBe(200);
    expect(getJson.id).toBe(threadId);
    expect(getJson.user_state).toBeUndefined();
  });

  it('GET /api/follows without user_id or auth returns 400', async () => {
    const res = await FollowsRoute.GET(makeReq() as any);
    const json = await (res as Response).json();
    expect(res.status).toBe(400);
    expect(json.error).toBeDefined();
  });
});
