'use client';

import * as React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Github, ArrowUpRight, Sparkles } from 'lucide-react';
import { ProjectItem } from '@/lib/content/schema';
import { stripMarkdown } from '@/components/ui/markdown-renderer';

interface ProjectCardProps {
  project: ProjectItem;
  onOpenDetails: (project: ProjectItem) => void;
}

export function ProjectCard({ project, onOpenDetails }: ProjectCardProps) {
  const { metadata, content } = project;

  // Extract first meaningful prose paragraph, stripped of all Markdown tokens
  // and avoiding duplication of the subtitle.
  const overviewSnippet = React.useMemo(() => {
    const blocks = content.split(/\n{2,}/);
    const subtitleNorm = (metadata.subtitle || '').trim().toLowerCase();

    const firstPara = blocks.find((block) => {
      const t = block.trim();
      if (!t || t.startsWith('#') || t.startsWith('>') || t.startsWith('```')) return false;
      const plain = stripMarkdown(t).trim();
      if (plain.length <= 32) return false;
      if (subtitleNorm && plain.toLowerCase() === subtitleNorm) return false;
      return true;
    });

    const fallback = metadata.subtitle ? '' : stripMarkdown(content).slice(0, 180);
    const plain = firstPara ? stripMarkdown(firstPara) : fallback;
    if (!plain) return '';
    return plain.length > 185 ? plain.slice(0, 182).trimEnd() + '…' : plain;
  }, [content, metadata.subtitle]);

  return (
    <Card className="flex flex-col h-full group p-6 sm:p-8 border-white/[0.08] bg-surface-1/90 hover:border-accent/45 hover:bg-surface-1 transition-all duration-300">
      <CardHeader className="mb-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <Badge
            variant={metadata.featured ? 'accent' : 'default'}
            className="text-xs px-3 py-1 font-semibold"
          >
            {metadata.featured && <Sparkles className="h-3 w-3" />}
            <span>{metadata.featured ? 'Featured Build' : 'Systems Build'}</span>
          </Badge>
          {metadata.role && (
            <span className="text-xs sm:text-[13px] text-foreground/75 font-mono truncate max-w-[230px]">
              {metadata.role}
            </span>
          )}
        </div>
        <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight group-hover:text-accent-light transition-colors leading-snug">
          {metadata.title}
        </CardTitle>
        {metadata.subtitle && (
          <p className="text-sm sm:text-[15px] text-foreground/80 font-medium mt-1.5 leading-relaxed">
            {metadata.subtitle}
          </p>
        )}
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-5">
        {/* Clean, non-duplicated prose summary */}
        {overviewSnippet && (
          <p className="text-[15px] sm:text-base text-muted leading-[1.7]">{overviewSnippet}</p>
        )}

        {/* Tech Stack Pills */}
        <div className="flex flex-wrap gap-2">
          {metadata.tags?.slice(0, 6).map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-lg bg-surface-2/90 text-xs sm:text-[13px] text-foreground/80 font-mono border border-white/[0.08] group-hover:border-white/[0.14] transition-colors"
            >
              {tag}
            </span>
          ))}
          {(metadata.tags?.length || 0) > 6 && (
            <span className="px-2 py-1 text-xs text-muted font-mono">
              +{metadata.tags!.length - 6} more
            </span>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2.5 pt-5 mt-6 border-t border-white/[0.07]">
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() => onOpenDetails(project)}
          className="w-full h-10 gap-2 text-sm font-medium border-white/[0.12] group-hover:border-accent/50 group-hover:bg-accent/10 group-hover:text-foreground"
        >
          <span>Deep Dive &amp; Architecture</span>
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Button>

        {metadata.github && (
          <a
            href={metadata.github}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0"
            title="GitHub Repository"
            aria-label={`Open ${metadata.title} on GitHub`}
          >
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="h-10 w-10 border-white/[0.1]"
            >
              <Github className="h-4 w-4" />
            </Button>
          </a>
        )}
      </CardFooter>
    </Card>
  );
}
