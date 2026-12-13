import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/admin/auth';
import {
  fetchGitHubRepoSnapshot,
  parseGitHubRepoUrl,
  transformRepoToProjectDraft,
} from '@/lib/admin/github-importer';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req, true);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.repoUrl !== 'string') {
    return NextResponse.json({ error: 'repoUrl is required' }, { status: 400 });
  }

  try {
    const { owner, repo } = parseGitHubRepoUrl(body.repoUrl);
    const snapshot = await fetchGitHubRepoSnapshot(owner, repo);
    const draft = await transformRepoToProjectDraft(snapshot, {
      useAi: body.useAi !== false,
      role: typeof body.role === 'string' ? body.role : undefined,
      featured: Boolean(body.featured),
    });

    return NextResponse.json({
      success: true,
      draft,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to import GitHub repository';
    const isClientErr =
      msg.includes('required') ||
      msg.includes('Invalid') ||
      msg.includes('Only https://github.com') ||
      msg.includes('not found');
    return NextResponse.json({ error: msg }, { status: isClientErr ? 400 : 500 });
  }
}
