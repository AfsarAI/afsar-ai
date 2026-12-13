import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import {
  BaseFrontmatterSchema,
  ProjectFrontmatterSchema,
} from '@/lib/content/schema';
import {
  validateContentPath,
  validateDeleteContentPath,
} from './path-security';

export interface RepoTarget {
  owner: string;
  repo: string;
  branch: string;
}

export interface RepoFileEntry {
  path: string;
  name: string;
  slug: string;
  area: 'profile' | 'projects' | 'links' | 'resume';
  sha?: string;
  title?: string;
  updatedAt?: string;
  featured?: boolean;
  subtitle?: string;
}

export interface RepoFileContent {
  path: string;
  sha?: string;
  rawContent: string;
  frontmatter: Record<string, unknown>;
  body: string;
  source: 'github' | 'local';
}

export interface CommitResult {
  path: string;
  commitSha: string;
  commitUrl: string;
  contentSha: string;
  branch: string;
  repo: string;
}

export interface DeployStatusSnapshot {
  githubConfigured: boolean;
  repo: string;
  branch: string;
  latestCommit?: {
    sha: string;
    message: string;
    date: string;
    url: string;
  };
  deployment?: {
    state: string;
    description?: string;
    environment?: string;
    createdAt: string;
    targetUrl?: string;
  };
}

export function getRepoTarget(): RepoTarget {
  return {
    owner: (process.env.GITHUB_OWNER || 'AfsarAI').trim(),
    repo: (process.env.GITHUB_REPO || 'afsar-ai').trim(),
    branch: (process.env.GITHUB_BRANCH || 'main').trim(),
  };
}

export function isGitHubWriteConfigured(): boolean {
  return Boolean(process.env.GITHUB_TOKEN?.trim());
}

function getGitHubHeaders(token?: string): HeadersInit {
  const activeToken = token || process.env.GITHUB_TOKEN?.trim();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'AfsarAI-Admin-Studio/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }
  return headers;
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function fetchGitHubJson<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data?: T; errorText?: string }> {
  const res = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      ...getGitHubHeaders(),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    return { ok: false, status: res.status, errorText };
  }

  const data = (await res.json()) as T;
  return { ok: true, status: res.status, data };
}

function parseMarkdownFileMeta(rawContent: string, fallbackSlug: string) {
  try {
    const parsed = matter(rawContent);
    return {
      frontmatter: parsed.data as Record<string, unknown>,
      body: parsed.content.trim(),
      title: typeof parsed.data.title === 'string' ? parsed.data.title : fallbackSlug,
      updatedAt: typeof parsed.data.updatedAt === 'string' ? parsed.data.updatedAt : undefined,
      featured: typeof parsed.data.featured === 'boolean' ? parsed.data.featured : undefined,
      subtitle: typeof parsed.data.subtitle === 'string' ? parsed.data.subtitle : undefined,
    };
  } catch {
    return {
      frontmatter: {},
      body: rawContent,
      title: fallbackSlug,
    };
  }
}

/**
 * Lists all portfolio content entries. Uses GitHub API when GITHUB_TOKEN is set
 * so admin immediately sees committed changes before Vercel's rebuild finishes;
 * otherwise reads from local `content/` directory.
 */
