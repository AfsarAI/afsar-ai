import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE_NAME,
  isGitHubOAuthConfigured,
} from '@/lib/admin/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  if (!isGitHubOAuthConfigured()) {
    return NextResponse.redirect(new URL('/admin?error=oauth_not_configured', req.url));
  }

  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID!.trim();
  const state = crypto.randomBytes(24).toString('hex');

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(req.url).origin;
  const redirectUri = `${origin.replace(/\/$/, '')}/api/admin/auth/github/callback`;

  const authUrl = new URL('https://github.com/login/oauth/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'read:user');
  authUrl.searchParams.set('state', state);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/admin/auth/github',
    maxAge: 600,
  });
  return response;
}
