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
  Pencil,
  Lock,
  X,
  Columns2,
  FileCode2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { StructuredProfileEditor } from './structured-profile-editor';
import { AdminPublicPreview } from './admin-public-preview';
import {
  DestructiveConfirmModal,
  DiscardChangesModal,
  PublishConfirmModal,
} from './admin-modals';
import { ContentCategory } from '@/lib/content/schema';
import {
  serializeFrontmatterAndBody,
  splitFrontmatterForPreview,
  todayIsoDate,
  validateAndSerializeDocument,
  validateRawMarkdownForPreview,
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

interface DocumentSnapshot {
  path: string;
  rawMarkdown: string;
  frontmatter: Record<string, unknown>;
  body: string;
  sha?: string;
}

interface PendingPublishPayload {
  path: string;
  rawMarkdown: string;
  frontmatter: Record<string, unknown>;
  body: string;
}

const inputCls =
  'w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.1] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors';
const textareaCls =
  'w-full p-3.5 rounded-xl bg-surface-2 border border-white/[0.1] text-sm text-foreground leading-relaxed placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-y transition-colors';
const labelCls =
  'text-xs font-mono uppercase tracking-wider text-foreground/75 block mb-1.5';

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

const PROFILE_ORDER = [
  'about',
  'experience',
  'education',
  'skills',
  'achievements',
  'contact',
];

function normalizeText(value: string): string {
  return value.replace(/\r\n/g, '\n').trim();
}

export function AdminStudioClient({ owner, method }: AdminStudioClientProps) {
  const [files, setFiles] = React.useState<RepoFileEntry[]>([]);
  const [resumePdfExists, setResumePdfExists] = React.useState(false);
  const [contentSource, setContentSource] = React.useState<'github' | 'local'>('local');
  const [status, setStatus] = React.useState<DeployStatusSnapshot | null>(null);
  const [isLoadingList, setIsLoadingList] = React.useState(true);

  const [studioView, setStudioView] = React.useState<StudioView>('editor');
  const [isEditing, setIsEditing] = React.useState(false);
  const [editorTab, setEditorTab] = React.useState<EditorTab>('form');
  const [splitPreview, setSplitPreview] = React.useState(false);

  // Active document state
  const [activePath, setActivePath] = React.useState<string>('content/profile/about.md');
  const [activeSha, setActiveSha] = React.useState<string | undefined>(undefined);
  const [isNewFile, setIsNewFile] = React.useState(false);
  const [frontmatter, setFrontmatter] = React.useState<Record<string, unknown>>({});
  const [body, setBody] = React.useState('');
  const [rawMarkdown, setRawMarkdown] = React.useState('');
  const [commitMessage, setCommitMessage] = React.useState('');
  const [isLoadingFile, setIsLoadingFile] = React.useState(false);

  // Baseline snapshot for accurate isDirty & diff calculation
  const [baseline, setBaseline] = React.useState<DocumentSnapshot>({
    path: 'content/profile/about.md',
    rawMarkdown: '',
    frontmatter: {},
    body: '',
  });

  // Cached context snapshots for 1:1 public preview rendering
  const [contextCache, setContextCache] = React.useState<
    Record<string, { frontmatter: Record<string, unknown>; body: string }>
  >({});

  // Modal & action feedback state
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [pendingPublish, setPendingPublish] = React.useState<PendingPublishPayload | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [pendingNavAction, setPendingNavAction] = React.useState<(() => void) | null>(null);

  const [banner, setBanner] = React.useState<{
    type: 'success' | 'error';
    message: string;
    commitUrl?: string;
    commitSha?: string;
    details?: string[];
  } | null>(null);

  // Primary Workflow 1: Markdown / Text File Importer state
  const [importText, setImportText] = React.useState('');
  const [importFilename, setImportFilename] = React.useState('');
  const [importCategory, setImportCategory] = React.useState<ContentCategory>('project');
  const [importSlug, setImportSlug] = React.useState('');
  const [importTitle, setImportTitle] = React.useState('');
  const [isDraggingOver, setIsDraggingOver] = React.useState(false);
  const [isImportingText, setIsImportingText] = React.useState(false);

  // Primary Workflow 2: GitHub Repo Importer state
  const [repoUrl, setRepoUrl] = React.useState('');
  const [repoRole, setRepoRole] = React.useState('Creator & Lead Developer');
  const [repoFeatured, setRepoFeatured] = React.useState(true);
  const [repoUseAi, setRepoUseAi] = React.useState(true);
  const [isImportingRepo, setIsImportingRepo] = React.useState(false);

  // Resume PDF Upload state
  const [selectedPdf, setSelectedPdf] = React.useState<File | null>(null);
  const [pdfCommitMsg, setPdfCommitMsg] = React.useState(
    'assets(admin): update public/resume.pdf'
  );
  const [isUploadingPdf, setIsUploadingPdf] = React.useState(false);

  // Compute current comparable markdown and dirty state
  const currentComparableRaw = React.useMemo(() => {
    if (editorTab === 'raw') {
      return normalizeText(rawMarkdown);
    }
    if (!body.trim() && Object.keys(frontmatter).length === 0) {
      return '';
    }
    return normalizeText(serializeFrontmatterAndBody(frontmatter, body));
  }, [editorTab, rawMarkdown, frontmatter, body]);

  const isDirty = React.useMemo(() => {
    if (!isEditing) return false;
    if (isNewFile) return currentComparableRaw.length > 0;
    return currentComparableRaw !== normalizeText(baseline.rawMarkdown);
  }, [isEditing, isNewFile, currentComparableRaw, baseline.rawMarkdown]);

  // Warn browser tab close when unsaved edits exist
  React.useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Client-side quick inspection of pasted/dropped markdown in Primary Importer
  const importLivePreview = React.useMemo(() => {
    const trimmed = importText.trim();
    if (!trimmed) return null;
    const split = splitFrontmatterForPreview(trimmed);
    const hasFm = Boolean(split.frontmatter && Object.keys(split.frontmatter).length > 0);
    let schemaErrors: string[] = [];
    if (hasFm && split.frontmatter) {
      const targetSlug =
        importSlug.trim() ||
        (typeof split.frontmatter.id === 'string' ? split.frontmatter.id : 'draft-entry');
      const targetPath =
        importCategory === 'project'
          ? `content/projects/${targetSlug}.md`
          : importCategory === 'profile'
          ? `content/profile/${targetSlug}.md`
          : importCategory === 'links'
          ? 'content/links/links.md'
          : 'content/resume/resume.md';
      const check = validateRawMarkdownForPreview(targetPath, trimmed);
      if (!check.valid) {
        schemaErrors = check.errors;
      }
    }
    return {
      hasFrontmatter: hasFm,
      frontmatter: split.frontmatter,
      schemaErrors,
      lineCount: trimmed.split('\n').length,
    };
  }, [importText, importCategory, importSlug]);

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

  const fetchRawFileSnapshot = React.useCallback(async (targetPath: string) => {
    const res = await fetch(
      `/api/admin/content/file?path=${encodeURIComponent(targetPath)}`,
      { cache: 'no-store' }
    );
    if (res.status === 401) {
      window.location.href = '/admin';
      return null;
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to read file');
    }
    return data as {
      path: string;
      sha?: string;
      rawContent: string;
      frontmatter: Record<string, unknown>;
      body: string;
    };
  }, []);

  // Preload lightweight context files so Live Public Preview of About/Contact has real owner data
  React.useEffect(() => {
    const contextPaths = [
      'content/profile/about.md',
      'content/profile/education.md',
      'content/profile/experience.md',
      'content/profile/contact.md',
      'content/links/links.md',
    ];
    let cancelled = false;
    Promise.all(
      contextPaths.map(async (p) => {
        try {
          const snap = await fetchRawFileSnapshot(p);
          return snap ? { path: p, fm: snap.frontmatter, body: snap.body } : null;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, { frontmatter: Record<string, unknown>; body: string }> = {};
      for (const r of results) {
        if (r) next[r.path] = { frontmatter: r.fm, body: r.body };
      }
      setContextCache((prev) => ({ ...prev, ...next }));
    });
    return () => {
      cancelled = true;
    };
  }, [fetchRawFileSnapshot]);

  const executeOpenFile = React.useCallback(
    async (targetPath: string) => {
      setStudioView('editor');
      setIsEditing(false); // ALWAYS start existing files in Safe Read-Only Live Preview
      setIsLoadingFile(true);
      setDeleteModalOpen(false);
      setPendingPublish(null);
      setBanner(null);

      try {
        const data = await fetchRawFileSnapshot(targetPath);
        if (!data) return;

        setActivePath(data.path);
        setActiveSha(data.sha);
        setIsNewFile(false);
        setFrontmatter(data.frontmatter || {});
        setBody(data.body || '');
        setRawMarkdown(data.rawContent || '');
        setCommitMessage(`content(admin): update ${data.path}`);
        setBaseline({
          path: data.path,
          rawMarkdown: data.rawContent || '',
          frontmatter: data.frontmatter || {},
          body: data.body || '',
          sha: data.sha,
        });
        setContextCache((prev) => ({
          ...prev,
          [data.path]: { frontmatter: data.frontmatter || {}, body: data.body || '' },
        }));
      } catch (err) {
        setBanner({
          type: 'error',
          message: err instanceof Error ? err.message : 'Network error loading file.',
        });
      } finally {
        setIsLoadingFile(false);
      }
    },
    [fetchRawFileSnapshot]
  );

  React.useEffect(() => {
    loadContentIndex();
    executeOpenFile('content/profile/about.md');
  }, [loadContentIndex, executeOpenFile]);

  const guardNavigation = React.useCallback(
    (action: () => void) => {
      if (isDirty) {
        setPendingNavAction(() => action);
        return;
      }
      action();
    },
    [isDirty]
  );

  const openFile = (targetPath: string) => {
    guardNavigation(() => executeOpenFile(targetPath));
  };

  // Keep rawMarkdown synced whenever frontmatter or body changes in Visual Form mode
  // WITHOUT auto-bumping updatedAt on keystrokes so isDirty accurately reverts if changes are undone
  const handleUpdateFromForm = React.useCallback(
    (nextFm: Record<string, unknown>, nextBody: string) => {
      setFrontmatter(nextFm);
      setBody(nextBody);
      setRawMarkdown(serializeFrontmatterAndBody(nextFm, nextBody));
    },
    []
  );

  const handleStartNewProject = () => {
    guardNavigation(() => {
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
      const initialRaw = serializeFrontmatterAndBody(initialFm, initialBody);

      setStudioView('editor');
      setIsEditing(true);
      setEditorTab('form');
      setIsNewFile(true);
      setActiveSha(undefined);
      setActivePath(`content/projects/${slug}.md`);
      setFrontmatter(initialFm);
      setBody(initialBody);
      setRawMarkdown(initialRaw);
      setBaseline({
        path: `content/projects/${slug}.md`,
        rawMarkdown: '',
        frontmatter: {},
        body: '',
      });
      setCommitMessage(`content(admin): add project ${slug}`);
      setBanner(null);
      setDeleteModalOpen(false);
    });
  };

  // Step 1 of Save: Validate schema and open Publish Confirmation Modal with visual diff
  const handlePreparePublish = () => {
    setBanner(null);
    let targetPath = activePath;

    if (editorTab === 'raw') {
      const split = splitFrontmatterForPreview(rawMarkdown);
      const rawCandidate = rawMarkdown;
      const check = validateRawMarkdownForPreview(targetPath, rawCandidate);
      if (!check.valid) {
        setBanner({
          type: 'error',
          message: 'Schema validation failed. Fix the issues below before publishing.',
          details: check.errors,
        });
        return;
      }
      setPendingPublish({
        path: targetPath,
        rawMarkdown: rawCandidate,
        frontmatter: check.frontmatter,
        body: check.body,
      });
      if (split.frontmatter) setFrontmatter(split.frontmatter);
      setBody(split.body);
      return;
    }

    if (isNewFile && frontmatter.category === 'project' && typeof frontmatter.id === 'string') {
      targetPath = `content/projects/${frontmatter.id.trim()}.md`;
      setActivePath(targetPath);
    }

    const candidateFm = { ...frontmatter, updatedAt: todayIsoDate() };
    const validation = validateAndSerializeDocument(targetPath, candidateFm, body);
    if (!validation.valid) {
      setBanner({
        type: 'error',
        message: 'Schema validation failed. Fix the issues below before publishing.',
        details: validation.errors,
      });
      return;
    }

    setPendingPublish({
      path: targetPath,
      rawMarkdown: validation.markdown,
      frontmatter: validation.frontmatter as unknown as Record<string, unknown>,
      body,
    });
  };

  // Step 2 of Save: Execute commit after user confirms diff inside modal
  const handleConfirmPublish = async () => {
    if (!pendingPublish) return;
    setIsPublishing(true);
    setBanner(null);

    try {
      const res = await fetch('/api/admin/content/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: pendingPublish.path,
          rawMarkdown: pendingPublish.rawMarkdown,
          sha: isNewFile ? undefined : activeSha,
          commitMessage:
            commitMessage.trim() || `content(admin): update ${pendingPublish.path}`,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPendingPublish(null);
        setBanner({
          type: 'error',
          message: data.error || 'Publish failed.',
          details: data.validationErrors,
        });
        return;
      }

      const publishedRaw = data.rawMarkdown || pendingPublish.rawMarkdown;
      const publishedFm = data.frontmatter || pendingPublish.frontmatter;
      const publishedBody = data.body || pendingPublish.body;

      setActivePath(pendingPublish.path);
      setActiveSha(data.result?.contentSha);
      setIsNewFile(false);
      setFrontmatter(publishedFm);
      setBody(publishedBody);
      setRawMarkdown(publishedRaw);
      setBaseline({
        path: pendingPublish.path,
        rawMarkdown: publishedRaw,
        frontmatter: publishedFm,
        body: publishedBody,
        sha: data.result?.contentSha,
      });
      setContextCache((prev) => ({
        ...prev,
        [pendingPublish.path]: { frontmatter: publishedFm, body: publishedBody },
      }));
      setPendingPublish(null);
      setIsEditing(false); // Return cleanly to Safe Read-Only Live Preview

      setBanner({
        type: 'success',
        message: `Published ${pendingPublish.path} to ${data.result?.repo} (${data.result?.branch}). Vercel will automatically validate, re-index RAG vectors, and redeploy in ~45–60s.`,
        commitUrl: data.result?.commitUrl,
        commitSha: data.result?.commitSha?.slice(0, 7),
      });

      await loadContentIndex();
    } catch {
      setPendingPublish(null);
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
        setDeleteModalOpen(false);
        setBanner({ type: 'error', message: data.error || 'Failed to delete entry.' });
        return;
      }

      setDeleteModalOpen(false);
      setIsEditing(false);
      setBanner({
        type: 'success',
        message: `Deleted ${activePath} from GitHub. Vercel will rebuild and re-index automatically.`,
        commitUrl: data.result?.commitUrl,
        commitSha: data.result?.commitSha?.slice(0, 7),
      });
      await loadContentIndex();
      await executeOpenFile('content/profile/about.md');
    } catch {
      setDeleteModalOpen(false);
      setBanner({ type: 'error', message: 'Network error while deleting file.' });
    } finally {
      setIsPublishing(false);
    }
  };

  const loadDraftIntoWorkspace = async (draft: {
    filePath: string;
    frontmatter: Record<string, unknown>;
    body: string;
    rawMarkdown: string;
  }, defaultCommitMsg: string, successMessage: string, warnings?: string[]) => {
    const existing = files.find((f) => f.path === draft.filePath);
    let existingRaw = '';
    let existingFm: Record<string, unknown> = {};
    let existingBody = '';
    let existingSha = existing?.sha;

    if (existing) {
      try {
        const snap = await fetchRawFileSnapshot(draft.filePath);
        if (snap) {
          existingRaw = snap.rawContent;
          existingFm = snap.frontmatter;
          existingBody = snap.body;
          existingSha = snap.sha || existingSha;
        }
      } catch {
        // Fallback cleanly if file read fails
      }
    }

    setActivePath(draft.filePath);
    setIsNewFile(!existing);
    setActiveSha(existingSha);
    setFrontmatter(draft.frontmatter);
    setBody(draft.body);
    setRawMarkdown(draft.rawMarkdown);
    setBaseline({
      path: draft.filePath,
      rawMarkdown: existingRaw,
      frontmatter: existingFm,
      body: existingBody,
      sha: existingSha,
    });
    setCommitMessage(defaultCommitMsg);
    setStudioView('editor');
    setIsEditing(true);
    setEditorTab('preview'); // Show Live Public Preview first for imported drafts!

    if (warnings && warnings.length > 0) {
      setBanner({
        type: 'error',
        message: 'Draft loaded with schema warnings — review and fix before publishing.',
        details: warnings,
      });
    } else {
      setBanner({
        type: 'success',
        message: successMessage,
      });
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
      await loadDraftIntoWorkspace(
        draft,
        `content(admin): import ${draft.frontmatter.title} from GitHub`,
        `Imported "${draft.repoMeta.fullName}" (${draft.usedAi ? 'AI-synthesized summary' : 'deterministic README extraction'}). Inspect the Live Public Preview below, switch tabs to refine if needed, then click Save & Publish.`
      );
    } catch {
      setBanner({ type: 'error', message: 'Network error importing GitHub repository.' });
    } finally {
      setIsImportingRepo(false);
    }
  };

  const loadDroppedOrSelectedFile = async (file: File) => {
    setImportFilename(file.name);
    const text = await file.text();
    setImportText(text);
  };

  const handleFileSelectForTextImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadDroppedOrSelectedFile(file);
  };

  const handleDropMarkdownFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await loadDroppedOrSelectedFile(file);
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

      await loadDraftIntoWorkspace(
        draft,
        `content(admin): ${existing ? 'update' : 'add'} ${draft.filePath}`,
        `Draft prepared for ${draft.filePath}. Inspect the Live Public Preview below and click Save & Publish to review diff & commit.`,
        draft.validationErrors
      );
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

  const handleCancelEdit = () => {
    if (isDirty) {
      setPendingNavAction(() => () => {
        if (isNewFile && !baseline.rawMarkdown) {
          executeOpenFile('content/profile/about.md');
        } else {
          setFrontmatter(baseline.frontmatter);
          setBody(baseline.body);
          setRawMarkdown(baseline.rawMarkdown);
          setIsEditing(false);
          setBanner(null);
        }
      });
      return;
    }
    if (isNewFile && !baseline.rawMarkdown) {
      executeOpenFile('content/profile/about.md');
    } else {
      setFrontmatter(baseline.frontmatter);
      setBody(baseline.body);
      setRawMarkdown(baseline.rawMarkdown);
      setIsEditing(false);
      setBanner(null);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    window.location.href = '/admin';
  };

  const profileFiles = React.useMemo(() => {
    return files
      .filter((f) => f.area === 'profile')
      .sort((a, b) => {
        const ia = PROFILE_ORDER.indexOf(a.slug);
        const ib = PROFILE_ORDER.indexOf(b.slug);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.slug.localeCompare(b.slug);
      });
  }, [files]);

  const projectFiles = files.filter((f) => f.area === 'projects');
  const otherFiles = files.filter((f) => f.area === 'links' || f.area === 'resume');
  const isProjectFile = activePath.startsWith('content/projects/');
  const repoLabel = status ? `${status.repo}@${status.branch}` : `${owner}/afsar-ai`;

  // Sync frontmatter/body cleanly when switching away from Raw Markdown
  const switchEditorTab = (nextTab: EditorTab) => {
    if (editorTab === 'raw' && nextTab !== 'raw') {
      const split = splitFrontmatterForPreview(rawMarkdown);
      if (split.frontmatter) setFrontmatter(split.frontmatter);
      setBody(split.body);
    }
    setEditorTab(nextTab);
  };

  const previewFrontmatter =
    editorTab === 'raw'
      ? splitFrontmatterForPreview(rawMarkdown).frontmatter || frontmatter
      : frontmatter;
  const previewBody =
    editorTab === 'raw' ? splitFrontmatterForPreview(rawMarkdown).body : body;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Confirmation & Guard Modals */}
      <PublishConfirmModal
        open={Boolean(pendingPublish)}
        onOpenChange={(open) => {
          if (!open && !isPublishing) setPendingPublish(null);
        }}
        filePath={pendingPublish?.path || activePath}
        isNewFile={isNewFile}
        repoLabel={repoLabel}
        beforeRaw={baseline.rawMarkdown}
        afterRaw={pendingPublish?.rawMarkdown || ''}
        beforeFrontmatter={baseline.frontmatter}
        afterFrontmatter={pendingPublish?.frontmatter || {}}
        commitMessage={commitMessage}
        onChangeCommitMessage={setCommitMessage}
        onConfirmPublish={handleConfirmPublish}
        isPublishing={isPublishing}
      />

      <DestructiveConfirmModal
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        title="Delete Portfolio File from GitHub?"
        targetName={activePath}
        description="This permanently removes the file from your repository and triggers a rebuild & RAG re-index. This action cannot be undone from the UI."
        confirmLabel="Confirm Delete File"
        isBusy={isPublishing}
        onConfirm={handleDelete}
      />

      <DiscardChangesModal
        open={Boolean(pendingNavAction)}
        onOpenChange={(open) => {
          if (!open) setPendingNavAction(null);
        }}
        filePath={activePath}
        onDiscard={() => {
          const fn = pendingNavAction;
          setPendingNavAction(null);
          fn?.();
        }}
      />

      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.09] bg-[#090a0f]/90 backdrop-blur-2xl px-4 sm:px-6 py-3.5">
        <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center text-accent-light">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-bold text-base sm:text-lg tracking-tight text-foreground">
                  Afsar AI Content Studio
                </span>
                <Badge variant="accent" className="text-xs px-2.5 py-0.5">
                  @{owner} ({method === 'github_oauth' ? 'GitHub OAuth' : 'Passphrase'})
                </Badge>
                {isEditing && isDirty && (
                  <Badge variant="emerald" className="text-xs px-2.5 py-0.5">
                    Unsaved Changes
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted font-mono mt-0.5">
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

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={loadContentIndex}
              disabled={isLoadingList}
              className="h-10 text-sm gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingList ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Status</span>
            </Button>

            <Link href="/" target="_blank">
              <Button type="button" variant="outline" size="md" className="h-10 text-sm gap-2">
                <span>View Portfolio</span>
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleLogout}
              className="h-10 text-sm gap-2"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Studio Layout */}
      <div className="flex-1 max-w-[1560px] w-full mx-auto px-4 sm:px-6 py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7">
        {/* Left Sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-5">
          {status && !status.githubConfigured && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-200 space-y-1.5">
              <p className="font-semibold">GITHUB_TOKEN Not Set</p>
              <p className="text-xs leading-relaxed text-amber-200/85">
                Reads work locally, but publishing commits requires a fine-grained{' '}
                <code className="font-mono">GITHUB_TOKEN</code> with Contents Read/Write.
              </p>
            </div>
          )}

          {/* Priority-Ordered Quick Workflows */}
          <Card className="p-4 space-y-2.5 bg-[#0e1118]/95 border-white/[0.09]">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-xs font-mono uppercase tracking-wider text-muted">
                Quick Workflows
              </span>
              <span className="text-[11px] font-mono text-emerald-light">Daily Priority</span>
            </div>

            {/* 1. Primary Workflow: Upload .md/.txt or Paste Markdown */}
            <button
              type="button"
              onClick={() =>
                guardNavigation(() => {
                  setStudioView('import_text');
                  setBanner(null);
                })
              }
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold border transition-all ${
                studioView === 'import_text'
                  ? 'bg-emerald/20 border-emerald/50 text-foreground shadow-md shadow-emerald/10'
                  : 'bg-emerald/12 hover:bg-emerald/20 border-emerald/35 text-emerald-light'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Upload className="h-4.5 w-4.5 flex-shrink-0" />
                <span className="truncate">Upload .md / Paste Markdown</span>
              </span>
              <Badge variant="emerald" className="text-[10px] px-2 py-0.5 flex-shrink-0">
                Primary
              </Badge>
            </button>

            {/* 2. Secondary Primary Workflow: Import from GitHub Repo */}
            <button
              type="button"
              onClick={() =>
                guardNavigation(() => {
                  setStudioView('import_github');
                  setBanner(null);
                })
              }
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                studioView === 'import_github'
                  ? 'bg-accent/20 border-accent/50 text-foreground font-semibold'
                  : 'bg-accent/10 hover:bg-accent/18 border-accent/30 text-accent-light'
              }`}
            >
              <Github className="h-4.5 w-4.5 flex-shrink-0" />
              <span className="truncate">Import from GitHub Repo</span>
            </button>

            {/* 3. Secondary Grouped Actions */}
            <div className="pt-2 mt-1 border-t border-white/[0.07] space-y-2">
              <button
                type="button"
                onClick={() =>
                  guardNavigation(() => {
                    setStudioView('upload_pdf');
                    setBanner(null);
                  })
                }
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium border transition-colors ${
                  studioView === 'upload_pdf'
                    ? 'bg-surface-3 border-accent/40 text-foreground'
                    : 'bg-surface-2/60 border-white/[0.08] text-muted hover:text-foreground'
                }`}
              >
                <FileUp className="h-4 w-4 text-cyan-light flex-shrink-0" />
                <span className="truncate">Update resume.pdf</span>
              </button>

              <button
                type="button"
                onClick={handleStartNewProject}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium bg-surface-2/60 hover:bg-surface-3 text-muted hover:text-foreground border border-white/[0.08] transition-colors"
              >
                <Plus className="h-4 w-4 text-accent-light flex-shrink-0" />
                <span className="truncate">New Manual Project Entry</span>
              </button>
            </div>
          </Card>

          {/* Profile Entries */}
          <Card className="p-4 space-y-1.5 bg-[#0e1118]/95 border-white/[0.09]">
            <div className="flex items-center gap-2 px-2 pb-1.5 text-xs font-mono uppercase tracking-wider text-muted">
              <User className="h-3.5 w-3.5 text-accent-light" />
              <span>Profile Sections</span>
            </div>
            {profileFiles.map((f) => {
              const active = studioView === 'editor' && activePath === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.12]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60 border border-transparent'
                  }`}
                >
                  <span className="truncate capitalize">{f.slug}</span>
                  {f.updatedAt && (
                    <span className="text-xs font-mono text-muted/65 flex-shrink-0">
                      {f.updatedAt}
                    </span>
                  )}
                </button>
              );
            })}
          </Card>

          {/* Projects Entries */}
          <Card className="p-4 space-y-1.5 bg-[#0e1118]/95 border-white/[0.09]">
            <div className="flex items-center justify-between px-2 pb-1.5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted">
                <FolderGit2 className="h-3.5 w-3.5 text-accent-light" />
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
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.12]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60 border border-transparent'
                  }`}
                >
                  <span className="truncate">{f.title || f.slug}</span>
                  {f.featured && (
                    <Star className="h-3.5 w-3.5 text-accent-light flex-shrink-0 fill-current" />
                  )}
                </button>
              );
            })}
          </Card>

          {/* Links & Resume */}
          <Card className="p-4 space-y-1.5 bg-[#0e1118]/95 border-white/[0.09]">
            <div className="flex items-center gap-2 px-2 pb-1.5 text-xs font-mono uppercase tracking-wider text-muted">
              <Link2 className="h-3.5 w-3.5 text-accent-light" />
              <span>Links &amp; Resume</span>
            </div>
            {otherFiles.map((f) => {
              const active = studioView === 'editor' && activePath === f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => openFile(f.path)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-surface-3 text-foreground font-semibold border border-white/[0.12]'
                      : 'text-muted hover:text-foreground hover:bg-surface-2/60 border border-transparent'
                  }`}
                >
                  <span className="truncate capitalize">{f.slug}</span>
                  <FileText className="h-4 w-4 text-muted/65 flex-shrink-0" />
                </button>
              );
            })}
          </Card>
        </aside>

        {/* Right Main Studio Workspace */}
        <main className="lg:col-span-8 xl:col-span-9 space-y-5 min-w-0">
          {banner && (
            <div
              className={`p-4 sm:p-5 rounded-2xl border text-sm flex flex-col gap-2.5 ${
                banner.type === 'success'
                  ? 'bg-emerald/10 border-emerald/35 text-emerald-light'
                  : 'bg-red-500/10 border-red-500/35 text-red-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {banner.type === 'success' ? (
                    <CheckCircle2 className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{banner.message}</span>
                </div>
                {banner.commitUrl && (
                  <a
                    href={banner.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 underline font-mono flex-shrink-0"
                  >
                    <span>Commit {banner.commitSha}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              {banner.details && banner.details.length > 0 && (
                <ul className="pl-7 list-disc space-y-1 text-xs sm:text-sm">
                  {banner.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* PRIMARY WORKFLOW 1: FILE OR RAW MARKDOWN UPLOAD */}
          {studioView === 'import_text' && (
            <Card className="p-6 sm:p-8 space-y-6 bg-[#0e1118]/95 border-white/[0.09]">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-emerald-light uppercase tracking-wider">
                  <Upload className="h-4 w-4" />
                  <span>Primary Daily Workflow · Markdown &amp; Notes Importer</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  Upload .md / .txt or Paste Full Markdown
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Drop a Markdown file or paste raw content below. The studio automatically validates frontmatter &amp; schema and loads a 1:1 Live Public Preview before you confirm &amp; publish.
                </p>
              </div>

              <form onSubmit={handleImportText} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

                {/* Drag and Drop File Upload Zone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOver(true);
                  }}
                  onDragLeave={() => setIsDraggingOver(false)}
                  onDrop={handleDropMarkdownFile}
                  className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                    isDraggingOver
                      ? 'border-emerald-light bg-emerald/10'
                      : 'border-white/[0.14] bg-surface-2/40 hover:border-accent/45'
                  }`}
                >
                  <FileCode2 className="h-8 w-8 mx-auto text-emerald-light mb-2.5" />
                  <p className="text-sm font-medium text-foreground">
                    Drag &amp; drop a <code className="font-mono">.md</code>,{' '}
                    <code className="font-mono">.markdown</code>, or{' '}
                    <code className="font-mono">.txt</code> file here
                  </p>
                  <p className="text-xs text-muted mt-1 mb-3">
                    {importFilename
                      ? `Loaded file: ${importFilename}`
                      : 'Or select a file from your computer'}
                  </p>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-white/[0.12] text-sm font-medium text-foreground cursor-pointer transition-colors">
                    <Upload className="h-4 w-4 text-accent-light" />
                    <span>Choose Markdown / Text File</span>
                    <input
                      type="file"
                      accept=".md,.markdown,.txt"
                      onChange={handleFileSelectForTextImport}
                      className="sr-only"
                    />
                  </label>
                </div>

                {/* Direct Full-Markdown Paste Box */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className={`${labelCls} mb-0`}>
                      Direct Full-Markdown or Notes Paste Box
                    </label>
                    {importLivePreview && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={importLivePreview.hasFrontmatter ? 'emerald' : 'secondary'}
                          className="text-xs"
                        >
                          {importLivePreview.hasFrontmatter
                            ? 'Frontmatter Detected'
                            : 'Auto-Frontmatter Enabled'}
                        </Badge>
                        {importLivePreview.schemaErrors.length > 0 ? (
                          <Badge variant="outline" className="text-xs text-amber-300 border-amber-500/40">
                            {importLivePreview.schemaErrors.length} Schema Hint(s)
                          </Badge>
                        ) : (
                          <Badge variant="accent" className="text-xs">
                            {importLivePreview.lineCount} lines ready
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <textarea
                    rows={12}
                    required
                    className={`${textareaCls} font-mono text-sm leading-relaxed`}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Paste full Markdown (with YAML frontmatter) or raw project/experience notes..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    disabled={isImportingText || !importText.trim()}
                    className="text-sm gap-2 px-5"
                  >
                    <Eye className="h-4 w-4" />
                    <span>
                      {isImportingText
                        ? 'Validating & Preparing Preview...'
                        : 'Validate & Open Live Public Preview'}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    onClick={() => setStudioView('editor')}
                    className="text-sm"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* PRIMARY WORKFLOW 2: GITHUB REPO AUTO-IMPORTER */}
          {studioView === 'import_github' && (
            <Card className="p-6 sm:p-8 space-y-6 bg-[#0e1118]/95 border-white/[0.09]">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-wider">
                  <Github className="h-4 w-4" />
                  <span>GitHub Repository Auto-Importer</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  Import Any GitHub Repo into a Portfolio Draft
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Fetches repository metadata, topics, languages, and README.md server-side, then loads a schema-validated draft straight into Live Public Preview for review.
                </p>
              </div>

              <form onSubmit={handleImportGitHubRepo} className="space-y-5">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Your Role</label>
                    <input
                      type="text"
                      value={repoRole}
                      onChange={(e) => setRepoRole(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2.5 pb-1">
                    <label className="inline-flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repoFeatured}
                        onChange={(e) => setRepoFeatured(e.target.checked)}
                        className="h-4 w-4 rounded border-border bg-surface-2 text-accent"
                      />
                      <span>Mark as Featured Project</span>
                    </label>
                    <label className="inline-flex items-center gap-2.5 text-sm text-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={repoUseAi}
                        onChange={(e) => setRepoUseAi(e.target.checked)}
                        className="h-4 w-4 rounded border-border bg-surface-2 text-accent"
                      />
                      <span>Synthesize concise highlights with LLM (safe fallback)</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    disabled={isImportingRepo || !repoUrl.trim()}
                    className="text-sm gap-2 px-5"
                  >
                    <Github className="h-4 w-4" />
                    <span>
                      {isImportingRepo
                        ? 'Fetching Repo & Generating Draft...'
                        : 'Fetch & Open Live Public Preview'}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    onClick={() => setStudioView('editor')}
                    className="text-sm"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* WORKFLOW 3: RESUME PDF UPLOAD */}
          {studioView === 'upload_pdf' && (
            <Card className="p-6 sm:p-8 space-y-6 bg-[#0e1118]/95 border-white/[0.09]">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-cyan-light uppercase tracking-wider">
                  <FileUp className="h-4 w-4" />
                  <span>Static Resume Asset Manager</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  Upload Updated Resume PDF (public/resume.pdf)
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed">
                  Current status:{' '}
                  <strong className="text-foreground">
                    {resumePdfExists ? 'public/resume.pdf is live' : 'No resume.pdf found'}
                  </strong>
                  . Max size 3.5 MB (Vercel serverless safe). Verified with{' '}
                  <code className="font-mono">%PDF-</code> signature check before committing.
                </p>
              </div>

              <form onSubmit={handleUploadPdf} className="space-y-5">
                <div>
                  <label className={labelCls}>Select PDF File</label>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    onChange={(e) => setSelectedPdf(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-muted file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border file:border-white/[0.12] file:text-sm file:font-medium file:bg-surface-2 file:text-foreground hover:file:bg-surface-3"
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

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    disabled={!selectedPdf || isUploadingPdf}
                    className="text-sm gap-2 px-5"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>
                      {isUploadingPdf ? 'Uploading to GitHub...' : 'Commit public/resume.pdf'}
                    </span>
                  </Button>
                  <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                    <Button type="button" variant="outline" size="lg" className="text-sm gap-2">
                      <span>View Current PDF</span>
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                </div>
              </form>
            </Card>
          )}

          {/* WORKSPACE VIEW 4: SAFE READ-ONLY LIVE PREVIEW OR UNLOCKED EDITOR */}
          {studioView === 'editor' && (
            <Card className="p-6 sm:p-8 space-y-6 bg-[#0e1118]/95 border-white/[0.09]">
              {/* Workspace Header */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge variant="secondary" className="font-mono text-xs px-3 py-1">
                      {activePath}
                    </Badge>
                    {!isEditing ? (
                      <Badge variant="outline" className="text-xs px-3 py-1 gap-1.5 text-foreground/80 border-white/[0.14]">
                        <Lock className="h-3.5 w-3.5 text-emerald-light" />
                        <span>Read-Only Live Public Preview</span>
                      </Badge>
                    ) : (
                      <Badge variant="accent" className="text-xs px-3 py-1 gap-1.5">
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Editing Mode Unlocked</span>
                      </Badge>
                    )}
                    {isNewFile && (
                      <Badge variant="emerald" className="text-xs px-3 py-1">
                        New Uncommitted Draft
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {!isEditing
                      ? 'Inspecting the exact live public appearance. Click Edit to unlock modifications.'
                      : 'Make changes safely. Save & Publish unlocks once modifications exist and opens a visual diff confirmation modal.'}
                  </p>
                </div>

                {/* Right Header Controls */}
                <div className="flex flex-wrap items-center gap-2.5 self-start xl:self-auto">
                  {!isEditing ? (
                    <Button
                      type="button"
                      variant="accent"
                      size="lg"
                      disabled={isLoadingFile}
                      onClick={() => {
                        setIsEditing(true);
                        setEditorTab('form');
                      }}
                      className="h-10 px-5 text-sm font-semibold gap-2"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Edit</span>
                    </Button>
                  ) : (
                    <>
                      {/* Mode Tabs */}
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-white/[0.09]">
                        <button
                          type="button"
                          onClick={() => switchEditorTab('form')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                            editorTab === 'form'
                              ? 'bg-surface-3 text-foreground font-semibold'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          <FormInput className="h-4 w-4" />
                          <span>Visual Form</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => switchEditorTab('raw')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                            editorTab === 'raw'
                              ? 'bg-surface-3 text-foreground font-semibold'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          <Code2 className="h-4 w-4" />
                          <span>Raw Markdown</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => switchEditorTab('preview')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                            editorTab === 'preview'
                              ? 'bg-surface-3 text-foreground font-semibold'
                              : 'text-muted hover:text-foreground'
                          }`}
                        >
                          <Eye className="h-4 w-4" />
                          <span>Live Preview</span>
                        </button>
                      </div>

                      {editorTab !== 'preview' && (
                        <Button
                          type="button"
                          variant={splitPreview ? 'secondary' : 'outline'}
                          size="md"
                          onClick={() => setSplitPreview((p) => !p)}
                          className="hidden 2xl:inline-flex h-10 text-sm gap-1.5"
                          title="Toggle side-by-side Live Public Preview"
                        >
                          <Columns2 className="h-4 w-4 text-accent-light" />
                          <span>Split Preview</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={handleCancelEdit}
                        className="h-10 text-sm gap-1.5"
                      >
                        <X className="h-4 w-4" />
                        <span>Cancel / Discard</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {isLoadingFile ? (
                <div className="py-20 text-center text-sm text-muted">Loading document...</div>
              ) : !isEditing ? (
                /* DEFAULT SAFE READ-ONLY LIVE PUBLIC PREVIEW */
                <AdminPublicPreview
                  filePath={activePath}
                  frontmatter={previewFrontmatter}
                  body={previewBody}
                  contextAboutRaw={contextCache['content/profile/about.md']}
                  contextEducationRaw={contextCache['content/profile/education.md']}
                  contextExperienceRaw={contextCache['content/profile/experience.md']}
                  contextContactRaw={contextCache['content/profile/contact.md']}
                  contextLinksRaw={contextCache['content/links/links.md']}
                  projectCount={projectFiles.length || 4}
                  featuredProjectCount={
                    projectFiles.filter((p) => p.featured).length || 3
                  }
                />
              ) : (
                /* UNLOCKED EDIT MODE */
                <>
                  <div
                    className={
                      splitPreview && editorTab !== 'preview'
                        ? 'grid grid-cols-1 2xl:grid-cols-12 gap-6 items-start'
                        : ''
                    }
                  >
                    <div className={splitPreview && editorTab !== 'preview' ? '2xl:col-span-6' : ''}>
                      {/* Visual Form Tab */}
                      {editorTab === 'form' && (
                        <div className="space-y-5">
                          {isProjectFile ? (
                            <div className="space-y-5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-2xl bg-surface-1/90 border border-white/[0.08]">
                                <div>
                                  <label className={labelCls}>
                                    Project Slug ID (lowercase-hyphens)
                                  </label>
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
                                      handleUpdateFromForm(
                                        { ...frontmatter, title: e.target.value },
                                        body
                                      )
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
                                      handleUpdateFromForm(
                                        { ...frontmatter, role: e.target.value },
                                        body
                                      )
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
                                      handleUpdateFromForm(
                                        { ...frontmatter, demo: e.target.value },
                                        body
                                      )
                                    }
                                  />
                                </div>
                                <div>
                                  <label className={labelCls}>Demo Video URL</label>
                                  <input
                                    className={inputCls}
                                    value={String(frontmatter.video || '')}
                                    onChange={(e) =>
                                      handleUpdateFromForm(
                                        { ...frontmatter, video: e.target.value },
                                        body
                                      )
                                    }
                                  />
                                </div>
                                <div className="flex items-end pb-2">
                                  <label className="inline-flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(frontmatter.featured)}
                                      onChange={(e) =>
                                        handleUpdateFromForm(
                                          { ...frontmatter, featured: e.target.checked },
                                          body
                                        )
                                      }
                                      className="h-4 w-4 rounded border-border bg-surface-2 text-accent"
                                    />
                                    <span>Featured Project</span>
                                  </label>
                                </div>
                              </div>

                              <div>
                                <label className={labelCls}>
                                  Project Architecture Markdown Body
                                </label>
                                <textarea
                                  rows={15}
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
                              onChangeFrontmatter={(nextFm) =>
                                handleUpdateFromForm(nextFm, body)
                              }
                              onChangeBody={(nextBody) =>
                                handleUpdateFromForm(frontmatter, nextBody)
                              }
                              onChangeDocument={(nextFm, nextBody) =>
                                handleUpdateFromForm(nextFm, nextBody)
                              }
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
                            rows={24}
                            className={`${textareaCls} font-mono text-sm leading-relaxed`}
                            value={rawMarkdown}
                            onChange={(e) => setRawMarkdown(e.target.value)}
                          />
                        </div>
                      )}

                      {/* Full Live Public Preview Tab */}
                      {editorTab === 'preview' && (
                        <AdminPublicPreview
                          filePath={activePath}
                          frontmatter={previewFrontmatter}
                          body={previewBody}
                          contextAboutRaw={contextCache['content/profile/about.md']}
                          contextEducationRaw={contextCache['content/profile/education.md']}
                          contextExperienceRaw={contextCache['content/profile/experience.md']}
                          contextContactRaw={contextCache['content/profile/contact.md']}
                          contextLinksRaw={contextCache['content/links/links.md']}
                          projectCount={projectFiles.length || 4}
                          featuredProjectCount={
                            projectFiles.filter((p) => p.featured).length || 3
                          }
                        />
                      )}
                    </div>

                    {/* Optional Side-by-Side Live Public Preview */}
                    {splitPreview && editorTab !== 'preview' && (
                      <div className="2xl:col-span-6 space-y-2">
                        <span className="text-xs font-mono uppercase tracking-wider text-accent-light block">
                          Live Public Preview (Real-Time)
                        </span>
                        <AdminPublicPreview
                          filePath={activePath}
                          frontmatter={previewFrontmatter}
                          body={previewBody}
                          contextAboutRaw={contextCache['content/profile/about.md']}
                          contextEducationRaw={contextCache['content/profile/education.md']}
                          contextExperienceRaw={contextCache['content/profile/experience.md']}
                          contextContactRaw={contextCache['content/profile/contact.md']}
                          contextLinksRaw={contextCache['content/links/links.md']}
                          projectCount={projectFiles.length || 4}
                          featuredProjectCount={
                            projectFiles.filter((p) => p.featured).length || 3
                          }
                        />
                      </div>
                    )}
                  </div>

                  {/* Publish & Destructive Footer Bar (Unlocked Edit Mode Only) */}
                  <div className="pt-5 border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
                    <div className="flex-1">
                      <label className={labelCls}>Git Commit Message</label>
                      <input
                        className={inputCls}
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        placeholder={`content(admin): update ${activePath}`}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
                      {!isNewFile && !SINGLETON_PROTECTED.has(activePath) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() => setDeleteModalOpen(true)}
                          className="h-11 text-sm text-red-300 border-red-500/35 hover:bg-red-500/15 gap-2"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Delete File</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="accent"
                        size="lg"
                        onClick={handlePreparePublish}
                        disabled={!isDirty || isPublishing}
                        className="h-11 text-sm gap-2 px-6 font-semibold"
                        title={
                          !isDirty
                            ? 'Make at least one change before publishing'
                            : 'Validate schema & preview diff before publishing'
                        }
                      >
                        <Save className="h-4 w-4" />
                        <span>
                          {isPublishing
                            ? 'Publishing...'
                            : isDirty
                            ? 'Save & Publish'
                            : 'No Changes to Save'}
                        </span>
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