export async function listPortfolioContentFiles(): Promise<{
  files: RepoFileEntry[];
  resumePdfExists: boolean;
  source: 'github' | 'local';
}> {
  const target = getRepoTarget();
  const dirs: Array<{ dir: string; area: RepoFileEntry['area'] }> = [
    { dir: 'content/profile', area: 'profile' },
    { dir: 'content/projects', area: 'projects' },
    { dir: 'content/links', area: 'links' },
    { dir: 'content/resume', area: 'resume' },
  ];

  if (isGitHubWriteConfigured()) {
    try {
      const entries: RepoFileEntry[] = [];

      const dirResponses = await Promise.all(
        dirs.map(async ({ dir, area }) => {
          const url = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodeRepoPath(dir)}?ref=${encodeURIComponent(target.branch)}`;
          const res = await fetchGitHubJson<
            Array<{ name: string; path: string; sha: string; type: string }>
          >(url);
          return { area, res };
        })
      );

      for (const { area, res } of dirResponses) {
        if (!res.ok || !Array.isArray(res.data)) continue;
        for (const item of res.data) {
          if (item.type === 'file' && item.name.endsWith('.md')) {
            const check = validateContentPath(item.path);
            if (!check.valid) continue;
            const slug = item.name.replace(/\.md$/, '');
            entries.push({
              path: item.path,
              name: item.name,
              slug,
              area,
              sha: item.sha,
              title: slug,
            });
          }
        }
      }

      // Enrich entries with titles/updatedAt/featured by fetching contents in parallel
      await Promise.all(
        entries.map(async (entry) => {
          const fileUrl = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodeRepoPath(entry.path)}?ref=${encodeURIComponent(target.branch)}`;
          const fileRes = await fetchGitHubJson<{ content?: string; encoding?: string; sha: string }>(
            fileUrl
          );
          if (fileRes.ok && fileRes.data?.content) {
            const raw = Buffer.from(fileRes.data.content, 'base64').toString('utf8');
            const meta = parseMarkdownFileMeta(raw, entry.slug);
            entry.title = meta.title;
            entry.updatedAt = meta.updatedAt;
            entry.featured = meta.featured;
            entry.subtitle = meta.subtitle;
            entry.sha = fileRes.data.sha;
          }
        })
      );

      // Check public/resume.pdf presence
      const resumePdfUrl = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/public/resume.pdf?ref=${encodeURIComponent(target.branch)}`;
      const pdfRes = await fetchGitHubJson<{ sha: string }>(resumePdfUrl);

      entries.sort((a, b) => a.path.localeCompare(b.path));
      return {
        files: entries,
        resumePdfExists: pdfRes.ok,
        source: 'github',
      };
    } catch {
      // Fall back to local filesystem on transient GitHub read error
    }
  }

  // Local filesystem fallback
  const localFiles: RepoFileEntry[] = [];
  for (const { dir, area } of dirs) {
    const absDir = path.join(process.cwd(), dir);
    if (!fs.existsSync(absDir)) continue;
    for (const fileName of fs.readdirSync(absDir).sort()) {
      if (!fileName.endsWith('.md')) continue;
      const relPath = `${dir}/${fileName}`;
      const check = validateContentPath(relPath);
      if (!check.valid) continue;
      const slug = fileName.replace(/\.md$/, '');
      const raw = fs.readFileSync(path.join(absDir, fileName), 'utf8');
      const meta = parseMarkdownFileMeta(raw, slug);
      localFiles.push({
        path: relPath,
        name: fileName,
        slug,
        area,
        title: meta.title,
        updatedAt: meta.updatedAt,
        featured: meta.featured,
        subtitle: meta.subtitle,
      });
    }
  }

  const localPdfExists = fs.existsSync(path.join(process.cwd(), 'public', 'resume.pdf'));
  return {
    files: localFiles,
    resumePdfExists: localPdfExists,
    source: 'local',
  };
}

export async function readPortfolioFile(filePath: string): Promise<RepoFileContent> {
  const check = validateContentPath(filePath);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const target = getRepoTarget();
  if (isGitHubWriteConfigured()) {
    const url = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodeRepoPath(check.path)}?ref=${encodeURIComponent(target.branch)}`;
    const res = await fetchGitHubJson<{ content?: string; sha: string }>(url);
    if (res.ok && res.data?.content) {
      const rawContent = Buffer.from(res.data.content, 'base64').toString('utf8');
      const parsed = matter(rawContent);
      return {
        path: check.path,
        sha: res.data.sha,
        rawContent,
        frontmatter: parsed.data as Record<string, unknown>,
        body: parsed.content.trim(),
        source: 'github',
      };
    }
    if (res.status !== 404) {
      throw new Error(`GitHub read failed (${res.status}): ${res.errorText || 'Unknown error'}`);
    }
  }

  const absPath = path.join(process.cwd(), check.path);
  if (!fs.existsSync(absPath)) {
    throw new Error(`File not found: ${check.path}`);
  }
  const rawContent = fs.readFileSync(absPath, 'utf8');
  const parsed = matter(rawContent);
  return {
    path: check.path,
    rawContent,
    frontmatter: parsed.data as Record<string, unknown>,
    body: parsed.content.trim(),
    source: 'local',
  };
}

