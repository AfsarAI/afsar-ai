import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/admin/auth';
import {
  commitPortfolioFileToGitHub,
  deletePortfolioFileFromGitHub,
  readPortfolioFile,
  validateMarkdownDocumentContent,
} from '@/lib/admin/github-client';
import {
  validateContentPath,
  validateDeleteContentPath,
} from '@/lib/admin/path-security';
import { serializeFrontmatterAndBody } from '@/lib/content/serializer';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req);
  if (!auth.ok) return auth.response;

  const filePath = req.nextUrl.searchParams.get('path');
  const check = validateContentPath(filePath);
  if (!check.valid) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  try {
    const file = await readPortfolioFile(check.path);
    return NextResponse.json(file);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to read file' },
      { status: 404 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req, true);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const check = validateContentPath(body.path);
  if (!check.valid) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  // Accept either full rawMarkdown OR structured { frontmatter, content }
  let rawMarkdown = typeof body.rawMarkdown === 'string' ? body.rawMarkdown : '';
  if (!rawMarkdown && body.frontmatter && typeof body.content === 'string') {
    rawMarkdown = serializeFrontmatterAndBody(
      body.frontmatter as Record<string, unknown>,
      body.content
    );
  }

  if (!rawMarkdown.trim()) {
    return NextResponse.json({ error: 'Document content is required' }, { status: 400 });
  }

  const validation = validateMarkdownDocumentContent(check.path, rawMarkdown);
  if (!validation.valid) {
    return NextResponse.json(
      { error: 'Schema validation failed', validationErrors: validation.errors },
      { status: 400 }
    );
  }

  const commitMessage =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 140)
      : `content(admin): update ${check.path}`;

  try {
    const result = await commitPortfolioFileToGitHub({
      filePath: check.path,
      contentBase64: Buffer.from(rawMarkdown, 'utf8').toString('base64'),
      message: commitMessage,
      expectedSha: typeof body.sha === 'string' ? body.sha : undefined,
    });

    return NextResponse.json({
      success: true,
      result,
      frontmatter: validation.frontmatter,
      body: validation.body,
      rawMarkdown,
    });
  } catch (err) {
    console.error('PUT /api/admin/content/file error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to commit file to GitHub' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req, true);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const targetPath = body?.path ?? req.nextUrl.searchParams.get('path');
  const check = validateDeleteContentPath(targetPath);
  if (!check.valid) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const commitMessage =
    typeof body?.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 140)
      : `content(admin): remove ${check.path}`;

  try {
    const result = await deletePortfolioFileFromGitHub({
      filePath: check.path,
      message: commitMessage,
      expectedSha: typeof body?.sha === 'string' ? body.sha : undefined,
    });
    return NextResponse.json({ success: true, result });
  } catch (err) {
    console.error('DELETE /api/admin/content/file error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete file from GitHub' },
      { status: 500 }
    );
  }
}
