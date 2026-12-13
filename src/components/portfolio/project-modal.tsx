'use client';

import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Github, ExternalLink, Calendar, UserCheck } from 'lucide-react';
import { ProjectItem } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface ProjectModalProps {
  project: ProjectItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProjectModal({ project, open, onOpenChange }: ProjectModalProps) {
  if (!project) return null;

  const { metadata, content } = project;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-3xl max-h-[85vh] overflow-y-auto">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge variant="accent">{metadata.category.toUpperCase()}</Badge>
            {metadata.featured && <Badge variant="secondary">Featured Project</Badge>}
            {metadata.startDate && (
              <span className="text-xs text-muted font-mono flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {metadata.startDate} {metadata.endDate ? `– ${metadata.endDate}` : ''}
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            {metadata.title}
          </h2>
          {metadata.subtitle && (
            <p className="text-sm sm:text-base text-muted mt-1 leading-relaxed">
              {metadata.subtitle}
            </p>
          )}
          {metadata.role && (
            <div className="flex items-center gap-1.5 text-xs text-accent-light font-medium mt-2">
              <UserCheck className="h-3.5 w-3.5" />
              <span>{metadata.role}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5">
          {metadata.tags?.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>

        {/* Quick Links */}
        <div className="flex flex-wrap gap-3 pt-2 pb-1 border-b border-border/60">
          {metadata.github && (
            <a href={metadata.github} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" className="gap-2">
                <Github className="h-4 w-4" />
                <span>GitHub Repository</span>
              </Button>
            </a>
          )}
          {metadata.demo && (
            <a href={metadata.demo} target="_blank" rel="noopener noreferrer">
              <Button variant="accent" size="sm" className="gap-2">
                <ExternalLink className="h-4 w-4" />
                <span>Live Demo</span>
              </Button>
            </a>
          )}
          {metadata.video && (
            <a href={metadata.video} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm" className="gap-2">
                <ExternalLink className="h-4 w-4" />
                <span>Demo Video</span>
              </Button>
            </a>
          )}
        </div>

        {/* Rendered Markdown Content — full fidelity */}
        <div className="text-sm text-foreground/90 leading-relaxed">
          <MarkdownRenderer content={content} size="base" />
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border/60 flex items-center justify-between text-xs text-muted">
          <span>Source: Canonical Portfolio Knowledge Base</span>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
