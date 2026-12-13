import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/admin/auth';
import { MAX_MARKDOWN_IMPORT_BYTES } from '@/lib/admin/path-security';
import { transformRawTextOrFileToDraft } from '@/lib/admin/text-importer';
import { ContentCategorySchema } from '@/lib/content/schema';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req, true);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.rawText !== 'string') {
    return NextResponse.json({ error: 'rawText is required' }, { status: 400 });
  }

  if (Buffer.byteLength(body.rawText, 'utf8') > MAX_MARKDOWN_IMPORT_BYTES) {
    return NextResponse.json(
      { error: 'Text or file exceeds maximum allowed size (250 KB)' },
      { status: 400 }
    );
  }

  const catParsed = ContentCategorySchema.safeParse(body.targetCategory || 'project');
  if (!catParsed.success) {
    return NextResponse.json({ error: 'Invalid targetCategory' }, { status: 400 });
  }

  try {
    const draft = transformRawTextOrFileToDraft({
      rawText: body.rawText,
      filename: typeof body.filename === 'string' ? body.filename : undefined,
      targetCategory: catParsed.data,
      targetSlug: typeof body.targetSlug === 'string' ? body.targetSlug : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
    });

    return NextResponse.json({
      success: true,
      draft,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to parse uploaded text/file' },
      { status: 400 }
    );
  }
}
