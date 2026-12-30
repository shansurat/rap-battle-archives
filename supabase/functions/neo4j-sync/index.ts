import { createClient } from '@supabase/supabase-js';

const PULSO_URL = (Deno.env.get('PULSO_URL') || '').trim().replace(/\/$/, '');
const PULSO_WEBHOOK_SECRET = (
  Deno.env.get('PULSO_WEBHOOK_SECRET') ||
  Deno.env.get('WEBHOOK_SECRET') ||
  Deno.env.get('CRON_SECRET') ||
  ''
).trim();

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    : null;

interface WebhookMeta {
  table: string;
  type: string;
  recordId: string | null;
}

function extractWebhookMeta(rawBody: string): WebhookMeta {
  try {
    const parsed = JSON.parse(rawBody) as {
      table?: unknown;
      type?: unknown;
      record?: Record<string, unknown> | null;
      old_record?: Record<string, unknown> | null;
    };
    const table = typeof parsed.table === 'string' && parsed.table.trim() ? parsed.table.trim() : 'unknown';
    const type = typeof parsed.type === 'string' && parsed.type.trim() ? parsed.type.trim() : 'unknown';
    const rawId =
      parsed.record?.id ??
      parsed.old_record?.id ??
      parsed.record?.battle_id ??
      parsed.old_record?.battle_id ??
      parsed.record?.event_id ??
      parsed.old_record?.event_id ??
      null;
    const recordId = typeof rawId === 'string' && rawId.trim() ? rawId.trim() : null;
    return { table, type, recordId };
  } catch {
    return { table: 'unknown', type: 'unknown', recordId: null };
  }
}

async function logForwardError(meta: WebhookMeta, errorMessage: string): Promise<void> {
  if (!supabase) return;
  try {
    const safeUuid = meta.recordId && UUID_RE.test(meta.recordId) ? meta.recordId : null;
    const note = !safeUuid && meta.recordId ? `target=${meta.recordId}` : null;
    const combinedMessage = [errorMessage, note].filter(Boolean).join(' | ') || null;

    const { error } = await supabase.from('neo4j_sync_logs').insert({
      table_name: meta.table,
      operation_type: `PROXY_${meta.type}`,
      status: 'ERROR',
      record_id: safeUuid,
      error_message: combinedMessage,
    });
    if (error) {
      console.warn('[neo4j-sync proxy] Failed to write neo4j_sync_logs row:', error.message);
    }
  } catch (err) {
    console.warn('[neo4j-sync proxy] Failed to write neo4j_sync_logs row:', err);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      headers: { 'Content-Type': 'application/json' },
      status: 405,
    });
  }

  // Read request body once so metadata is preserved cleanly on forwarding errors
  const rawBody = await req.text();
  const meta = extractWebhookMeta(rawBody);

  if (!PULSO_URL || !PULSO_WEBHOOK_SECRET) {
    const missing = [
      !PULSO_URL ? 'PULSO_URL' : null,
      !PULSO_WEBHOOK_SECRET ? 'PULSO_WEBHOOK_SECRET (or WEBHOOK_SECRET)' : null,
    ]
      .filter(Boolean)
      .join(', ');
    const message = `neo4j-sync proxy missing Edge Function secrets: ${missing}`;
    console.error(`[neo4j-sync proxy] ${message}`);
    await logForwardError(meta, message);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 500,
    });
  }

  try {
    const response = await fetch(`${PULSO_URL}/api/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${PULSO_WEBHOOK_SECRET}`,
      },
      body: rawBody,
      signal: AbortSignal.timeout(18_000),
    });

    const responseText = await response.text();

    // Pulso logs its own 503 sync errors into neo4j_sync_logs; only log proxy/auth/gateway errors here
    if (!response.ok && response.status !== 503) {
      const detail = responseText.slice(0, 300) || response.statusText;
      await logForwardError(meta, `Pulso /api/sync returned HTTP ${response.status}: ${detail}`);
    }

    return new Response(responseText || JSON.stringify({ ok: response.ok }), {
      headers: { 'Content-Type': 'application/json' },
      status: response.status,
    });
  } catch (err) {
    const message = `Failed to reach Pulso /api/sync: ${err instanceof Error ? err.message : String(err)}`;
    console.error(`[neo4j-sync proxy] ${message}`);
    await logForwardError(meta, message);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 502,
    });
  }
});
