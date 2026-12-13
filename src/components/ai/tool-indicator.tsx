'use client';

import * as React from 'react';
import {
  Compass,
  FolderGit2,
  FileText,
  ExternalLink,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { getToolCallMetadata, ToolCallPayload } from '@/lib/agent/tool-metadata';
import { PortfolioManifest } from '@/lib/content/schema';

interface ToolIndicatorProps {
  toolCall: ToolCallPayload;
  manifest?: PortfolioManifest;
  onReTrigger?: (toolCall: ToolCallPayload) => void;
}

export function ToolIndicator({ toolCall, manifest, onReTrigger }: ToolIndicatorProps) {
  const meta = getToolCallMetadata(toolCall, manifest);

  let Icon = Compass;
  if (meta.name === 'openProject') {
    Icon = FolderGit2;
  } else if (meta.name === 'openResume') {
    Icon = FileText;
  } else if (meta.name === 'openExternalLink') {
    Icon = ExternalLink;
  }

  return (
    <div className="my-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-accent/25 bg-accent/[0.08] px-3.5 py-2.5 text-xs shadow-sm">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-accent/15 border border-accent/30 text-accent-light">
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span className="truncate">{meta.label}</span>
            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-light" />
          </div>
          <p className="text-[11px] text-muted truncate">
            Portfolio navigation action executed
          </p>
        </div>
      </div>

      {onReTrigger && (
        <button
          type="button"
          onClick={() => onReTrigger({ name: meta.name, arguments: meta.arguments })}
          className="inline-flex items-center gap-1 rounded-lg border border-accent/30 bg-surface-1/90 px-2.5 py-1 text-[11px] font-medium text-accent-light hover:bg-surface-2 hover:text-foreground transition-all active:scale-95 flex-shrink-0"
          title={meta.actionButtonLabel}
        >
          <span>{meta.actionButtonLabel}</span>
          <ArrowUpRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
