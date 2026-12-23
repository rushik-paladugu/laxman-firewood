import { handleOptions, json, serviceClient } from '../_shared/http.ts';

/**
 * Notification outbox processor.
 *
 * Current foundation behavior:
 * - Requires x-webhook-secret matching NOTIFY_WEBHOOK_SECRET.
 * - Reads setup_pending/pending outbox rows.
 * - If FCM/APNs/SMS/WhatsApp provider secrets are absent, keeps rows as
 *   setup_pending with a clear error. It never marks a message sent without a
 *   provider response.
 *
 * Before enabling real sends, implement provider adapters here:
 * - Android: Firebase Cloud Messaging HTTP v1 (service-account OAuth).
 * - iOS: APNs token auth (.p8 key, team ID, key ID, bundle ID).
 * - SMS/WhatsApp: approved provider + DLT/WhatsApp templates.
 * Store all private keys only as Supabase Edge Function secrets.
 */

type OutboxRow = {
  id: string;
  channel: 'push' | 'sms' | 'whatsapp';
  recipient: string | null;
  payload: Record<string, unknown>;
  attempts: number;
};

function providerConfigured(channel: OutboxRow['channel']): boolean {
  if (channel === 'push') {
    return Boolean(
      Deno.env.get('FCM_SERVICE_ACCOUNT_JSON') ||
      (Deno.env.get('APNS_TEAM_ID') && Deno.env.get('APNS_KEY_ID') && Deno.env.get('APNS_PRIVATE_KEY')),
    );
  }
  if (channel === 'sms') {
    return Boolean(Deno.env.get('MSG91_AUTH_KEY') && Deno.env.get('MSG91_SMS_FLOW_ID'));
  }
  return Boolean(
    Deno.env.get('MSG91_AUTH_KEY') &&
    Deno.env.get('MSG91_WHATSAPP_INTEGRATED_NUMBER') &&
    Deno.env.get('MSG91_WHATSAPP_TEMPLATE_NAME'),
  );
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  const expected = Deno.env.get('NOTIFY_WEBHOOK_SECRET');
  if (!expected || req.headers.get('x-webhook-secret') !== expected) {
    return json(req, { error: 'Unauthorized' }, 401);
  }

  try {
    const supabase = serviceClient();
    const { data, error } = await supabase
      .from('notification_outbox')
      .select('id,channel,recipient,payload,attempts')
      .in('status', ['setup_pending', 'pending', 'failed'])
      .lte('scheduled_at', new Date().toISOString())
      .order('created_at', { ascending: true })
      .limit(50);
    if (error) throw error;

    const rows = (data ?? []) as OutboxRow[];
    let setupPending = 0;
    let readyForAdapter = 0;

    for (const row of rows) {
      if (!providerConfigured(row.channel)) {
        setupPending += 1;
        await supabase.from('notification_outbox').update({
          status: 'setup_pending',
          error: `${row.channel} provider credentials/templates are not configured yet.`,
        }).eq('id', row.id);
      } else {
        // Credentials exist but the provider adapter must be completed and
        // tested with the owner's real Firebase/APNs/provider accounts before
        // any send is attempted. Keep this honest instead of faking success.
        readyForAdapter += 1;
        await supabase.from('notification_outbox').update({
          status: 'setup_pending',
          error: `${row.channel} credentials detected; provider adapter activation/test is still required.`,
        }).eq('id', row.id);
      }
    }

    return json(req, {
      ok: true,
      processed: rows.length,
      setupPending,
      readyForAdapter,
      sent: 0,
      note: 'No message is marked sent without provider confirmation.',
    });
  } catch (error) {
    console.error('notify-new-order failed', error);
    return json(req, { error: 'Notification processing failed.' }, 500);
  }
});
