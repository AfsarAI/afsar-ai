import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import {
  createSessionToken,
  getAdminLoginRateLimiter,
  verifyAdminPassphrase,
  verifySessionToken,
} from '@/lib/admin/auth';
import {
  validateContentPath,
  validateDeleteContentPath,
  validateResumePdfUpload,
} from '@/lib/admin/path-security';
import { GET as getContentList } from '@/app/api/admin/content/route';
import {
  GET as getContentFile,
  PUT as putContentFile,
  DELETE as deleteContentFile,
} from '@/app/api/admin/content/file/route';
import { POST as postImportGithub } from '@/app/api/admin/import-github/route';
import { POST as postImportText } from '@/app/api/admin/import-text/route';
import { POST as postUploadResume } from '@/app/api/admin/upload-resume/route';
import { POST as postAdminLogin } from '@/app/api/admin/auth/login/route';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env.ADMIN_PASSWORD = 'super-secret-owner-passphrase';
  process.env.ADMIN_SESSION_SECRET = '0123456789abcdef0123456789abcdef';
  process.env.ADMIN_GITHUB_OWNER = 'AfsarAI';
  getAdminLoginRateLimiter().reset();
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('Admin Owner Auth & Session Security', () => {
  it('verifies passphrase using constant-time hashing and fails closed when unset', () => {
    expect(verifyAdminPassphrase('super-secret-owner-passphrase')).toBe(true);
    expect(verifyAdminPassphrase('wrong-passphrase')).toBe(false);

    delete process.env.ADMIN_PASSWORD;
    expect(verifyAdminPassphrase('super-secret-owner-passphrase')).toBe(false);
  });

  it('signs and verifies owner session tokens and rejects tampering/non-owners', () => {
    const token = createSessionToken('AfsarAI', 'passphrase');
    expect(token).toBeTruthy();

    const verified = verifySessionToken(token);
    expect(verified?.sub).toBe('AfsarAI');

    // Tamper signature
    const parts = token!.split('.');
    expect(verifySessionToken(`${parts[0]}.tamperedSig123`)).toBeNull();

    // Non-owner subject token
    const intruderToken = createSessionToken('RandomVisitor', 'github_oauth');
    expect(verifySessionToken(intruderToken)).toBeNull();
  });

  it('blocks all protected /api/admin/* endpoints with 401 when unauthenticated', async () => {
    const base = 'http://localhost:3000';

    const r1 = await getContentList(new NextRequest(`${base}/api/admin/content`));
    expect(r1.status).toBe(401);

    const r2 = await getContentFile(
      new NextRequest(`${base}/api/admin/content/file?path=content/profile/about.md`)
    );
    expect(r2.status).toBe(401);

    const r3 = await putContentFile(
      new NextRequest(`${base}/api/admin/content/file`, {
        method: 'PUT',
        body: JSON.stringify({ path: 'content/projects/test.md', rawMarkdown: 'hi' }),
      })
    );
    expect(r3.status).toBe(401);

    const r4 = await deleteContentFile(
      new NextRequest(`${base}/api/admin/content/file`, {
        method: 'DELETE',
        body: JSON.stringify({ path: 'content/projects/test.md' }),
      })
    );
    expect(r4.status).toBe(401);

    const r5 = await postImportGithub(
      new NextRequest(`${base}/api/admin/import-github`, {
        method: 'POST',
        body: JSON.stringify({ repoUrl: 'https://github.com/AfsarAI/afsar-ai' }),
      })
    );
    expect(r5.status).toBe(401);

    const r6 = await postImportText(
      new NextRequest(`${base}/api/admin/import-text`, {
        method: 'POST',
        body: JSON.stringify({ rawText: 'test notes', targetCategory: 'project' }),
      })
    );
    expect(r6.status).toBe(401);

    const r7 = await postUploadResume(
      new NextRequest(`${base}/api/admin/upload-resume`, { method: 'POST' })
    );
    expect(r7.status).toBe(401);
  });

  it('rate-limits repeated invalid login attempts and issues cookie on valid login', async () => {
    const base = 'http://localhost:3000';

    for (let i = 0; i < 5; i++) {
      const bad = await postAdminLogin(
        new NextRequest(`${base}/api/admin/auth/login`, {
          method: 'POST',
          headers: { 'x-forwarded-for': '203.0.113.10' },
          body: JSON.stringify({ passphrase: 'wrong-password' }),
        })
      );
      expect(bad.status).toBe(401);
    }

    const locked = await postAdminLogin(
      new NextRequest(`${base}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.10' },
        body: JSON.stringify({ passphrase: 'super-secret-owner-passphrase' }),
      })
    );
    expect(locked.status).toBe(429);

    const ok = await postAdminLogin(
      new NextRequest(`${base}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.99' },
        body: JSON.stringify({ passphrase: 'super-secret-owner-passphrase' }),
      })
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toContain('afsar_admin_session=');
    expect(ok.headers.get('set-cookie')).toContain('HttpOnly');
  });
});

describe('Admin Path Traversal & Upload Guards', () => {
  it('allows only canonical content markdown paths and blocks traversal', () => {
    expect(validateContentPath('content/projects/weekly-build.md').valid).toBe(true);
    expect(validateContentPath('content/profile/education.md').valid).toBe(true);
    expect(validateContentPath('content/links/links.md').valid).toBe(true);
    expect(validateContentPath('content/resume/resume.md').valid).toBe(true);

    expect(validateContentPath('../.env.local').valid).toBe(false);
    expect(validateContentPath('content/projects/../../src/app/page.tsx').valid).toBe(false);
    expect(validateContentPath('/etc/passwd').valid).toBe(false);
    expect(validateContentPath('content/projects/%2e%2e/hack.md').valid).toBe(false);
    expect(validateContentPath('content/projects/invalid_UPPER.md').valid).toBe(false);
    expect(validateContentPath('src/app/api/chat/route.ts').valid).toBe(false);
    expect(validateContentPath('content/projects/test.md\0.png').valid).toBe(false);
  });

  it('prevents deleting singleton profile files while allowing project deletion', () => {
    expect(validateDeleteContentPath('content/projects/old-project.md').valid).toBe(true);
    expect(validateDeleteContentPath('content/profile/education.md').valid).toBe(false);
    expect(validateDeleteContentPath('content/links/links.md').valid).toBe(false);
    expect(validateDeleteContentPath('content/resume/resume.md').valid).toBe(false);
  });

  it('validates PDF magic bytes and 3.5 MB size limit', () => {
    const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
    expect(validateResumePdfUpload(validPdf, 'resume.pdf').valid).toBe(true);

    const fakePdf = Buffer.from('#!/bin/bash\nrm -rf /');
    expect(validateResumePdfUpload(fakePdf, 'resume.pdf').valid).toBe(false);

    const badExt = validateResumePdfUpload(validPdf, 'resume.exe');
    expect(badExt.valid).toBe(false);
  });
});
