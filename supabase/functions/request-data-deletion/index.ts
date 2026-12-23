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
    const name = String(body.name ?? '').trim().slice(0, 160);
    const mobile = normalizeMobile(body.mobile);
    const email = String(body.email ?? '').trim().slice(0, 254);
    const details = String(body.details ?? '').trim().slice(0, 2000);
    if (name.length < 2 || (!isValidMobile(mobile) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return json(req, { error: 'Enter your name and either a valid mobile or email.' }, 400);
    }
    const supabase = serviceClient();
    const allowed = await enforceRateLimit(supabase, 'deletion-request', clientIp(req), 5, 60);
    if (!allowed) return json(req, { error: 'Too many requests. Please contact support.' }, 429);
    const { error } = await supabase.from('data_deletion_requests').insert({
      name,
      mobile: isValidMobile(mobile) ? mobile : null,
      email: email || null,
      details,
    });
    if (error) throw error;
    return json(req, { ok: true }, 201);
  } catch (error) {
    console.error('request-data-deletion failed', error);
    return json(req, { error: 'Request could not be sent. Please contact support.' }, 500);
  }
});
