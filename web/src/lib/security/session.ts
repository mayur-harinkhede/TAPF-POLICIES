export const SESSION_COOKIE_NAME = 'session_token';
// 365-day persistent token + automatic sliding renewal -> stays signed in until explicit logout
export const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
export const SESSION_REFRESH_WINDOW_MS = 330 * 24 * 60 * 60 * 1000;

export interface SessionPayload {
  userId: string;
  email: string;
  role: 'admin' | 'hr' | 'employee';
  name: string;
  status: 'pending' | 'approved';
  iat: number;
  exp: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = new Set(['admin', 'hr', 'employee']);

// Runtime-generated fallback secret when no env secret exists (never static).
const EPHEMERAL_FALLBACK_KEY = (() => {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
})();

function getSigningSecret(): string {
  const envSecret =
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY ||
    '';
  if (envSecret.trim().length >= 8) {
    return `tapf-session-hmac-v1:${envSecret.trim()}`;
  }
  return `tapf-session-hmac-v1:${EPHEMERAL_FALLBACK_KEY}`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(usage: 'sign' | 'verify'): Promise<CryptoKey> {
  const secretBytes = new TextEncoder().encode(getSigningSecret());
  return await globalThis.crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

/**
 * Signs a session payload with HMAC-SHA256 (`payloadB64Url.sigB64Url`).
 * Works identically in Next.js Edge Middleware and Node.js API routes.
 */
export async function signSessionToken(
  data: Omit<SessionPayload, 'iat' | 'exp'>
): Promise<string> {
  const now = Date.now();
  const payload: SessionPayload = {
    ...data,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = toBase64Url(payloadBytes);
  const key = await importHmacKey('sign');
  const sigBuf = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

/**
 * Verifies an HMAC-SHA256 signed session cookie and validates structure + expiration.
 * Rejects legacy unsigned cookies or tampered payloads immediately.
 */
export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token || typeof token !== 'string' || token.length > 4096) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }

  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) {
    return null;
  }

  try {
    const key = await importHmacKey('verify');
    const isValid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(payloadB64)
    );
    if (!isValid) {
      return null;
    }

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<SessionPayload>;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      !UUID_REGEX.test(parsed.userId) ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      !VALID_ROLES.has(parsed.role) ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }

    return {
      userId: parsed.userId,
      email: parsed.email,
      role: parsed.role as 'admin' | 'hr' | 'employee',
      name: typeof parsed.name === 'string' ? parsed.name : parsed.email,
      status: parsed.status === 'pending' ? 'pending' : 'approved',
      iat: typeof parsed.iat === 'number' ? parsed.iat : 0,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function buildSessionCookieOptions(reqUrl: string) {
  return {
    httpOnly: true,
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    sameSite: 'lax' as const,
    secure: reqUrl.startsWith('https://'),
  };
}
