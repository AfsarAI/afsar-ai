import path from 'path';

export type AdminContentArea = 'profile' | 'projects' | 'links' | 'resume';

const SINGLETON_PROTECTED_FILES = new Set([
  'content/profile/about.md',
  'content/profile/achievements.md',
  'content/profile/contact.md',
  'content/profile/education.md',
  'content/profile/experience.md',
  'content/profile/skills.md',
  'content/links/links.md',
  'content/resume/resume.md',
]);

const WRITE_PATTERNS: Array<{ area: AdminContentArea; regex: RegExp }> = [
  { area: 'profile', regex: /^content\/profile\/[a-z0-9][a-z0-9-]{0,79}\.md$/ },
  { area: 'projects', regex: /^content\/projects\/[a-z0-9][a-z0-9-]{0,79}\.md$/ },
  { area: 'links', regex: /^content\/links\/links\.md$/ },
  { area: 'resume', regex: /^content\/resume\/resume\.md$/ },
];

export const MAX_RESUME_PDF_BYTES = 3.5 * 1024 * 1024; // 3.5 MB (safe inside Vercel 4.5 MB limit)
export const MAX_MARKDOWN_IMPORT_BYTES = 250 * 1024; // 250 KB

function hasUnsafePathTokens(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return true;
  if (raw.includes('\0') || raw.includes('\\') || raw.includes('..')) return true;
  if (raw.includes('?') || raw.includes('#') || raw.includes(':')) return true;
  if (/%2e/i.test(raw) || /%2f/i.test(raw) || /%5c/i.test(raw)) return true;
  if (raw.startsWith('/') || raw.startsWith('.')) return true;
  return false;
}

export function validateContentPath(
  rawPath: unknown
): { valid: true; path: string; area: AdminContentArea } | { valid: false; error: string } {
  if (typeof rawPath !== 'string' || hasUnsafePathTokens(rawPath)) {
    return { valid: false, error: 'Invalid or unsafe file path' };
  }

  const normalized = path.posix.normalize(rawPath.trim());
  if (normalized !== rawPath.trim() || normalized.startsWith('..') || normalized.startsWith('/')) {
    return { valid: false, error: 'Path traversal is not permitted' };
  }

  for (const rule of WRITE_PATTERNS) {
    if (rule.regex.test(normalized)) {
      return { valid: true, path: normalized, area: rule.area };
    }
  }

  return {
    valid: false,
    error: `Path "${normalized}" is outside the allowlisted content directories`,
  };
}

export function validateDeleteContentPath(
  rawPath: unknown
): { valid: true; path: string; area: AdminContentArea } | { valid: false; error: string } {
  const check = validateContentPath(rawPath);
  if (!check.valid) return check;

  if (SINGLETON_PROTECTED_FILES.has(check.path)) {
    return {
      valid: false,
      error: `Core portfolio file "${check.path}" cannot be deleted (edit it instead).`,
    };
  }

  return check;
}

export function validateResumePdfUpload(
  buffer: Buffer,
  filename?: string
): { valid: true } | { valid: false; error: string } {
  if (filename && !filename.toLowerCase().endsWith('.pdf')) {
    return { valid: false, error: 'Uploaded file must have a .pdf extension' };
  }
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded PDF file is empty' };
  }
  if (buffer.length > MAX_RESUME_PDF_BYTES) {
    return {
      valid: false,
      error: 'Resume PDF exceeds the 3.5 MB serverless upload limit',
    };
  }
  const magic = buffer.subarray(0, 5).toString('ascii');
  if (magic !== '%PDF-') {
    return { valid: false, error: 'Invalid PDF file signature (missing %PDF- header)' };
  }
  return { valid: true };
}
