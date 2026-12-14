'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertTriangle,
  CheckCircle2,
  FileDiff,
  GitCommitHorizontal,
  Save,
  Trash2,
} from 'lucide-react';
import { computeLineDiff, summarizeFrontmatterChanges } from '@/lib/admin/diff';

interface PublishConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filePath: string;
  isNewFile: boolean;
  repoLabel: string;
  beforeRaw: string;
  afterRaw: string;
  beforeFrontmatter: Record<string, unknown>;
  afterFrontmatter: Record<string, unknown>;
  commitMessage: string;
  onChangeCommitMessage: (next: string) => void;
  onConfirmPublish: () => void;
  isPublishing: boolean;
}

export function PublishConfirmModal({
  open,
  onOpenChange,
  filePath,
  isNewFile,
  repoLabel,
  beforeRaw,
  afterRaw,
  beforeFrontmatter,
  afterFrontmatter,
  commitMessage,
  onChangeCommitMessage,
  onConfirmPublish,
  isPublishing,
}: PublishConfirmModalProps) {
  const diff = React.useMemo(
    () => computeLineDiff(isNewFile ? '' : beforeRaw, afterRaw, 2),
    [isNewFile, beforeRaw, afterRaw]
  );

  const changedFields = React.useMemo(
    () =>
      isNewFile
        ? ['New document']
        : summarizeFrontmatterChanges(beforeFrontmatter, afterFrontmatter),
    [isNewFile, beforeFrontmatter, afterFrontmatter]
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPublishing) onOpenChange(next);
      }}
      className="max-w-4xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="pr-8 space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-accent-light">
            <FileDiff className="h-4 w-4" />
            <span>Pre-Publish Review &amp; Diff Confirmation</span>
          </div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">
            {isNewFile ? 'Create & Publish New File' : 'Confirm Changes Before Publishing'}
          </h2>
          <p className="text-sm text-muted leading-relaxed">
            Review the exact changes below. Confirming will commit directly to{' '}
            <code className="font-mono text-foreground">{repoLabel}</code> and trigger an automated
            Vercel knowledge validation, RAG re-index, and deployment.
          </p>
        </div>

        {/* Target Summary Bar */}
        <div className="p-4 rounded-2xl bg-surface-2/80 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
              Target Repository Path
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <code className="text-sm font-mono font-semibold text-foreground">{filePath}</code>
              <Badge variant={isNewFile ? 'emerald' : 'accent'}>
                {isNewFile ? 'New File' : 'Update Existing'}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-emerald/15 text-emerald-light border border-emerald/25">
              +{diff.addedCount} added
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 border border-red-500/25">
              -{diff.removedCount} removed
            </span>
          </div>
        </div>

        {/* Metadata / Field Summary */}
        {changedFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted font-mono uppercase">Modified Metadata:</span>
            {changedFields.map((field) => (
              <Badge key={field} variant="secondary" className="font-mono">
                {field}
              </Badge>
            ))}
          </div>
        )}

        {/* Line-by-Line Diff Preview */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#090a0f] overflow-hidden">
          <div className="px-4 py-2.5 bg-surface-2/70 border-b border-white/[0.07] flex items-center justify-between text-xs font-mono text-muted">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-light" />
              <span>Zod Schema Validation Passed</span>
            </span>
            <span>Markdown Diff</span>
          </div>

          <div className="max-h-72 overflow-y-auto font-mono text-xs sm:text-[13px] leading-relaxed">
            {!diff.hasChanges ? (
              <div className="p-6 text-center text-muted">
                No line differences detected (only timestamp or whitespace).
              </div>
            ) : (
              diff.collapsedLines.map((entry, idx) => {
                if (entry.type === 'hunk_gap') {
                  return (
                    <div
                      key={`gap-${idx}`}
                      className="px-4 py-1.5 bg-surface-2/40 text-muted/70 text-[11px] border-y border-white/[0.04]"
                    >
                      ··· {entry.hiddenCount} unchanged {entry.hiddenCount === 1 ? 'line' : 'lines'} ···
                    </div>
                  );
                }

                const bgClass =
                  entry.type === 'add'
                    ? 'bg-emerald/12 text-emerald-light'
                    : entry.type === 'remove'
                    ? 'bg-red-500/12 text-red-300'
                    : 'text-muted';
                const marker = entry.type === 'add' ? '+' : entry.type === 'remove' ? '-' : ' ';

                return (
                  <div
                    key={`ln-${idx}`}
                    className={`flex items-start px-3 py-0.5 whitespace-pre-wrap break-all ${bgClass}`}
                  >
                    <span className="w-8 flex-shrink-0 text-right pr-2 select-none opacity-50 text-[11px]">
                      {entry.type === 'add'
                        ? entry.newLineNumber
                        : entry.oldLineNumber ?? ''}
                    </span>
                    <span className="w-5 flex-shrink-0 select-none font-bold">{marker}</span>
                    <span className="flex-1 min-w-0">{entry.content || ' '}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Commit Message Input */}
        <div className="space-y-1.5">
          <label
            htmlFor="modal-commit-message"
            className="text-xs font-mono uppercase tracking-wider text-muted flex items-center gap-1.5"
          >
            <GitCommitHorizontal className="h-3.5 w-3.5 text-accent-light" />
            <span>Git Commit Message</span>
          </label>
          <input
            id="modal-commit-message"
            type="text"
            value={commitMessage}
            onChange={(e) => onChangeCommitMessage(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.1] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={isPublishing}
            onClick={() => onOpenChange(false)}
            className="text-sm"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="accent"
            size="lg"
            disabled={isPublishing}
            onClick={onConfirmPublish}
            className="text-sm gap-2 px-6 font-semibold"
          >
            <Save className="h-4 w-4" />
            <span>{isPublishing ? 'Publishing to GitHub...' : 'Confirm & Publish to GitHub'}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

interface DestructiveConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  targetName: string;
  description: string;
  confirmLabel?: string;
  isBusy?: boolean;
  onConfirm: () => void;
}

export function DestructiveConfirmModal({
  open,
  onOpenChange,
  title,
  targetName,
  description,
  confirmLabel = 'Confirm Delete',
  isBusy = false,
  onConfirm,
}: DestructiveConfirmModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isBusy) onOpenChange(next);
      }}
      className="max-w-lg"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 pr-6">
          <div className="h-11 w-11 rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-300 flex-shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">{title}</h2>
            <p className="text-sm text-muted leading-relaxed">{description}</p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30">
          <span className="text-[11px] font-mono uppercase tracking-wider text-red-300/80 block mb-1">
            Target Item
          </span>
          <p className="text-sm font-mono font-semibold text-red-200 break-all">{targetName}</p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="ghost"
            size="md"
            disabled={isBusy}
            onClick={() => onOpenChange(false)}
            className="text-sm"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={isBusy}
            onClick={onConfirm}
            className="text-sm gap-2 bg-red-500/20 hover:bg-red-500/30 border-red-500/45 text-red-200 font-semibold"
          >
            <Trash2 className="h-4 w-4" />
            <span>{isBusy ? 'Removing...' : confirmLabel}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

interface DiscardChangesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filePath: string;
  onDiscard: () => void;
}

export function DiscardChangesModal({
  open,
  onOpenChange,
  filePath,
  onDiscard,
}: DiscardChangesModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-md">
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 pr-6">
          <div className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-300 flex-shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">Discard Unsaved Changes?</h2>
            <p className="text-sm text-muted leading-relaxed">
              You have unpublished edits in{' '}
              <code className="font-mono text-foreground">{filePath}</code>. Continuing will
              discard your unsaved changes.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
          <Button
            type="button"
            variant="accent"
            size="md"
            onClick={() => onOpenChange(false)}
            className="text-sm font-semibold"
          >
            Keep Editing
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onDiscard}
            className="text-sm text-red-300 border-red-500/35 hover:bg-red-500/15"
          >
            Discard Changes
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
