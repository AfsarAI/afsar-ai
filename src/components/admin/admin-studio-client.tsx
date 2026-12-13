'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  LogOut,
  Plus,
  Save,
  Trash2,
  Github,
  FileText,
  Upload,
  Eye,
  Code2,
  FormInput,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  FolderGit2,
  User,
  Link2,
  FileUp,
  Star,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { StructuredProfileEditor } from './structured-profile-editor';
import { ContentCategory } from '@/lib/content/schema';
import {
  serializeFrontmatterAndBody,
  splitFrontmatterForPreview,
  todayIsoDate,
  validateAndSerializeDocument,
} from '@/lib/content/serializer';

interface RepoFileEntry {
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

interface DeployStatusSnapshot {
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

interface AdminStudioClientProps {
  owner: string;
  method: string;
}

type StudioView = 'editor' | 'import_github' | 'import_text' | 'upload_pdf';
type EditorTab = 'form' | 'raw' | 'preview';

const inputCls =
  'w-full h-9 px-3 rounded-xl bg-surface-2 border border-border text-xs text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent';
const textareaCls =
  'w-full p-3 rounded-xl bg-surface-2 border border-border text-xs text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-y';
const labelCls = 'text-[11px] font-mono uppercase tracking-wider text-muted block mb-1';

const SINGLETON_PROTECTED = new Set([
  'content/profile/about.md',
  'content/profile/achievements.md',
  'content/profile/contact.md',
  'content/profile/education.md',
  'content/profile/experience.md',
  'content/profile/skills.md',
  'content/links/links.md',
  'content/resume/resume.md',
]);

export function AdminStudioClient({ owner, method }: AdminStudioClientProps) {
  const [files, setFiles] = React.useState<RepoFileEntry[]>([]);
  const [resumePdfExists, setResumePdfExists] = React.useState(false);
  const [contentSource, setContentSource] = React.useState<'github' | 'local'>('local');
  const [status, setStatus] = React.useState<DeployStatusSnapshot | null>(null);
  const [isLoadingList, setIsLoadingList] = React.useState(true);

  const [studioView, setStudioView] = React.useState<StudioView>('editor');
  const [editorTab, setEditorTab] = React.useState<EditorTab>('form');

  // Active document state
  const [activePath, setActivePath] = React.useState<string>('content/profile/education.md');
  const [activeSha, setActiveSha] = React.useState<string | undefined>(undefined);
  const [isNewFile, setIsNewFile] = React.useState(false);
  const [frontmatter, setFrontmatter] = React.useState<Record<string, unknown>>({});
  const [body, setBody] = React.useState('');
  const [rawMarkdown, setRawMarkdown] = React.useState('');
  const [commitMessage, setCommitMessage] = React.useState('');
  const [isLoadingFile, setIsLoadingFile] = React.useState(false);

  // Action feedback state
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: 'success' | 'error';
    message: string;
    commitUrl?: string;
    commitSha?: string;
    details?: string[];
  } | null>(null);

  // GitHub Repo Importer state
  const [repoUrl, setRepoUrl] = React.useState('');
  const [repoRole, setRepoRole] = React.useState('Creator & Lead Developer');
  const [repoFeatured, setRepoFeatured] = React.useState(true);
  const [repoUseAi, setRepoUseAi] = React.useState(true);
  const [isImportingRepo, setIsImportingRepo] = React.useState(false);

  // Raw Text / File Importer state
  const [importText, setImportText] = React.useState('');
  const [importFilename, setImportFilename] = React.useState('');
  const [importCategory, setImportCategory] = React.useState<ContentCategory>('project');
  const [importSlug, setImportSlug] = React.useState('');
  const [importTitle, setImportTitle] = React.useState('');
  const [isImportingText, setIsImportingText] = React.useState(false);

  // Resume PDF Upload state
  const [selectedPdf, setSelectedPdf] = React.useState<File | null>(null);
  const [pdfCommitMsg, setPdfCommitMsg] = React.useState('assets(admin): update public/resume.pdf');
  const [isUploadingPdf, setIsUploadingPdf] = React.useState(false);

