import {
  ProjectFrontmatter,
  ProjectFrontmatterSchema,
  isSafeHttpOrMailOrRelativeUrl,
} from '@/lib/content/schema';
import {
  serializeFrontmatterAndBody,
  todayIsoDate,
} from '@/lib/content/serializer';
import { getAIProvider } from '@/lib/ai/provider-factory';

export interface GitHubRepoIdentifier {
  owner: string;
  repo: string;
}

export interface FetchedGitHubRepoSnapshot {
  owner: string;
  repo: string;
  name: string;
  fullName: string;
  description: string;
  topics: string[];
  languages: string[];
  homepage: string;
  htmlUrl: string;
  stars: number;
  createdAt: string;
  pushedAt: string;
  readme: string;
}

export interface ImportedProjectDraft {
  filePath: string;
  frontmatter: ProjectFrontmatter;
  body: string;
  rawMarkdown: string;
  usedAi: boolean;
  repoMeta: {
    fullName: string;
    stars: number;
    languages: string[];
    htmlUrl: string;
    hasReadme: boolean;
  };
}

const VALID_GITHUB_SEGMENT = /^[A-Za-z0-9_.-]{1,100}$/;

/**
 * Strictly parses a GitHub repository URL or `owner/repo` string.
 * Prevents SSRF by rejecting non-github.com hosts, credentials, or traversal segments.
 */
export function parseGitHubRepoUrl(rawInput: string): GitHubRepoIdentifier {
  const input = rawInput.trim();
  if (!input) {
    throw new Error('GitHub repository URL is required');
  }

  let owner = '';
  let repo = '';

  if (input.includes('://') || input.startsWith('github.com/')) {
    const normalized = input.startsWith('github.com/') ? `https://${input}` : input;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      throw new Error('Invalid GitHub repository URL');
    }

    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com')
    ) {
      throw new Error('Only https://github.com/<owner>/<repo> URLs are permitted');
    }

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) {
      throw new Error('URL must include both owner and repository name (e.g. https://github.com/AfsarAI/repo)');
    }
    owner = parts[0];
    repo = parts[1].replace(/\.git$/i, '');
  } else {
    const parts = input.split('/').filter(Boolean);
    if (parts.length !== 2) {
      throw new Error('Enter a valid GitHub URL (https://github.com/owner/repo) or owner/repo');
    }
    owner = parts[0];
    repo = parts[1].replace(/\.git$/i, '');
  }

  if (
    !VALID_GITHUB_SEGMENT.test(owner) ||
    !VALID_GITHUB_SEGMENT.test(repo) ||
    owner === '.' ||
    owner === '..' ||
    repo === '.' ||
    repo === '..'
  ) {
    throw new Error('Invalid GitHub owner or repository name');
  }

  return { owner, repo };
}

function slugifyRepoName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return slug || 'imported-project';
}

