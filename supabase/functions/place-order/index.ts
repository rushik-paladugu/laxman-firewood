import {
  clientIp,
  enforceRateLimit,
  handleOptions,
  isValidMobile,
  json,
  normalizeMobile,
  serviceClient,
} from '../_shared/http.ts';

const PRODUCT_SLUGS = new Set(['neem', 'babool', 'mango']);
const SOURCES = new Set(['web', 'android', 'ios', 'pwa']);

function text(value: unknown, max = 1000): string {
  return String(value ?? '').trim().slice(0, max);
}

async function verifyTurnstile(req: Request, token: unknown): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) return true; // Optional; rate limits still apply.
  if (!token || typeof token !== 'string') return false;
  const form = new FormData();
  form.set('secret', secret);
  form.set('response', token);
  form.set('remoteip', clientIp(req));
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  const result = await response.json().catch(() => ({ success: false }));
  return result.success === true;
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  try {
    const body = await req.json();
    const mobile = normalizeMobile(body.mobile);
    const deliveryDate = text(body.deliveryDate, 10);
    const items = Array.isArray(body.items) ? body.items : [];

    if (text(body.shopName, 160).length < 2) return json(req, { error: 'Enter shop/customer name.' }, 400);
    if (!isValidMobile(mobile)) return json(req, { error: 'Enter a valid 10-digit Indian mobile number.' }, 400);
    if (text(body.deliveryAddress, 1000).length < 10) return json(req, { error: 'Enter full delivery address.' }, 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) return json(req, { error: 'Select delivery date.' }, 400);
    const todayIndia = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    if (deliveryDate < todayIndia) return json(req, { error: 'Delivery date cannot be in the past.' }, 400);
    if (!text(body.deliveryTime, 120)) return json(req, { error: 'Select delivery time.' }, 400);
    if (!items.length || items.length > 3) return json(req, { error: 'Select at least one wood type.' }, 400);
    const slugs = new Set<string>();
    for (const item of items) {
      if (!PRODUCT_SLUGS.has(item?.productSlug)) return json(req, { error: 'Invalid wood type.' }, 400);
      if (slugs.has(item.productSlug)) return json(req, { error: 'Each wood type can be selected only once.' }, 400);
      slugs.add(item.productSlug);
      if (!text(item?.quantityRange, 30)) return json(req, { error: 'Select approximate quantity range.' }, 400);
    }
    if (text(body.idempotencyKey, 120).length < 12) return json(req, { error: 'Order session expired. Refresh and try again.' }, 400);
    if (!(await verifyTurnstile(req, body.turnstileToken))) {
      return json(req, { error: 'Verification failed. Please try again or call us.' }, 400);
    }

    const supabase = serviceClient();
    const [ipAllowed, mobileAllowed] = await Promise.all([
      enforceRateLimit(supabase, 'place-order-ip', clientIp(req), 30, 60),
      enforceRateLimit(supabase, 'place-order-mobile', mobile, 10, 60),
    ]);
    if (!ipAllowed || !mobileAllowed) {
      return json(req, { error: 'Too many order attempts. Please wait or call us.' }, 429);
    }

    const payload = {
      shopName: text(body.shopName, 160),
      mobile,
      deliveryAddress: text(body.deliveryAddress, 1000),
      deliveryDate,
      deliveryTime: text(body.deliveryTime, 120),
      items: items.map((item: Record<string, unknown>) => ({
        productSlug: item.productSlug,
        quantityRange: text(item.quantityRange, 30),
      })),
      notes: text(body.notes, 1000),
      preferredPayment: text(body.preferredPayment, 120),
      repeatOrder: text(body.repeatOrder, 120),
      source: SOURCES.has(body.source) ? body.source : 'web',
      idempotencyKey: text(body.idempotencyKey, 120),
    };

    const { data, error } = await supabase.rpc('place_order_tx', { payload });
    if (error) {
      console.error('place_order_tx failed', error.message);
      return json(req, { error: 'Order could not be placed. Please call us.' }, 500);
    }

    // Best-effort notification processing. The order is already saved; a
    // notification failure must never roll it back or claim a fake send.
    const notifySecret = Deno.env.get('NOTIFY_WEBHOOK_SECRET');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    if (notifySecret && supabaseUrl) {
      const notify = fetch(`${supabaseUrl}/functions/v1/notify-new-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': notifySecret,
        },
        body: JSON.stringify({ orderCode: data.orderCode }),
      }).catch((notifyError) => console.error('notify-new-order failed', notifyError));
      // @ts-ignore EdgeRuntime is provided by Supabase.
      if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(notify);
    }

    return json(req, data, 201);
  } catch (error) {
    console.error('place-order failed', error);
    return json(req, { error: 'Order could not be placed. Please call us.' }, 500);
  }
});
