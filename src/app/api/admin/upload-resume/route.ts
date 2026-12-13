import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedAdmin } from '@/lib/admin/auth';
import { commitPortfolioFileToGitHub } from '@/lib/admin/github-client';
import { validateResumePdfUpload } from '@/lib/admin/path-security';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedAdmin(req, true);
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'PDF file is required' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateResumePdfUpload(buffer, file.name);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const commitMessageRaw = formData.get('commitMessage');
    const commitMessage =
      typeof commitMessageRaw === 'string' && commitMessageRaw.trim()
        ? commitMessageRaw.trim().slice(0, 140)
        : 'assets(admin): update public/resume.pdf';

    const result = await commitPortfolioFileToGitHub({
      filePath: 'public/resume.pdf',
      contentBase64: buffer.toString('base64'),
      message: commitMessage,
      allowResumePdf: true,
    });

    return NextResponse.json({
      success: true,
      result,
      bytes: buffer.length,
    });
  } catch (err) {
    console.error('POST /api/admin/upload-resume error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to upload resume PDF' },
      { status: 500 }
    );
  }
}
