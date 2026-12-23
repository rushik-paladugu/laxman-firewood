import { createClient } from 'jsr:@supabase/supabase-js@2';

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://laxman-firewood.netlify.app')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get('origin') ?? '';
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const isCapacitor = origin === 'capacitor://localhost' || origin === 'https://localhost';
  const allowOrigin = allowedOrigins.includes(origin) || isLocal || isCapacitor ? origin : allowedOrigins[0] ?? 'null';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

export function handleOptions(req: Request): Response | null {
  return req.method === 'OPTIONS' ? new Response('ok', { headers: corsHeaders(req) }) : null;
}

export function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) throw new Error('Supabase function secrets are not configured.');
  return createClient(url, serviceRoleKey, { auth: { persistSession: false } });
}

export async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('cf-connecting-ip')
    || 'unknown';
}

export async function enforceRateLimit(
  supabase: ReturnType<typeof serviceClient>,
  bucket: string,
  rawKey: string,
  limit: number,
  windowMinutes: number,
): Promise<boolean> {
  const keyHash = await sha256(`${bucket}:${rawKey}`);
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  const { count, error } = await supabase
    .from('rate_limit_events')
    .select('id', { count: 'exact', head: true })
    .eq('bucket', bucket)
    .eq('key_hash', keyHash)
    .gte('created_at', since);
  if (error) throw error;
  if ((count ?? 0) >= limit) return false;
  const { error: insertError } = await supabase
    .from('rate_limit_events')
    .insert({ bucket, key_hash: keyHash });
  if (insertError) throw insertError;
  return true;
}

export function normalizeMobile(value: unknown): string {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isValidMobile(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value);
}
