import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { RateLimiter } from '@/lib/security/rate-limiter';

export const ADMIN_COOKIE_NAME = 'afsar_admin_session';
export const OAUTH_STATE_COOKIE_NAME = 'afsar_admin_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface AdminSessionPayload {
  sub: string;
  method: 'passphrase' | 'github_oauth';
  iat: number;
  exp: number;
}

// Strict brute-force protection on login attempts: 5 attempts per 15 minutes per IP
let loginRateLimiter: RateLimiter | null = null;
export function getAdminLoginRateLimiter(): RateLimiter {
  if (!loginRateLimiter) {
    loginRateLimiter = new RateLimiter(5, 15 * 60 * 1000);
  }
  return loginRateLimiter;
}

export function getAllowedOwner(): string {
  return (process.env.ADMIN_GITHUB_OWNER || process.env.GITHUB_OWNER || 'AfsarAI').trim();
}

export function isPassphraseAuthConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8);
}

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_OAUTH_CLIENT_ID?.trim() &&
      process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim()
  );
}

export function isAdminAuthConfigured(): boolean {
  return isPassphraseAuthConfigured() || isGitHubOAuthConfigured();
}

function getSessionSecret(): string | null {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }

  // Derive deterministic HMAC secret only if explicit auth secret/password exists (fail closed otherwise)
  const fallbackMaterial =
    process.env.ADMIN_PASSWORD?.trim() || process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim();
  if (!fallbackMaterial) {
    return null;
  }

  return crypto
    .createHmac('sha256', 'afsar-admin-session-key-derivation-v1')
    .update(fallbackMaterial)
    .digest('hex');
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Constant-time passphrase comparison using SHA-256 digests so lengths never leak.
 */
export function verifyAdminPassphrase(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD?.trim();
  if (!expected || expected.length < 8 || typeof candidate !== 'string' || !candidate) {
    return false;
  }

  const candidateHash = sha256Digest(candidate);
  const expectedHash = sha256Digest(expected);
  return crypto.timingSafeEqual(candidateHash, expectedHash);
}

function signPayload(payloadB64: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(
  sub: string,
  method: AdminSessionPayload['method']
): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const now = Date.now();
  const payload: AdminSessionPayload = {
    sub,
    method,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as AdminSessionPayload;

    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    if (
      typeof decoded.sub !== 'string' ||
      decoded.sub.toLowerCase() !== getAllowedOwner().toLowerCase()
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getAdminCookieOptions(maxAgeSeconds = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function getServerAdminSession(
  req?: NextRequest
): Promise<AdminSessionPayload | null> {
  if (!isAdminAuthConfigured()) return null;

  if (req) {
    const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/**
 * Verifies same-origin header when present on mutating requests for defense-in-depth CSRF protection.
 */
export function isValidSameOriginRequest(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // Non-browser clients / curl without Origin rely on cookie/auth
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function requireAuthenticatedAdmin(
  req: NextRequest,
  isMutation = false
): Promise<
  | { ok: true; session: AdminSessionPayload }
  | { ok: false; response: NextResponse }
> {
  if (isMutation && !isValidSameOriginRequest(req)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid request origin' }, { status: 403 }),
    };
  }

  const session = await getServerAdminSession(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: owner authentication required.' },
        { status: 401 }
      ),
    };
  }

  return { ok: true, session };
}
