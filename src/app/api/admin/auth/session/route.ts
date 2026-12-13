import { NextRequest, NextResponse } from 'next/server';
import {
  getAllowedOwner,
  getServerAdminSession,
  isAdminAuthConfigured,
  isGitHubOAuthConfigured,
  isPassphraseAuthConfigured,
} from '@/lib/admin/auth';
import { isGitHubWriteConfigured } from '@/lib/admin/github-client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = await getServerAdminSession(req);
  return NextResponse.json({
    authenticated: Boolean(session),
    owner: session ? session.sub : null,
    allowedOwner: getAllowedOwner(),
    authConfigured: isAdminAuthConfigured(),
    passphraseEnabled: isPassphraseAuthConfigured(),
    oauthEnabled: isGitHubOAuthConfigured(),
    githubConfigured: isGitHubWriteConfigured(),
  });
}
