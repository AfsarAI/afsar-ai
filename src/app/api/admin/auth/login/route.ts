import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  extractClientIp,
  getAdminCookieOptions,
  getAdminLoginRateLimiter,
  getAllowedOwner,
  isPassphraseAuthConfigured,
  isValidSameOriginRequest,
  verifyAdminPassphrase,
} from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!isValidSameOriginRequest(req)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  if (!isPassphraseAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          'Admin passphrase authentication is not configured on the server. Set ADMIN_PASSWORD (min 8 chars) and ADMIN_SESSION_SECRET in environment variables.',
      },
      { status: 503 }
    );
  }

  const clientIp = extractClientIp(req);
  const limiter = getAdminLoginRateLimiter();
  const rateCheck = limiter.isAllowed(clientIp);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'Too many login attempts. Please wait 15 minutes and try again.',
        retryAfterMs: rateCheck.resetMs,
      },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const passphrase = body && typeof body.passphrase === 'string' ? body.passphrase : '';

  if (!verifyAdminPassphrase(passphrase)) {
    return NextResponse.json(
      { error: 'Invalid owner credentials.' },
      { status: 401 }
    );
  }

  const owner = getAllowedOwner();
  const token = createSessionToken(owner, 'passphrase');
  if (!token) {
    return NextResponse.json(
      { error: 'Unable to sign admin session token.' },
      { status: 500 }
    );
  }

  const response = NextResponse.json({
    authenticated: true,
    owner,
    method: 'passphrase',
  });
  response.cookies.set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());
  return response;
}
