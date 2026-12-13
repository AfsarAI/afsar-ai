import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  createSessionToken,
  getAdminCookieOptions,
  getAllowedOwner,
  isGitHubOAuthConfigured,
} from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const adminUrl = new URL('/admin', req.url);

  if (!isGitHubOAuthConfigured()) {
    adminUrl.searchParams.set('error', 'oauth_not_configured');
    return NextResponse.redirect(adminUrl);
  }

  const code = req.nextUrl.searchParams.get('code') || '';
  const state = req.nextUrl.searchParams.get('state') || '';
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value || '';

  if (!code || !state || !expectedState) {
    adminUrl.searchParams.set('error', 'oauth_state_invalid');
    return NextResponse.redirect(adminUrl);
  }

  const stateBuf = Buffer.from(state, 'utf8');
  const expectedBuf = Buffer.from(expectedState, 'utf8');
  if (
    stateBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(stateBuf, expectedBuf)
  ) {
    adminUrl.searchParams.set('error', 'oauth_state_mismatch');
    return NextResponse.redirect(adminUrl);
  }

  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_OAUTH_CLIENT_ID!.trim(),
        client_secret: process.env.GITHUB_OAUTH_CLIENT_SECRET!.trim(),
        code,
      }),
      cache: 'no-store',
    });

    if (!tokenRes.ok) {
      adminUrl.searchParams.set('error', 'oauth_token_exchange_failed');
      return NextResponse.redirect(adminUrl);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      adminUrl.searchParams.set('error', 'oauth_token_missing');
      return NextResponse.redirect(adminUrl);
    }

    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'AfsarAI-Admin-Auth/1.0',
      },
      cache: 'no-store',
    });

    if (!userRes.ok) {
      adminUrl.searchParams.set('error', 'oauth_user_fetch_failed');
      return NextResponse.redirect(adminUrl);
    }

    const userJson = (await userRes.json()) as { login?: string };
    const allowedOwner = getAllowedOwner();

    // STRICT OWNER CHECK: Block any GitHub user other than Mohd Afsar (AfsarAI)
    if (!userJson.login || userJson.login.toLowerCase() !== allowedOwner.toLowerCase()) {
      return NextResponse.json(
        {
          error: `Forbidden: GitHub user "${userJson.login || 'unknown'}" is not authorized to access ${allowedOwner}'s admin studio.`,
        },
        { status: 403 }
      );
    }

    const sessionToken = createSessionToken(userJson.login, 'github_oauth');
    if (!sessionToken) {
      adminUrl.searchParams.set('error', 'session_signing_failed');
      return NextResponse.redirect(adminUrl);
    }

    const response = NextResponse.redirect(adminUrl);
    response.cookies.set(ADMIN_COOKIE_NAME, sessionToken, getAdminCookieOptions());
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return response;
  } catch {
    adminUrl.searchParams.set('error', 'oauth_unexpected_error');
    return NextResponse.redirect(adminUrl);
  }
}
