import {
  clientIp,
  enforceRateLimit,
  handleOptions,
  isValidMobile,
  json,
  normalizeMobile,
  serviceClient,
} from '../_shared/http.ts';

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);
  try {
    const body = await req.json();
    const orderCode = String(body.orderCode ?? '').trim().toUpperCase().slice(0, 30);
    const mobile = normalizeMobile(body.mobile);
    if (!/^FW-\d{4,}$/.test(orderCode) || !isValidMobile(mobile)) {
      return json(req, { error: 'Order not found. Check the order code and mobile number.' }, 404);
    }
    const supabase = serviceClient();
    const allowed = await enforceRateLimit(
      supabase,
      'track-order',
      `${clientIp(req)}:${orderCode}`,
      20,
      60,
    );
    if (!allowed) return json(req, { error: 'Too many tracking attempts. Please wait or call us.' }, 429);

    const { data, error } = await supabase.rpc('track_order_tx', {
      p_order_code: orderCode,
      p_mobile: mobile,
    });
    if (error) throw error;
    if (!data) return json(req, { error: 'Order not found. Check the order code and mobile number.' }, 404);
    return json(req, { order: data });
  } catch (error) {
    console.error('track-order failed', error);
    return json(req, { error: 'Tracking is temporarily unavailable. Please call us.' }, 500);
  }
});