  const loadContentIndex = React.useCallback(async () => {
    setIsLoadingList(true);
    try {
      const res = await fetch('/api/admin/content', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/admin';
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setFiles(data.files || []);
        setResumePdfExists(Boolean(data.resumePdfExists));
        setContentSource(data.source || 'local');
        setStatus(data.status || null);
      }
    } catch {
      setBanner({ type: 'error', message: 'Failed to load repository content list.' });
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  const openFile = React.useCallback(async (targetPath: string) => {
    setStudioView('editor');
    setIsLoadingFile(true);
    setConfirmDelete(false);
    setBanner(null);

    try {
      const res = await fetch(
        `/api/admin/content/file?path=${encodeURIComponent(targetPath)}`,
        { cache: 'no-store' }
      );
      if (res.status === 401) {
        window.location.href = '/admin';
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', message: data.error || 'Failed to read file' });
        return;
      }

      setActivePath(data.path);
      setActiveSha(data.sha);
      setIsNewFile(false);
      setFrontmatter(data.frontmatter || {});
      setBody(data.body || '');
      setRawMarkdown(data.rawContent || '');
      setCommitMessage(`content(admin): update ${data.path}`);
    } catch {
      setBanner({ type: 'error', message: 'Network error loading file.' });
    } finally {
      setIsLoadingFile(false);
    }
  }, []);

  React.useEffect(() => {
    loadContentIndex();
    openFile('content/profile/education.md');
  }, [loadContentIndex, openFile]);

  // Keep rawMarkdown synced whenever frontmatter or body changes in Visual Form mode
  const handleUpdateFromForm = React.useCallback(
    (nextFm: Record<string, unknown>, nextBody: string) => {
      const updatedFm = { ...nextFm, updatedAt: todayIsoDate() };
      setFrontmatter(updatedFm);
      setBody(nextBody);
      setRawMarkdown(serializeFrontmatterAndBody(updatedFm, nextBody));
    },
    []
  );

  const handleStartNewProject = () => {
    const slug = 'new-weekly-project';
    const initialFm: Record<string, unknown> = {
      id: slug,
      title: 'New Weekly Project',
      subtitle: 'Short architectural summary of what this project solves',
      category: 'project',
      tags: ['typescript', 'nextjs', 'ai'],
      featured: true,
      github: `https://github.com/${owner}/`,
      demo: '',
      video: '',
      startDate: todayIsoDate(),
      endDate: '',
      role: 'Creator & Lead Engineer',
      updatedAt: todayIsoDate(),
    };
    const initialBody = `# New Weekly Project\n\n## Problem\nDescribe the core engineering problem.\n\n## Architecture & Solution\nExplain the system architecture and design choices.\n\n## Tech Stack\n- **Frontend**: Next.js, TypeScript, Tailwind CSS\n\n## Key Features & Highlights\n- Feature 1`;

    setStudioView('editor');
    setEditorTab('form');
    setIsNewFile(true);
    setActiveSha(undefined);
    setActivePath(`content/projects/${slug}.md`);
    setFrontmatter(initialFm);
    setBody(initialBody);
    setRawMarkdown(serializeFrontmatterAndBody(initialFm, initialBody));
    setCommitMessage(`content(admin): add project ${slug}`);
    setBanner(null);
    setConfirmDelete(false);
  };

  const handlePublish = async () => {
    setBanner(null);
    setIsPublishing(true);

    try {
      let targetPath = activePath;
      let payloadRaw = rawMarkdown;

      if (editorTab !== 'raw') {
        if (isNewFile && frontmatter.category === 'project' && typeof frontmatter.id === 'string') {
          targetPath = `content/projects/${frontmatter.id.trim()}.md`;
          setActivePath(targetPath);
        }

        const validation = validateAndSerializeDocument(
          targetPath,
          { ...frontmatter, updatedAt: todayIsoDate() },
          body
        );
        if (!validation.valid) {
          setBanner({
            type: 'error',
            message: 'Validation failed before publishing.',
            details: validation.errors,
          });
          return;
        }
        payloadRaw = validation.markdown;
        setRawMarkdown(payloadRaw);
      }

      const res = await fetch('/api/admin/content/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: targetPath,
          rawMarkdown: payloadRaw,
          sha: isNewFile ? undefined : activeSha,
          commitMessage: commitMessage.trim() || `content(admin): update ${targetPath}`,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({
          type: 'error',
          message: data.error || 'Publish failed.',
          details: data.validationErrors,
        });
        return;
      }

      setActiveSha(data.result?.contentSha);
      setIsNewFile(false);
      setFrontmatter(data.frontmatter || frontmatter);
      setBody(data.body || body);

      setBanner({
        type: 'success',
        message: `Published ${targetPath} to ${data.result?.repo} (${data.result?.branch}). Vercel will automatically validate, re-index RAG vectors, and redeploy in ~45–60s.`,
        commitUrl: data.result?.commitUrl,
        commitSha: data.result?.commitSha?.slice(0, 7),
      });

      await loadContentIndex();
    } catch {
      setBanner({ type: 'error', message: 'Network error while publishing to GitHub.' });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDelete = async () => {
    if (isNewFile || SINGLETON_PROTECTED.has(activePath)) return;
    setIsPublishing(true);
    setBanner(null);

    try {
      const res = await fetch('/api/admin/content/file', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: activePath,
          sha: activeSha,
          commitMessage: `content(admin): remove ${activePath}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ type: 'error', message: data.error || 'Failed to delete entry.' });
        return;
      }

      setBanner({
        type: 'success',
        message: `Deleted ${activePath} from GitHub. Vercel will rebuild and re-index automatically.`,
        commitUrl: data.result?.commitUrl,
        commitSha: data.result?.commitSha?.slice(0, 7),
      });
      setConfirmDelete(false);
      await loadContentIndex();
      await openFile('content/profile/education.md');
    } catch {
      setBanner({ type: 'error', message: 'Network error while deleting file.' });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleImportGitHubRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim() || isImportingRepo) return;

    setIsImportingRepo(true);
    setBanner(null);

    try {
      const res = await fetch('/api/admin/import-github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoUrl: repoUrl.trim(),
          role: repoRole.trim(),
          featured: repoFeatured,
          useAi: repoUseAi,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.draft) {
        setBanner({ type: 'error', message: data.error || 'Failed to import repository.' });
        return;
      }

      const { draft } = data;
      const existing = files.find((f) => f.path === draft.filePath);

      setActivePath(draft.filePath);
      setIsNewFile(!existing);
      setActiveSha(existing?.sha);
      setFrontmatter(draft.frontmatter);
      setBody(draft.body);
      setRawMarkdown(draft.rawMarkdown);
      setCommitMessage(`content(admin): import ${draft.frontmatter.title} from GitHub`);
      setStudioView('editor');
      setEditorTab('form');

      setBanner({
        type: 'success',
        message: `Imported "${draft.repoMeta.fullName}" (${draft.usedAi ? 'AI-synthesized summary' : 'deterministic README extraction'}). Review fields below and click Validate & Publish.`,
      });
    } catch {
      setBanner({ type: 'error', message: 'Network error importing GitHub repository.' });
    } finally {
      setIsImportingRepo(false);
    }
  };

  const handleFileSelectForTextImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFilename(file.name);
    const text = await file.text();
    setImportText(text);
  };

  const handleImportText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim() || isImportingText) return;
    setIsImportingText(true);
    setBanner(null);

    try {
      const res = await fetch('/api/admin/import-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: importText,
          filename: importFilename || undefined,
          targetCategory: importCategory,
          targetSlug: importSlug.trim() || undefined,
          title: importTitle.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.draft) {
        setBanner({ type: 'error', message: data.error || 'Failed to parse text/file.' });
        return;
      }

      const { draft } = data;
      const existing = files.find((f) => f.path === draft.filePath);

      setActivePath(draft.filePath);
      setIsNewFile(!existing);
      setActiveSha(existing?.sha);
      setFrontmatter(draft.frontmatter);
      setBody(draft.body);
      setRawMarkdown(draft.rawMarkdown);
      setCommitMessage(`content(admin): ${existing ? 'update' : 'add'} ${draft.filePath}`);
      setStudioView('editor');
      setEditorTab(draft.filePath.startsWith('content/projects/') ? 'form' : 'raw');

      if (draft.validationErrors?.length > 0) {
        setBanner({
          type: 'error',
          message: 'Draft loaded with schema warnings — please review before publishing.',
          details: draft.validationErrors,
        });
      } else {
        setBanner({
          type: 'success',
          message: `Draft prepared for ${draft.filePath}. Review and click Validate & Publish.`,
        });
      }
    } catch {
      setBanner({ type: 'error', message: 'Network error importing text.' });
    } finally {
      setIsImportingText(false);
    }
  };

  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPdf || isUploadingPdf) return;
    setIsUploadingPdf(true);
    setBanner(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedPdf);
      formData.append('commitMessage', pdfCommitMsg);

      const res = await fetch('/api/admin/upload-resume', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ type: 'error', message: data.error || 'Failed to upload PDF.' });
        return;
      }

      setBanner({
        type: 'success',
        message: `Uploaded public/resume.pdf (${Math.round((data.bytes || 0) / 1024)} KB) to GitHub! Vercel will redeploy automatically.`,
        commitUrl: data.result?.commitUrl,
        commitSha: data.result?.commitSha?.slice(0, 7),
      });
      setSelectedPdf(null);
      await loadContentIndex();
    } catch {
      setBanner({ type: 'error', message: 'Network error uploading resume PDF.' });
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    window.location.href = '/admin';
  };

  const profileFiles = files.filter((f) => f.area === 'profile');
  const projectFiles = files.filter((f) => f.area === 'projects');
  const otherFiles = files.filter((f) => f.area === 'links' || f.area === 'resume');
  const isProjectFile = activePath.startsWith('content/projects/');

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-[#0e1118]/90 backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent-light">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight">Afsar AI Studio</span>
                <Badge variant="accent" className="text-[10px]">
                  @{owner} ({method === 'github_oauth' ? 'GitHub OAuth' : 'Passphrase'})
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted font-mono mt-0.5">
                <span>
                  Source: {contentSource === 'github' ? 'GitHub Live' : 'Local Filesystem'}
                </span>
                {status && (
                  <>
                    <span>·</span>
                    <span>
                      {status.repo}@{status.branch}
                    </span>
                  </>
                )}
                {status?.latestCommit && (
                  <>
                    <span>·</span>
                    <a
                      href={status.latestCommit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent-light hover:underline"
                    >
                      HEAD {status.latestCommit.sha}
                    </a>
                  </>
                )}
                {status?.deployment && (
                  <>
                    <span>·</span>
                    <span
                      className={
                        status.deployment.state === 'success'
                          ? 'text-emerald-light'
                          : 'text-amber-300'
                      }
                    >
                      Deploy: {status.deployment.state}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={loadContentIndex}
              disabled={isLoadingList}
              className="text-xs gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Status</span>
            </Button>

            <Link href="/" target="_blank">
              <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5">
                <span>View Portfolio</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              className="text-xs gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Studio Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar */}
        <aside className="lg:col-span-3 space-y-5">
          {status && !status.githubConfigured && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1">
              <p className="font-semibold">GITHUB_TOKEN Not Set</p>
              <p className="text-[11px] leading-relaxed text-amber-200/80">
                Reads work locally, but publishing commits requires a fine-grained{' '}
                <code className="font-mono">GITHUB_TOKEN</code> with Contents Read/Write.
              </p>
            </div>
          )}

          {/* Quick Action Importers */}
          <Card className="p-3.5 space-y-1.5 bg-surface-1/90">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted px-1.5 block mb-1">
              Quick Workflows
            </span>
            <button
              type="button"
              onClick={handleStartNewProject}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-accent/15 hover:bg-accent/25 text-accent-light border border-accent/30 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Project Entry</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioView('import_github');
                setBanner(null);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                studioView === 'import_github'
                  ? 'bg-surface-3 border-accent/40 text-foreground'
                  : 'bg-surface-2/60 border-border text-muted hover:text-foreground'
              }`}
            >
              <Github className="h-3.5 w-3.5 text-accent-light" />
              <span>Import from GitHub Repo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioView('import_text');
                setBanner(null);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                studioView === 'import_text'
                  ? 'bg-surface-3 border-accent/40 text-foreground'
                  : 'bg-surface-2/60 border-border text-muted hover:text-foreground'
              }`}
            >
              <Upload className="h-3.5 w-3.5 text-emerald-light" />
              <span>Upload .md/.txt or Notes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioView('upload_pdf');
                setBanner(null);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                studioView === 'upload_pdf'
                  ? 'bg-surface-3 border-accent/40 text-foreground'
                  : 'bg-surface-2/60 border-border text-muted hover:text-foreground'
              }`}
            >
              <FileUp className="h-3.5 w-3.5 text-cyan-light" />
              <span>Update resume.pdf</span>
            </button>
          </Card>

          {/* Profile Entries */}
          <Card className="p-3.5 space-y-1 bg-surface-1/90">
            <div className="flex items-center gap-1.5 px-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-muted">
              <User className="h-3 w-3" />
              <span>Profile Sections</span>
            </div>
            {profileFiles.map((f) => {
              const active = studioView === 'editor' && activePath === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.08]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60'
                  }`}
                >
                  <span className="truncate capitalize">{f.slug}</span>
                  {f.updatedAt && (
                    <span className="text-[10px] font-mono text-muted/60">{f.updatedAt}</span>
                  )}
                </button>
              );
            })}
          </Card>

          {/* Projects Entries */}
          <Card className="p-3.5 space-y-1 bg-surface-1/90">
            <div className="flex items-center justify-between px-1.5 pb-1">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
                <FolderGit2 className="h-3 w-3" />
                <span>Projects ({projectFiles.length})</span>
              </div>
            </div>
            {projectFiles.map((f) => {
              const active = studioView === 'editor' && activePath === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.08]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60'
                  }`}
                >
                  <span className="truncate">{f.title || f.slug}</span>
                  {f.featured && (
                    <Star className="h-3 w-3 text-accent-light flex-shrink-0 fill-current" />
                  )}
                </button>
              );
            })}
          </Card>

          {/* Links & Resume */}
          <Card className="p-3.5 space-y-1 bg-surface-1/90">
            <div className="flex items-center gap-1.5 px-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-muted">
              <Link2 className="h-3 w-3" />
              <span>Links &amp; Resume</span>
            </div>
            {otherFiles.map((f) => {
              const active = studioView === 'editor' && activePath === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.08]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60'
                  }`}
                >
                  <span className="truncate capitalize">{f.slug}</span>
                  <FileText className="h-3 w-3 text-muted/60" />
                </button>
              );
            })}
          </Card>
        </aside>

        {/* Right Main Studio Workspace */}
        <main className="lg:col-span-9 space-y-4">
          {banner && (
            <div
              className={`p-4 rounded-2xl border text-xs flex flex-col gap-2 ${
                banner.type === 'success'
                  ? 'bg-emerald/10 border-emerald/30 text-emerald-light'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  {banner.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  )}
                  <span>{banner.message}</span>
                </div>
                {banner.commitUrl && (
                  <a
                    href={banner.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline font-mono flex-shrink-0"
                  >
                    <span>Commit {banner.commitSha}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              {banner.details && banner.details.length > 0 && (
                <ul className="pl-6 list-disc space-y-1 text-[11px]">
                  {banner.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* VIEW 1: GITHUB REPO AUTO-IMPORTER */}
          {studioView === 'import_github' && (
            <Card className="p-6 space-y-5 bg-surface-1/95">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-accent-light uppercase">
                  <Github className="h-3.5 w-3.5" />
                  <span>GitHub Repository Auto-Importer</span>
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  Turn Any GitHub Repo into a Portfolio Project Draft
                </h2>
                <p className="text-xs text-muted leading-relaxed">
                  Fetches repository metadata, topics, languages, and README.md server-side, then
                  transforms it into a schema-validated Markdown project entry ready for review.
                </p>
              </div>

              <form onSubmit={handleImportGitHubRepo} className="space-y-4">
                <div>
                  <label className={labelCls}>GitHub Repository URL or owner/repo</label>
                  <input
                    type="text"
                    required
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder={`https://github.com/${owner}/your-project-repo`}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Your Role</label>
                    <input
                      type="text"
                      value={repoRole}
                      onChange={(e) => setRepoRole(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repoFeatured}
                        onChange={(e) => setRepoFeatured(e.target.checked)}
                        className="rounded border-border bg-surface-2 text-accent"
                      />
                      <span>Mark as Featured Project</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repoUseAi}
                        onChange={(e) => setRepoUseAi(e.target.checked)}
                        className="rounded border-border bg-surface-2 text-accent"
                      />
                      <span>Synthesize concise highlights with configured LLM (falls back safely)</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    type="submit"
                    variant="accent"
                    size="md"
                    disabled={isImportingRepo || !repoUrl.trim()}
                    className="text-xs gap-2"
                  >
                    <Github className="h-4 w-4" />
                    <span>
                      {isImportingRepo ? 'Fetching Repo & Generating Draft...' : 'Fetch & Generate Draft'}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => setStudioView('editor')}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* VIEW 2: FILE OR RAW TEXT UPLOAD */}
          {studioView === 'import_text' && (
            <Card className="p-6 space-y-5 bg-surface-1/95">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-light uppercase">
                  <Upload className="h-3.5 w-3.5" />
                  <span>File &amp; Raw Notes Importer</span>
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  Upload .md / .txt File or Paste Unstructured Notes
                </h2>
                <p className="text-xs text-muted">
                  Converts raw text or Markdown files into validated frontmatter + Markdown inside
                  the editor for preview before committing.
                </p>
              </div>

              <form onSubmit={handleImportText} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Target Category</label>
                    <select
                      className={inputCls}
                      value={importCategory}
                      onChange={(e) => setImportCategory(e.target.value as ContentCategory)}
                    >
                      <option value="project">Project (content/projects/)</option>
                      <option value="profile">Profile Section (content/profile/)</option>
                      <option value="resume">Resume Markdown (content/resume/)</option>
                      <option value="links">Verified Links (content/links/)</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Target Slug (optional)</label>
                    <input
                      className={inputCls}
                      value={importSlug}
                      onChange={(e) => setImportSlug(e.target.value)}
                      placeholder="e.g. my-new-project"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Title Override (optional)</label>
                    <input
                      className={inputCls}
                      value={importTitle}
                      onChange={(e) => setImportTitle(e.target.value)}
                      placeholder="Auto-detected if blank"
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Load from .md or .txt File (Optional)</label>
                  <input
                    type="file"
                    accept=".md,.markdown,.txt"
                    onChange={handleFileSelectForTextImport}
                    className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border file:border-border file:text-xs file:font-medium file:bg-surface-2 file:text-foreground hover:file:bg-surface-3"
                  />
                </div>

                <div>
                  <label className={labelCls}>Markdown or Unstructured Notes</label>
                  <textarea
                    rows={10}
                    required
                    className={`${textareaCls} font-mono`}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Paste Markdown (with or without frontmatter) or raw project/experience notes..."
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="submit"
                    variant="accent"
                    size="md"
                    disabled={isImportingText || !importText.trim()}
                    className="text-xs gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{isImportingText ? 'Transforming...' : 'Parse & Load in Editor'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => setStudioView('editor')}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* VIEW 3: RESUME PDF UPLOAD */}
          {studioView === 'upload_pdf' && (
            <Card className="p-6 space-y-5 bg-surface-1/95">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-light uppercase">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Static Resume Asset Manager</span>
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  Upload Updated Resume PDF (public/resume.pdf)
                </h2>
                <p className="text-xs text-muted">
                  Current status:{' '}
                  <strong className="text-foreground">
                    {resumePdfExists ? 'public/resume.pdf is live' : 'No resume.pdf found'}
                  </strong>
                  . Max size 3.5 MB (Vercel serverless safe). Verified with{' '}
                  <code className="font-mono">%PDF-</code> signature check before committing.
                </p>
              </div>

              <form onSubmit={handleUploadPdf} className="space-y-4">
                <div>
                  <label className={labelCls}>Select PDF File</label>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    onChange={(e) => setSelectedPdf(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border file:border-border file:text-xs file:font-medium file:bg-surface-2 file:text-foreground hover:file:bg-surface-3"
                  />
                </div>

                <div>
                  <label className={labelCls}>Commit Message</label>
                  <input
                    className={inputCls}
                    value={pdfCommitMsg}
                    onChange={(e) => setPdfCommitMsg(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="submit"
                    variant="accent"
                    size="md"
                    disabled={!selectedPdf || isUploadingPdf}
                    className="text-xs gap-2"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>{isUploadingPdf ? 'Uploading to GitHub...' : 'Commit public/resume.pdf'}</span>
                  </Button>
                  <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                    <Button type="button" variant="outline" size="md" className="text-xs gap-1.5">
                      <span>View Current PDF</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </a>
                </div>
              </form>
            </Card>
          )}

          {/* VIEW 4: CONTENT EDITOR & LIVE PREVIEW */}
          {studioView === 'editor' && (
            <Card className="p-5 sm:p-6 space-y-5 bg-surface-1/95">
              {/* Editor Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/60">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {activePath}
                    </Badge>
                    {isNewFile && <Badge variant="accent">New Uncommitted Draft</Badge>}
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-border self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      if (editorTab === 'raw') {
                        const split = splitFrontmatterForPreview(rawMarkdown);
                        if (split.frontmatter) setFrontmatter(split.frontmatter);
                        setBody(split.body);
                      }
                      setEditorTab('form');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      editorTab === 'form'
                        ? 'bg-surface-3 text-foreground'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <FormInput className="h-3.5 w-3.5" />
                    <span>Visual Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('raw')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      editorTab === 'raw'
                        ? 'bg-surface-3 text-foreground'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Raw Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editorTab === 'raw') {
                        const split = splitFrontmatterForPreview(rawMarkdown);
                        if (split.frontmatter) setFrontmatter(split.frontmatter);
                        setBody(split.body);
                      }
                      setEditorTab('preview');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      editorTab === 'preview'
                        ? 'bg-surface-3 text-foreground'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Live Preview</span>
                  </button>
                </div>
              </div>

              {isLoadingFile ? (
                <div className="py-16 text-center text-xs text-muted">Loading document...</div>
              ) : (
                <>
                  {/* Visual Form Tab */}
                  {editorTab === 'form' && (
                    <div className="space-y-5">
                      {/* Project Frontmatter Form */}
                      {isProjectFile ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-surface-2/40 border border-border">
                            <div>
                              <label className={labelCls}>Project Slug ID (lowercase-hyphens)</label>
                              <input
                                className={inputCls}
                                disabled={!isNewFile}
                                value={String(frontmatter.id || '')}
                                onChange={(e) => {
                                  const clean = e.target.value
                                    .toLowerCase()
                                    .replace(/[^a-z0-9-]/g, '-');
                                  handleUpdateFromForm({ ...frontmatter, id: clean }, body);
                                  if (isNewFile && clean) {
                                    setActivePath(`content/projects/${clean}.md`);
                                  }
                                }}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Project Title</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.title || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm({ ...frontmatter, title: e.target.value }, body)
                                }
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelCls}>Subtitle</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.subtitle || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm(
                                    { ...frontmatter, subtitle: e.target.value },
                                    body
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Role</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.role || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm({ ...frontmatter, role: e.target.value }, body)
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Tags (comma-separated)</label>
                              <input
                                className={inputCls}
                                value={
                                  Array.isArray(frontmatter.tags)
                                    ? frontmatter.tags.join(', ')
                                    : ''
                                }
                                onChange={(e) =>
                                  handleUpdateFromForm(
                                    {
                                      ...frontmatter,
                                      tags: e.target.value
                                        .split(',')
                                        .map((t) => t.trim())
                                        .filter(Boolean),
                                    },
                                    body
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Start Date (YYYY-MM-DD)</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.startDate || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm(
                                    { ...frontmatter, startDate: e.target.value },
                                    body
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>End Date (YYYY-MM-DD)</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.endDate || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm(
                                    { ...frontmatter, endDate: e.target.value },
                                    body
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>GitHub URL</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.github || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm(
                                    { ...frontmatter, github: e.target.value },
                                    body
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Live Demo URL</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.demo || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm({ ...frontmatter, demo: e.target.value }, body)
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Demo Video URL</label>
                              <input
                                className={inputCls}
                                value={String(frontmatter.video || '')}
                                onChange={(e) =>
                                  handleUpdateFromForm({ ...frontmatter, video: e.target.value }, body)
                                }
                              />
                            </div>
                            <div className="flex items-end pb-1.5">
                              <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(frontmatter.featured)}
                                  onChange={(e) =>
                                    handleUpdateFromForm(
                                      { ...frontmatter, featured: e.target.checked },
                                      body
                                    )
                                  }
                                  className="rounded border-border bg-surface-2 text-accent"
                                />
                                <span>Featured Project</span>
                              </label>
                            </div>
                          </div>

                          <div>
                            <label className={labelCls}>Project Architecture Markdown Body</label>
                            <textarea
                              rows={14}
                              className={`${textareaCls} font-mono`}
                              value={body}
                              onChange={(e) => handleUpdateFromForm(frontmatter, e.target.value)}
                            />
                          </div>
                        </div>
                      ) : (
                        <StructuredProfileEditor
                          filePath={activePath}
                          frontmatter={frontmatter}
                          body={body}
                          onChangeFrontmatter={(nextFm) => handleUpdateFromForm(nextFm, body)}
                          onChangeBody={(nextBody) => handleUpdateFromForm(frontmatter, nextBody)}
                        />
                      )}
                    </div>
                  )}

                  {/* Raw Markdown Tab */}
                  {editorTab === 'raw' && (
                    <div className="space-y-2">
                      <label className={labelCls}>
                        Full YAML Frontmatter + Markdown Source
                      </label>
                      <textarea
                        rows={22}
                        className={`${textareaCls} font-mono text-xs leading-relaxed`}
                        value={rawMarkdown}
                        onChange={(e) => setRawMarkdown(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Live Preview Tab */}
                  {editorTab === 'preview' && (
                    <div className="p-5 rounded-2xl bg-background/70 border border-border">
                      <MarkdownRenderer content={body} size="base" />
                    </div>
                  )}

                  {/* Publish Footer Bar */}
                  <div className="pt-4 border-t border-border/60 flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3">
                    <div className="flex-1">
                      <label className={labelCls}>Git Commit Message</label>
                      <input
                        className={inputCls}
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        placeholder={`content(admin): update ${activePath}`}
                      />
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!isNewFile && !SINGLETON_PROTECTED.has(activePath) && (
                        <>
                          {!confirmDelete ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="md"
                              onClick={() => setConfirmDelete(true)}
                              className="text-xs text-red-300 border-red-500/30 hover:bg-red-500/10 gap-1.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </Button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                onClick={handleDelete}
                                disabled={isPublishing}
                                className="text-xs bg-red-500/20 border-red-500/40 text-red-200 hover:bg-red-500/30"
                              >
                                Confirm Delete
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="md"
                                onClick={() => setConfirmDelete(false)}
                                className="text-xs"
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </>
                      )}

                      <Button
                        type="button"
                        variant="accent"
                        size="md"
                        onClick={handlePublish}
                        disabled={isPublishing}
                        className="text-xs gap-2 px-5"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{isPublishing ? 'Publishing...' : 'Validate & Publish to GitHub'}</span>
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
