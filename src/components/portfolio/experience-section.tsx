import * as React from 'react';
import { Briefcase, Calendar, MapPin, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ParsedExperience } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface ExperienceSectionProps {
  experience: ParsedExperience;
}

export function ExperienceSection({ experience }: ExperienceSectionProps) {
  return (
    <section id="experience" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-border/40">
      <div className="mb-10">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-light uppercase tracking-wider mb-2">
          <Briefcase className="h-3.5 w-3.5" />
          <span>Professional Experience</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          {experience.title}
        </h2>
        {experience.intro && (
          <p className="text-sm text-muted mt-2 max-w-xl">{experience.intro}</p>
        )}
      </div>

      {experience.entries.length > 0 ? (
        <div className="space-y-6">
          {experience.entries.map((entry, idx) => (
            <Card
              key={`${entry.title}-${idx}`}
              className="p-6 sm:p-8 border-border hover:border-accent/40 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-foreground">{entry.title}</h3>
                    <Badge variant={idx === 0 ? 'accent' : 'secondary'}>{entry.badge}</Badge>
                  </div>
                  {entry.organization && (
                    <h4 className="text-sm font-semibold text-accent-light mt-0.5">
                      {entry.organization}
                    </h4>
                  )}
                </div>
                <div className="flex flex-col sm:items-end text-xs text-muted font-mono">
                  {entry.duration && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {entry.duration}
                    </span>
                  )}
                  {entry.location && (
                    <span className="flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {entry.location}
                    </span>
                  )}
                </div>
              </div>

              {entry.summary && (
                <p className="text-sm text-muted leading-relaxed mb-4">{entry.summary}</p>
              )}

              {entry.highlights.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {entry.highlights.map((item, hIdx) => (
                    <div
                      key={hIdx}
                      className="flex items-start gap-2.5 text-xs text-foreground/80 leading-relaxed"
                    >
                      <CheckCircle2 className="h-4 w-4 text-accent flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <MarkdownRenderer content={item} size="sm" className="[&>p]:my-0 [&>p]:text-xs" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {entry.technologies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-4 border-t border-border/40">
                  {entry.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="px-2.5 py-0.5 rounded-full bg-surface-2 text-[11px] text-muted font-mono border border-border/60"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : experience.rawItem ? (
        <Card className="p-6 sm:p-8 border-border">
          <MarkdownRenderer content={experience.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
