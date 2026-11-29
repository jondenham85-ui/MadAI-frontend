export type SupabaseSession = { access_token: string; refresh_token: string; expires_at: number; user?: { id: string; email?: string } };
type AuthPayload = Partial<SupabaseSession> & { expires_in?: number; msg?: string; message?: string; error_description?: string; error?: string };
const URL_BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const API_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const STORAGE_KEY = 'madsi.supabase.auth.v1';
const listeners = new Set<(session: SupabaseSession | null) => void>();
let refreshing: Promise<SupabaseSession | null> | null = null;

export class SupabaseAuthError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.name = 'SupabaseAuthError'; this.status = status; }
}
function config() {
  if (!URL_BASE || !API_KEY) throw new SupabaseAuthError(503, 'Authentication is not configured for this deployment.');
  return { url: URL_BASE, key: API_KEY };
}
function storage(): Storage | null { return typeof window === 'undefined' ? null : window.localStorage; }
function read(): SupabaseSession | null {
  const store = storage(); if (!store) return null;
  try {
    const value = JSON.parse(store.getItem(STORAGE_KEY) || 'null');
    if (!value || typeof value.access_token !== 'string' || typeof value.refresh_token !== 'string' || typeof value.expires_at !== 'number') {
      store.removeItem(STORAGE_KEY); return null;
    }
    return value as SupabaseSession;
  } catch { store.removeItem(STORAGE_KEY); return null; }
}
function marker(active: boolean) {
  if (typeof document === 'undefined') return;
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = active ? `madsi_access=1; Path=/; SameSite=Lax; Max-Age=604800${secure}` : `madsi_access=; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}
function emit(session: SupabaseSession | null) { for (const listener of listeners) { try { listener(session); } catch { /* isolate observers */ } } }
export function setSession(payload: AuthPayload): SupabaseSession {
  if (!payload.access_token || !payload.refresh_token) throw new SupabaseAuthError(502, 'Supabase did not return a complete sign-in session.');
  const session: SupabaseSession = {
    access_token: payload.access_token, refresh_token: payload.refresh_token,
    expires_at: payload.expires_at ?? Math.floor(Date.now() / 1000) + (payload.expires_in ?? 3600),
    ...(payload.user ? { user: payload.user } : {}),
  };
  const store = storage(); if (!store) throw new SupabaseAuthError(500, 'Sign-in is only available in a browser.');
  store.setItem(STORAGE_KEY, JSON.stringify(session)); marker(true); emit(session); return session;
}
export function clearSession() { storage()?.removeItem(STORAGE_KEY); marker(false); emit(null); }

async function request(path: string, body?: Record<string, unknown>, token?: string): Promise<AuthPayload> {
  const { url, key } = config();
  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1${path}`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store',
    });
  } catch { throw new SupabaseAuthError(503, 'Cannot reach Supabase authentication. Please try again.'); }
  const payload = await response.json().catch(() => ({})) as AuthPayload;
  if (!response.ok) throw new SupabaseAuthError(response.status, payload.msg || payload.message || payload.error_description || payload.error || 'Supabase authentication failed.');
  return payload;
}
export async function signInWithPassword(email: string, password: string) {
  return setSession(await request('/token?grant_type=password', { email, password }));
}
export async function signUpWithPassword(name: string, email: string, password: string, emailRedirectTo?: string) {
  const path = emailRedirectTo ? '/signup?redirect_to=' + encodeURIComponent(emailRedirectTo) : '/signup';
  const payload = await request(path, { email, password, data: { name } });
  return payload.access_token && payload.refresh_token ? setSession(payload) : null;
}
async function refreshStored(expected?: string): Promise<SupabaseSession | null> {
  const current = read(); if (!current) return null;
  if (expected && current.access_token !== expected) return current;
  try { return setSession(await request('/token?grant_type=refresh_token', { refresh_token: current.refresh_token })); }
  catch (error) {
    if (error instanceof SupabaseAuthError && [400, 401, 403].includes(error.status)) { clearSession(); return null; }
    throw error;
  }
}
export function refreshSession(expected?: string): Promise<SupabaseSession | null> {
  if (refreshing) return refreshing;
  const run = async () => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks?.request
      ? await locks.request('madsi-supabase-auth-refresh', { mode: 'exclusive' }, () => refreshStored(expected))
      : await refreshStored(expected);
  };
  refreshing = run().finally(() => { refreshing = null; });
  return refreshing;
}
export async function getAccessToken(): Promise<string | null> {
  const session = read(); if (!session) return null;
  if (session.expires_at > Math.floor(Date.now() / 1000) + 60) return session.access_token;
  return (await refreshSession(session.access_token))?.access_token ?? null;
}
export async function signOut() {
  const session = read();
  try { if (session?.access_token) await request('/logout', undefined, session.access_token); }
  finally { clearSession(); }
}
export function onAuthStateChange(listener: (session: SupabaseSession | null) => void): () => void {
  listeners.add(listener);
  if (typeof window === 'undefined') return () => { listeners.delete(listener); };
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) listener(read()); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}


