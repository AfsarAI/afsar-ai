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
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-4xl w-full max-h-[88vh] overflow-y-auto">
      <div className="space-y-6">
        {/* Header */}
        <div className="pr-8">
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <Badge variant="accent" className="text-xs px-3 py-1">
              {metadata.category.toUpperCase()}
            </Badge>
            {metadata.featured && (
              <Badge variant="secondary" className="text-xs px-3 py-1">
                Featured Project
              </Badge>
            )}
            {metadata.startDate && (
              <span className="text-xs sm:text-[13px] text-muted font-mono flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {metadata.startDate} {metadata.endDate ? `– ${metadata.endDate}` : ''}
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight leading-snug">
            {metadata.title}
          </h2>
          {metadata.subtitle && (
            <p className="text-base sm:text-[17px] text-foreground/80 mt-2 leading-relaxed">
              {metadata.subtitle}
            </p>
          )}
          {metadata.role && (
            <div className="flex items-center gap-2 text-sm text-accent-light font-medium mt-3">
              <UserCheck className="h-4 w-4" />
              <span>{metadata.role}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2">
          {metadata.tags?.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs sm:text-[13px] px-3 py-1 font-mono">
              {tag}
            </Badge>
          ))}
        </div>

        {/* Quick Links */}
        {(metadata.github || metadata.demo || metadata.video) && (
          <div className="flex flex-wrap gap-3 pt-2 pb-4 border-b border-border/60">
            {metadata.github && (
              <a href={metadata.github} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="md" className="gap-2 text-sm">
                  <Github className="h-4 w-4" />
                  <span>GitHub Repository</span>
                </Button>
              </a>
            )}
            {metadata.demo && (
              <a href={metadata.demo} target="_blank" rel="noopener noreferrer">
                <Button variant="accent" size="md" className="gap-2 text-sm">
                  <ExternalLink className="h-4 w-4" />
                  <span>Live Demo</span>
                </Button>
              </a>
            )}
            {metadata.video && (
              <a href={metadata.video} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" size="md" className="gap-2 text-sm">
                  <ExternalLink className="h-4 w-4" />
                  <span>Demo Video</span>
                </Button>
              </a>
            )}
          </div>
        )}

        {/* Rendered Markdown Content — full fidelity */}
        <div className="text-base text-foreground/90 leading-relaxed">
          <MarkdownRenderer content={content} size="base" />
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border/60 flex items-center justify-between text-xs sm:text-sm text-muted">
          <span>Source: Canonical Portfolio Knowledge Base</span>
          <Button variant="secondary" size="md" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
