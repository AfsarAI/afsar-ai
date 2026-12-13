import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/admin/auth';
import {
  getGitHubDeploymentStatus,
  listPortfolioContentFiles,
} from '@/lib/admin/github-client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const [listing, status] = await Promise.all([
      listPortfolioContentFiles(),
      getGitHubDeploymentStatus(),
    ]);

    return NextResponse.json({
      ...listing,
      status,
    });
  } catch (err) {
    console.error('GET /api/admin/content error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list portfolio content' },
      { status: 500 }
    );
  }
}
