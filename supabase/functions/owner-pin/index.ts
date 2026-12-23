import {
  clientIp,
  enforceRateLimit,
  handleOptions,
  json,
  serviceClient,
  sha256,
} from '../_shared/http.ts';

const UNLOCK_MINUTES = 30;

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

async function requireOwner(req: Request) {
  const authorization = req.headers.get('authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const supabase = serviceClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profileError || !profile || !['owner', 'admin', 'staff'].includes(profile.role)) return null;
  return { supabase, user: data.user, role: profile.role };
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  try {
    const owner = await requireOwner(req);
    if (!owner) return json(req, { error: 'Owner sign-in required.' }, 401);
    const { supabase, user } = owner;
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? '');

    if (action === 'status') {
      const { data, error } = await supabase.rpc('owner_pin_status', { p_user_id: user.id });
      if (error) throw error;
      return json(req, data);
    }

    if (action === 'set') {
      const allowed = await enforceRateLimit(supabase, 'owner-pin-set', `${user.id}:${clientIp(req)}`, 10, 60);
      if (!allowed) return json(req, { error: 'Too many PIN attempts. Try again later.' }, 429);
      const { data, error } = await supabase.rpc('set_owner_pin', {
        p_user_id: user.id,
        p_new_pin: String(body.newPin ?? ''),
        p_current_pin: body.currentPin ? String(body.currentPin) : null,
      });
      if (error) return json(req, { error: error.message }, 400);
      if (!data?.ok) return json(req, data, 400);
      return json(req, data);
    }

    if (action === 'verify') {
      const allowed = await enforceRateLimit(supabase, 'owner-pin-verify', `${user.id}:${clientIp(req)}`, 20, 60);
      if (!allowed) return json(req, { error: 'Too many PIN attempts. Try again later.' }, 429);
      const pin = String(body.pin ?? '');
      if (!/^\d{4,8}$/.test(pin)) return json(req, { error: 'Enter your 4 to 8 digit PIN.' }, 400);
      const unlockToken = randomToken();
      const tokenHash = await sha256(unlockToken);
      const expiresAt = new Date(Date.now() + UNLOCK_MINUTES * 60_000).toISOString();
      const { data, error } = await supabase.rpc('verify_owner_pin', {
        p_user_id: user.id,
        p_pin: pin,
        p_token_hash: tokenHash,
        p_expires_at: expiresAt,
      });
      if (error) throw error;
      if (!data?.ok) return json(req, data, data?.lockedUntil ? 429 : 401);
      return json(req, { ...data, unlockToken, expiresAt });
    }

    if (action === 'extend') {
      const unlockToken = String(body.unlockToken ?? req.headers.get('x-owner-unlock-token') ?? '');
      if (!unlockToken) return json(req, { error: 'Dashboard is locked.' }, 401);
      const expiresAt = new Date(Date.now() + UNLOCK_MINUTES * 60_000).toISOString();
      const { data, error } = await supabase.rpc('extend_owner_unlock', {
        p_user_id: user.id,
        p_token_hash: await sha256(unlockToken),
        p_expires_at: expiresAt,
      });
      if (error) throw error;
      if (!data) return json(req, { error: 'Dashboard is locked. Enter PIN again.' }, 401);
      return json(req, { ok: true, expiresAt });
    }

    if (action === 'lock') {
      const unlockToken = String(body.unlockToken ?? req.headers.get('x-owner-unlock-token') ?? '');
      const { error } = await supabase.rpc('lock_owner_unlock', {
        p_user_id: user.id,
        p_token_hash: unlockToken ? await sha256(unlockToken) : null,
      });
      if (error) throw error;
      return json(req, { ok: true });
    }

    return json(req, { error: 'Unknown PIN action.' }, 400);
  } catch (error) {
    console.error('owner-pin failed', error);
    return json(req, { error: 'PIN service is temporarily unavailable.' }, 500);
  }
});