const OAUTH_VERIFIER_KEY = 'madsi.oauth.google.verifier';
const OAUTH_STATE_KEY = 'madsi.oauth.google.state';
const OAUTH_INTENT_KEY = 'madsi.oauth.checkout-intent';

function base64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

export async function startGoogleOAuth(search = '') {
  if (typeof window === 'undefined') throw new SupabaseAuthError(500, 'Google sign-in is only available in a browser.');
  const { url, key } = config();
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const verifier = base64Url(random);
  const challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const stateBytes = new Uint8Array(24);
  crypto.getRandomValues(stateBytes);
  const state = base64Url(stateBytes);
  sessionStorage.setItem(OAUTH_VERIFIER_KEY, verifier);
  sessionStorage.setItem(OAUTH_STATE_KEY, state);
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const plan = params.get('checkout') || params.get('plan') || '';
  const interval = params.get('interval') || 'month';
  const validPlans = new Set(['chat', 'tasks', 'premium', 'business_team', 'business_scale']);
  if (validPlans.has(plan) && ['month', 'year'].includes(interval)) {
    sessionStorage.setItem(OAUTH_INTENT_KEY, new URLSearchParams({ plan, interval }).toString());
  } else {
    sessionStorage.removeItem(OAUTH_INTENT_KEY);
  }
  const callback = new URL('/auth/callback', window.location.origin).toString();
  const authorize = new URL(`${url}/auth/v1/authorize`);
  authorize.search = new URLSearchParams({
    provider: 'google',
    redirect_to: callback,
    code_challenge: challenge,
    code_challenge_method: 's256',
    state,
    flow_type: 'pkce',
    scopes: 'openid email profile',
  }).toString();
  authorize.searchParams.set('apikey', key);
  window.location.assign(authorize.toString());
}

export async function completeGoogleOAuth(code: string, returnedState: string) {
  if (typeof window === 'undefined') throw new SupabaseAuthError(500, 'OAuth callback is only available in a browser.');
  const verifier = sessionStorage.getItem(OAUTH_VERIFIER_KEY);
  const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
  sessionStorage.removeItem(OAUTH_VERIFIER_KEY);
  sessionStorage.removeItem(OAUTH_STATE_KEY);
  if (!verifier || !expectedState || !returnedState || returnedState !== expectedState) {
    sessionStorage.removeItem(OAUTH_INTENT_KEY);
    throw new SupabaseAuthError(400, 'Google sign-in could not be verified. Please try again.');
  }
  const payload = await request('/token?grant_type=pkce', { auth_code: code, code_verifier: verifier });
  return setSession(payload);
}

export function takeGoogleOAuthCheckoutIntent() {
  if (typeof window === 'undefined') return '';
  const value = sessionStorage.getItem(OAUTH_INTENT_KEY) || '';
  sessionStorage.removeItem(OAUTH_INTENT_KEY);
  return value;
}