function formatRepoDisplayTitle(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function cleanReadmeForMarkdown(readme: string): {
  extractedTitle?: string;
  leadSentence?: string;
  cleanedBody: string;
} {
  const normalized = readme.replace(/\r\n/g, '\n');

  // Remove HTML comments, badge lines, and raw image/div/center tags
  const cleanedLines = normalized
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (!t) return true;
      if (/^\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)$/.test(t)) return false;
      if (/^!\[[^\]]*\]\([^)]+\)$/.test(t) && /shields\.io|badge/i.test(t)) return false;
      if (/^<\/?(div|p|center|img|br|a|h\d|table|tr|td|th|picture|source)[^>]*>$/i.test(t)) {
        return false;
      }
      return true;
    })
    .map((line) => line.replace(/<[^>]+>/g, '').trimEnd());

  let extractedTitle: string | undefined;
  const bodyLines: string[] = [];
  for (const line of cleanedLines) {
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1 && !extractedTitle) {
      extractedTitle = h1[1].replace(/[`*_]/g, '').trim();
      continue;
    }
    bodyLines.push(line);
  }

  const joined = bodyLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  // Find first meaningful prose paragraph for subtitle fallback
  const leadSentence = joined
    .split('\n\n')
    .map((p) => p.trim())
    .find(
      (p) =>
        p.length > 25 &&
        !p.startsWith('#') &&
        !p.startsWith('```') &&
        !p.startsWith('-') &&
        !p.startsWith('>')
    )
    ?.replace(/[*_`[\]()]/g, '')
    .slice(0, 140)
    .trim();

  return { extractedTitle, leadSentence, cleanedBody: joined };
}

function buildDeterministicProjectMarkdown(
  snapshot: FetchedGitHubRepoSnapshot,
  title: string
): string {
  const { cleanedBody } = cleanReadmeForMarkdown(snapshot.readme);
  const parts: string[] = [`# ${title}`];

  if (snapshot.description) {
    parts.push(`> ${snapshot.description}`);
  }

  if (cleanedBody) {
    // Keep up to ~4500 chars of clean README sections, normalizing deep headings
    const truncated =
      cleanedBody.length > 4500
        ? cleanedBody.slice(0, 4500).trimEnd() + '\n'
        : cleanedBody;
    if (!/^##\s+/m.test(truncated)) {
      parts.push('## Overview\n' + truncated);
    } else {
      parts.push(truncated);
    }
  } else {
    parts.push(
      '## Overview\n' +
        (snapshot.description ||
          `${title} is a software engineering project hosted on GitHub.`)
    );
  }

  if (snapshot.languages.length > 0 && !/##\s*(Tech Stack|Technologies|Built With)/i.test(cleanedBody)) {
    parts.push(
      '## Tech Stack\n' +
        snapshot.languages.map((lang) => `- **${lang}**`).join('\n')
    );
  }

  return parts.join('\n\n').trim();
}

async function readStreamText(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data: ')) continue;
      try {
        const json = JSON.parse(trimmed.slice(6));
        if (json.type === 'text' && json.content) {
          text += json.content;
        }
      } catch {
        // Ignore partial frames
      }
    }
  }
  return text.trim();
}

async function synthesizeProjectMarkdownWithAI(
  snapshot: FetchedGitHubRepoSnapshot,
  title: string
): Promise<string | null> {
  const provider = getAIProvider();
  if (provider.name === 'mock') {
    return null;
  }

  const readmeExcerpt = snapshot.readme.slice(0, 6000);
  const prompt = `Transform the following real GitHub repository metadata and README into a crisp, technically accurate portfolio project Markdown body.
STRICT RULES:
- Use ONLY facts explicitly present in the provided metadata and README. Never invent metrics, users, dates, or technologies.
- Do NOT include YAML frontmatter (no --- blocks).
- Start with "# ${title}", then organize cleanly with "## Overview", "## Architecture & Solution", "## Tech Stack", and "## Key Features & Highlights" (omitting any section not supported by the README).

Repository: ${snapshot.fullName}
Description: ${snapshot.description || 'N/A'}
Languages: ${snapshot.languages.join(', ') || 'N/A'}
Topics: ${snapshot.topics.join(', ') || 'N/A'}
Homepage: ${snapshot.homepage || 'N/A'}

README:
${readmeExcerpt}`;

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<null>((resolve) => {
      timeoutId = setTimeout(() => resolve(null), 20000);
    });
    const generationPromise = (async () => {
      const stream = await provider.generateStream(
        [
          {
            role: 'system',
            content:
              'You are a precise technical writer formatting verified GitHub READMEs into structured portfolio Markdown. Output Markdown body only without frontmatter.',
          },
          { role: 'user', content: prompt },
        ],
        { temperature: 0.1, tools: [] }
      );
      const output = await readStreamText(stream);
      if (!output || output.length < 40) return null;
      return output.replace(/^---[\s\S]*?---\s*/, '').trim();
    })();

    return await Promise.race([generationPromise, timeoutPromise]);
  } catch {
    return null;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function fetchGitHubRepoSnapshot(
  owner: string,
  repo: string
): Promise<FetchedGitHubRepoSnapshot> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'AfsarAI-Repo-Importer/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repoRes = await fetch(baseUrl, { headers, cache: 'no-store' });

  if (!repoRes.ok) {
    if (repoRes.status === 404) {
      throw new Error(`Repository "${owner}/${repo}" was not found on GitHub (or is private without token access).`);
    }
    throw new Error(`GitHub API returned ${repoRes.status} while fetching repository metadata.`);
  }

  const repoJson = (await repoRes.json()) as {
    name: string;
    full_name: string;
    description: string | null;
    topics?: string[];
    language: string | null;
    homepage: string | null;
    html_url: string;
    stargazers_count: number;
    created_at: string;
    pushed_at: string;
  };

  const [langsRes, readmeRes] = await Promise.all([
    fetch(`${baseUrl}/languages`, { headers, cache: 'no-store' }).catch(() => null),
    fetch(`${baseUrl}/readme`, { headers, cache: 'no-store' }).catch(() => null),
  ]);

  let languages: string[] = [];
  if (langsRes && langsRes.ok) {
    const langsJson = (await langsRes.json()) as Record<string, number>;
    languages = Object.keys(langsJson).slice(0, 6);
  } else if (repoJson.language) {
    languages = [repoJson.language];
  }

  let readme = '';
  if (readmeRes && readmeRes.ok) {
    const readmeJson = (await readmeRes.json()) as { content?: string; encoding?: string };
    if (readmeJson.content) {
      readme = Buffer.from(readmeJson.content, 'base64').toString('utf8');
    }
  }

  return {
    owner,
    repo,
    name: repoJson.name,
    fullName: repoJson.full_name,
    description: repoJson.description || '',
    topics: Array.isArray(repoJson.topics) ? repoJson.topics : [],
    languages,
    homepage: repoJson.homepage || '',
    htmlUrl: repoJson.html_url,
    stars: repoJson.stargazers_count || 0,
    createdAt: repoJson.created_at || '',
    pushedAt: repoJson.pushed_at || '',
    readme,
  };
}

export async function transformRepoToProjectDraft(
  snapshot: FetchedGitHubRepoSnapshot,
  options?: { useAi?: boolean; role?: string; featured?: boolean }
): Promise<ImportedProjectDraft> {
  const id = slugifyRepoName(snapshot.name);
  const { extractedTitle, leadSentence } = cleanReadmeForMarkdown(snapshot.readme);
  const title =
    extractedTitle && extractedTitle.length <= 80
      ? extractedTitle
      : formatRepoDisplayTitle(snapshot.name);

  const subtitle = (snapshot.description || leadSentence || '').slice(0, 160);

  const mergedTags = Array.from(
    new Set(
      [...snapshot.topics, ...snapshot.languages]
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 10);

  const safeDemo =
    snapshot.homepage && isSafeHttpOrMailOrRelativeUrl(snapshot.homepage)
      ? snapshot.homepage
      : '';

  const frontmatter = ProjectFrontmatterSchema.parse({
    id,
    title,
    subtitle: subtitle || undefined,
    category: 'project',
    tags: mergedTags,
    featured: Boolean(options?.featured),
    github: snapshot.htmlUrl,
    demo: safeDemo,
    video: '',
    startDate: snapshot.createdAt ? snapshot.createdAt.slice(0, 10) : undefined,
    endDate: snapshot.pushedAt ? snapshot.pushedAt.slice(0, 10) : undefined,
    role: options?.role?.trim() || 'Creator & Lead Developer',
    updatedAt: todayIsoDate(),
  });

  let body: string | null = null;
  let usedAi = false;

  if (options?.useAi !== false && snapshot.readme.trim().length > 40) {
    body = await synthesizeProjectMarkdownWithAI(snapshot, title);
    if (body) usedAi = true;
  }

  if (!body) {
    body = buildDeterministicProjectMarkdown(snapshot, title);
  }

  const rawMarkdown = serializeFrontmatterAndBody(
    frontmatter as unknown as Record<string, unknown>,
    body
  );

  return {
    filePath: `content/projects/${id}.md`,
    frontmatter,
    body,
    rawMarkdown,
    usedAi,
    repoMeta: {
      fullName: snapshot.fullName,
      stars: snapshot.stars,
      languages: snapshot.languages,
      htmlUrl: snapshot.htmlUrl,
      hasReadme: snapshot.readme.trim().length > 0,
    },
  };
}
