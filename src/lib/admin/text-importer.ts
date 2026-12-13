import matter from 'gray-matter';
import {
  BaseFrontmatterSchema,
  ContentCategory,
  ProjectFrontmatterSchema,
} from '@/lib/content/schema';
import {
  serializeFrontmatterAndBody,
  todayIsoDate,
} from '@/lib/content/serializer';
import { validateContentPath } from './path-security';

export interface ImportedTextDraft {
  filePath: string;
  frontmatter: Record<string, unknown>;
  body: string;
  rawMarkdown: string;
  validationErrors: string[];
}

function toSafeSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'new-entry'
  );
}

function inferTitleFromText(text: string, fallbackSlug: string): string {
  const h1 = text.match(/^#\s+(.+)$/m);
  if (h1) return h1[1].trim();
  const firstLine = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 2 && l.length <= 80);
  if (firstLine) return firstLine.replace(/^#+\s*/, '').slice(0, 80);
  return fallbackSlug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function inferTagsFromText(text: string): string[] {
  const candidates = [
    'typescript', 'javascript', 'python', 'react', 'next.js', 'nextjs',
    'angular', 'vue', 'django', 'fastapi', 'flask', 'postgresql', 'sqlite',
    'ai', 'llm', 'rag', 'pytorch', 'docker', 'tailwind', 'api',
  ];
  const lower = text.toLowerCase();
  return candidates.filter((kw) => lower.includes(kw)).slice(0, 6);
}

export function transformRawTextOrFileToDraft(input: {
  rawText: string;
  filename?: string;
  targetCategory: ContentCategory;
  targetSlug?: string;
  title?: string;
}): ImportedTextDraft {
  const raw = input.rawText.replace(/\r\n/g, '\n').trim();
  if (!raw) {
    throw new Error('Uploaded file or text content cannot be empty');
  }

  const trimmedStart = raw.trimStart();
  const hasFrontmatter = trimmedStart.startsWith('---');

  let parsedFrontmatter: Record<string, unknown> = {};
  let body = raw;

  if (hasFrontmatter) {
    const parsed = matter(raw);
    parsedFrontmatter = (parsed.data || {}) as Record<string, unknown>;
    body = parsed.content.trim();
  }

  const slug =
    input.targetSlug?.trim()
      ? toSafeSlug(input.targetSlug)
      : typeof parsedFrontmatter.id === 'string' && parsedFrontmatter.id.trim()
      ? toSafeSlug(parsedFrontmatter.id)
      : input.filename
      ? toSafeSlug(input.filename)
      : input.targetCategory === 'links'
      ? 'links'
      : input.targetCategory === 'resume'
      ? 'resume'
      : 'draft-entry';

  const resolvedTitle =
    input.title?.trim() ||
    (typeof parsedFrontmatter.title === 'string' && parsedFrontmatter.title.trim()) ||
    inferTitleFromText(body, slug);

  // Build target path
  let filePath = `content/projects/${slug}.md`;
  if (input.targetCategory === 'profile') {
    filePath = `content/profile/${slug}.md`;
  } else if (input.targetCategory === 'links') {
    filePath = 'content/links/links.md';
  } else if (input.targetCategory === 'resume') {
    filePath = 'content/resume/resume.md';
  }

  const pathCheck = validateContentPath(filePath);
  if (!pathCheck.valid) {
    throw new Error(pathCheck.error);
  }

  // Normalize plain text into clean Markdown if no headings exist
  let formattedBody = body;
  if (!hasFrontmatter && !/^#\s+/m.test(formattedBody)) {
    formattedBody = `# ${resolvedTitle}\n\n${formattedBody}`;
  }

  const baseCandidate: Record<string, unknown> = {
    ...parsedFrontmatter,
    id: input.targetCategory === 'links' ? 'links' : input.targetCategory === 'resume' ? 'resume' : slug,
    title: resolvedTitle,
    category: input.targetCategory,
    ...(input.targetCategory === 'profile' ? { section: slug } : {}),
    tags:
      Array.isArray(parsedFrontmatter.tags) && parsedFrontmatter.tags.length > 0
        ? parsedFrontmatter.tags
        : inferTagsFromText(formattedBody),
    updatedAt:
      typeof parsedFrontmatter.updatedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsedFrontmatter.updatedAt)
        ? parsedFrontmatter.updatedAt
        : todayIsoDate(),
  };

  if (input.targetCategory === 'project') {
    baseCandidate.featured = Boolean(parsedFrontmatter.featured ?? false);
    if (parsedFrontmatter.subtitle === undefined) {
      const firstLine = formattedBody
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('#') && !l.startsWith('-'));
      if (firstLine) {
        baseCandidate.subtitle = firstLine.replace(/[*_`]/g, '').slice(0, 140);
      }
    }
  }

  const schema =
    input.targetCategory === 'project' ? ProjectFrontmatterSchema : BaseFrontmatterSchema;
  const validated = schema.safeParse(baseCandidate);
  const validationErrors = validated.success
    ? []
    : validated.error.issues.map((i) => `${i.path.join('.') || 'frontmatter'}: ${i.message}`);

  const finalFrontmatter = validated.success
    ? (validated.data as unknown as Record<string, unknown>)
    : baseCandidate;

  const rawMarkdown = serializeFrontmatterAndBody(finalFrontmatter, formattedBody);

  return {
    filePath,
    frontmatter: finalFrontmatter,
    body: formattedBody,
    rawMarkdown,
    validationErrors,
  };
}
