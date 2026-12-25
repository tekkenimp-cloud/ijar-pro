const TABLE_SCHEMAS: Record<string, readonly string[]> = {
  app_settings: [
    'id',
    'office_name',
    'office_subtitle',
    'owner_name',
    'phone',
    'address',
    'logo_data_url',
    'currency',
    'receipt_footer',
    'default_due_day',
    'whatsapp_reminder_template',
    'pin_enabled',
    'pin_hash',
    'updated_at',
  ],
  buildings: ['id', 'name', 'address', 'floors_count', 'notes', 'created_at', 'updated_at', 'deleted_at'],
  units: [
    'id',
    'building_id',
    'unit_number',
    'unit_type',
    'floor',
    'monthly_rent',
    'electricity_meter',
    'water_meter',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  tenants: [
    'id',
    'unit_id',
    'full_name',
    'phone',
    'alt_phone',
    'id_number',
    'occupation',
    'family_size',
    'check_in_date',
    'check_out_date',
    'monthly_rent',
    'due_day',
    'deposit_amount',
    'deposit_status',
    'status',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  receipt_vouchers: [
    'id',
    'voucher_number',
    'tenant_id',
    'unit_id',
    'building_id',
    'payer_name',
    'unit_label',
    'voucher_type',
    'rent_month',
    'amount',
    'payment_date',
    'payment_method',
    'received_by',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
  cashbox_expenses: [
    'id',
    'voucher_number',
    'building_id',
    'unit_id',
    'category',
    'description',
    'amount',
    'expense_date',
    'payment_method',
    'paid_to',
    'notes',
    'created_at',
    'updated_at',
    'deleted_at',
  ],
};

const BOOL_COLS = new Set(['pin_enabled']);
const DATA_TABLES = ['cashbox_expenses', 'receipt_vouchers', 'tenants', 'units', 'buildings'] as const;

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(),
    },
  });
}

function encodeVal(col: string, v: unknown): unknown {
  if (v === undefined) return null;
  if (BOOL_COLS.has(col)) return v ? 1 : 0;
  return v;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    const method = request.method.toUpperCase();

    try {
      if (path === 'health' && method === 'GET') {
        const names = Object.keys(TABLE_SCHEMAS);
        const batchRes = await env.DB.batch(
          names.map((t) => env.DB.prepare(`SELECT COUNT(*) as cnt FROM ${t}`))
        );
        const counts: Record<string, number> = {};
        names.forEach((t, idx) => {
          const row = (batchRes[idx]?.results?.[0] || {}) as { cnt?: number };
          counts[t] = Number(row.cnt || 0);
        });
        return jsonResponse({
          ok: true,
          backend: 'cloudflare-d1',
          app: env.APP_NAME || 'ijar-pro',
          version: env.LATEST_APP_VERSION || '1.0.0',
          counts,
          ts: new Date().toISOString(),
        });
      }

      if (path === 'version' && method === 'GET') {
        return jsonResponse({
          ok: true,
          app: env.APP_NAME || 'ijar-pro',
          version: env.LATEST_APP_VERSION || '1.0.0',
          ts: new Date().toISOString(),
        });
      }

      if (path === 'sync/pull-all' && method === 'GET') {
        const names = Object.keys(TABLE_SCHEMAS);
        const batchRes = await env.DB.batch(names.map((t) => env.DB.prepare(`SELECT * FROM ${t}`)));
        const tables: Record<string, unknown[]> = {};
        names.forEach((t, idx) => {
          const rows = (batchRes[idx]?.results || []) as Record<string, unknown>[];
          tables[t] = rows.map((r) => {
            const out: Record<string, unknown> = { ...r };
            for (const b of BOOL_COLS) {
              if (b in out && out[b] !== null && out[b] !== undefined) {
                out[b] = Boolean(out[b]);
              }
            }
            return out;
          });
        });
        console.log(JSON.stringify({ event: 'sync_pull_all', tableCount: names.length }));
        return jsonResponse({ ok: true, tables, ts: new Date().toISOString() });
      }

      if (path === 'sync/push-batch' && method === 'POST') {
        const body = (await request.json()) as {
          batches?: Array<{ table: string; rows: Record<string, unknown>[] }>;
        };
        const stmts: D1PreparedStatement[] = [];
        for (const item of body?.batches || []) {
          const cols = TABLE_SCHEMAS[item.table];
          if (!cols || !Array.isArray(item.rows) || item.rows.length === 0) continue;
          const placeholders = cols.map((_, i) => `?${i + 1}`).join(', ');
          const updates = cols
            .filter((c) => c !== 'id')
            .map((c) => `${c} = excluded.${c}`)
            .join(', ');
          const sql = `INSERT INTO ${item.table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updates}`;
          for (const row of item.rows) {
            stmts.push(env.DB.prepare(sql).bind(...cols.map((c) => encodeVal(c, row[c]))));
          }
        }
        for (let i = 0; i < stmts.length; i += 40) {
          await env.DB.batch(stmts.slice(i, i + 40));
        }
        console.log(JSON.stringify({ event: 'sync_push_batch', pushed: stmts.length }));
        return jsonResponse({ ok: true, pushed: stmts.length, ts: new Date().toISOString() });
      }

      if (path === 'sync/clear-business' && method === 'POST') {
        await env.DB.batch(DATA_TABLES.map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
        console.log(JSON.stringify({ event: 'sync_clear_business' }));
        return jsonResponse({ ok: true, ts: new Date().toISOString() });
      }

      return jsonResponse({ error: `Route not found: ${method} /api/${path}` }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal Server Error';
      console.error(JSON.stringify({ event: 'api_error', path, method, error: message }));
      return jsonResponse({ error: message }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