export function validateMarkdownDocumentContent(
  filePath: string,
  rawMarkdown: string
): { valid: true; frontmatter: Record<string, unknown>; body: string } | { valid: false; errors: string[] } {
  const check = validateContentPath(filePath);
  if (!check.valid) {
    return { valid: false, errors: [check.error] };
  }

  try {
    const { data, content } = matter(rawMarkdown);
    const schema = check.area === 'projects' ? ProjectFrontmatterSchema : BaseFrontmatterSchema;
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      return {
        valid: false,
        errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'frontmatter'}: ${i.message}`),
      };
    }

    const expectedSlug = path.posix.basename(check.path, '.md');
    if (check.area === 'projects' && parsed.data.id !== expectedSlug) {
      return {
        valid: false,
        errors: [`Project frontmatter id "${parsed.data.id}" must match filename "${expectedSlug}.md"`],
      };
    }

    if (!content.trim()) {
      return { valid: false, errors: ['Markdown body cannot be empty'] };
    }

    return {
      valid: true,
      frontmatter: parsed.data as unknown as Record<string, unknown>,
      body: content.trim(),
    };
  } catch (err) {
    return {
      valid: false,
      errors: [`Invalid frontmatter YAML: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
}

export async function commitPortfolioFileToGitHub(params: {
  filePath: string;
  contentBase64: string;
  message: string;
  expectedSha?: string;
  allowResumePdf?: boolean;
}): Promise<CommitResult> {
  if (!isGitHubWriteConfigured()) {
    throw new Error(
      'GITHUB_TOKEN is not configured on the server. Add a fine-grained GitHub PAT with Contents Read/Write permission to commit changes.'
    );
  }

  const isResumePdf = params.allowResumePdf && params.filePath === 'public/resume.pdf';
  if (!isResumePdf) {
    const check = validateContentPath(params.filePath);
    if (!check.valid) {
      throw new Error(check.error);
    }
  }

  const target = getRepoTarget();
  const apiUrl = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodeRepoPath(params.filePath)}`;

  let sha = params.expectedSha;
  if (!sha) {
    const existing = await fetchGitHubJson<{ sha: string }>(
      `${apiUrl}?ref=${encodeURIComponent(target.branch)}`
    );
    if (existing.ok && existing.data?.sha) {
      sha = existing.data.sha;
    }
  }

  const res = await fetchGitHubJson<{
    content: { sha: string; html_url: string };
    commit: { sha: string; html_url: string };
  }>(apiUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      content: params.contentBase64,
      branch: target.branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!res.ok || !res.data) {
    throw new Error(
      `GitHub commit failed (${res.status}): ${res.errorText || 'Check GITHUB_TOKEN permissions and branch protection'}`
    );
  }

  return {
    path: params.filePath,
    commitSha: res.data.commit.sha,
    commitUrl: res.data.commit.html_url,
    contentSha: res.data.content.sha,
    branch: target.branch,
    repo: `${target.owner}/${target.repo}`,
  };
}

export async function deletePortfolioFileFromGitHub(params: {
  filePath: string;
  message: string;
  expectedSha?: string;
}): Promise<{ path: string; commitSha: string; commitUrl: string }> {
  if (!isGitHubWriteConfigured()) {
    throw new Error(
      'GITHUB_TOKEN is not configured on the server. Add a fine-grained GitHub PAT with Contents Read/Write permission.'
    );
  }

  const check = validateDeleteContentPath(params.filePath);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const target = getRepoTarget();
  const apiUrl = `https://api.github.com/repos/${target.owner}/${target.repo}/contents/${encodeRepoPath(check.path)}`;

  let sha = params.expectedSha;
  if (!sha) {
    const existing = await fetchGitHubJson<{ sha: string }>(
      `${apiUrl}?ref=${encodeURIComponent(target.branch)}`
    );
    if (!existing.ok || !existing.data?.sha) {
      throw new Error(`Cannot delete "${check.path}": file does not exist on ${target.branch}`);
    }
    sha = existing.data.sha;
  }

  const res = await fetchGitHubJson<{ commit: { sha: string; html_url: string } }>(apiUrl, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      sha,
      branch: target.branch,
    }),
  });

  if (!res.ok || !res.data) {
    throw new Error(`GitHub delete failed (${res.status}): ${res.errorText || 'Unknown error'}`);
  }

  return {
    path: check.path,
    commitSha: res.data.commit.sha,
    commitUrl: res.data.commit.html_url,
  };
}

export async function getGitHubDeploymentStatus(): Promise<DeployStatusSnapshot> {
  const target = getRepoTarget();
  const repoSlug = `${target.owner}/${target.repo}`;
  const configured = isGitHubWriteConfigured();

  if (!configured) {
    return {
      githubConfigured: false,
      repo: repoSlug,
      branch: target.branch,
    };
  }

  const [commitRes, deployRes] = await Promise.all([
    fetchGitHubJson<{
      sha: string;
      html_url: string;
      commit: { message: string; author: { date: string } };
    }>(`https://api.github.com/repos/${target.owner}/${target.repo}/commits/${encodeURIComponent(target.branch)}`),
    fetchGitHubJson<
      Array<{
        id: number;
        environment: string;
        created_at: string;
        statuses_url: string;
      }>
    >(`https://api.github.com/repos/${target.owner}/${target.repo}/deployments?ref=${encodeURIComponent(target.branch)}&per_page=1`),
  ]);

  let deploymentInfo: DeployStatusSnapshot['deployment'];
  if (deployRes.ok && Array.isArray(deployRes.data) && deployRes.data[0]) {
    const dep = deployRes.data[0];
    const statusRes = await fetchGitHubJson<
      Array<{ state: string; description?: string; target_url?: string }>
    >(`https://api.github.com/repos/${target.owner}/${target.repo}/deployments/${dep.id}/statuses?per_page=1`);

    const latestStatus = statusRes.ok && Array.isArray(statusRes.data) ? statusRes.data[0] : undefined;
    deploymentInfo = {
      state: latestStatus?.state || 'pending',
      description: latestStatus?.description,
      environment: dep.environment,
      createdAt: dep.created_at,
      targetUrl: latestStatus?.target_url,
    };
  }

  return {
    githubConfigured: true,
    repo: repoSlug,
    branch: target.branch,
    ...(commitRes.ok && commitRes.data
      ? {
          latestCommit: {
            sha: commitRes.data.sha.slice(0, 7),
            message: commitRes.data.commit.message.split('\n')[0],
            date: commitRes.data.commit.author?.date || '',
            url: commitRes.data.html_url,
          },
        }
      : {}),
    ...(deploymentInfo ? { deployment: deploymentInfo } : {}),
  };
}
