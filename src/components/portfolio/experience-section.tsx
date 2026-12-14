import * as React from 'react';
import { Briefcase, Calendar, MapPin, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ParsedExperience } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface ExperienceSectionProps {
  experience: ParsedExperience;
  highlighted?: boolean;
  previewMode?: boolean;
}

export function ExperienceSection({
  experience,
  highlighted = false,
  previewMode = false,
}: ExperienceSectionProps) {
  return (
    <section
      id={previewMode ? undefined : 'experience'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      <div className="mb-8 space-y-2.5">
        <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-emerald-light uppercase tracking-[0.14em]">
          <Briefcase className="h-4 w-4" />
          <span>Professional Experience</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
          {experience.title}
        </h2>
        {experience.intro && (
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            {experience.intro}
          </p>
        )}
      </div>

      {experience.entries.length > 0 ? (
        <div className="space-y-6">
          {experience.entries.map((entry, idx) => (
            <Card
              key={`${entry.title}-${idx}`}
              className="p-6 sm:p-8 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                      {entry.title}
                    </h3>
                    <Badge
                      variant={idx === 0 ? 'accent' : 'secondary'}
                      className="text-xs px-3 py-1 font-semibold"
                    >
                      {entry.badge}
                    </Badge>
                  </div>
                  {entry.organization && (
                    <h4 className="text-base sm:text-lg font-semibold text-accent-light">
                      {entry.organization}
                    </h4>
                  )}
                </div>

                <div className="flex flex-col md:items-end text-xs sm:text-[13px] text-foreground/75 font-mono gap-1 flex-shrink-0">
                  {entry.duration && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-accent-light" />
                      <span>{entry.duration}</span>
                    </span>
                  )}
                  {entry.location && (
                    <span className="flex items-center gap-1.5 text-muted">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{entry.location}</span>
                    </span>
                  )}
                </div>
              </div>

              {entry.summary && (
                <p className="text-base text-foreground/85 leading-relaxed mb-5">{entry.summary}</p>
              )}

              {entry.highlights.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                  {entry.highlights.map((item, hIdx) => (
                    <div
                      key={hIdx}
                      className="flex items-start gap-3 p-3.5 rounded-xl bg-surface-2/45 border border-white/[0.05] text-[15px] text-foreground/85 leading-relaxed"
                    >
                      <CheckCircle2 className="h-4.5 w-4.5 text-emerald-light flex-shrink-0 mt-1" />
                      <div className="min-w-0">
                        <MarkdownRenderer
                          content={item}
                          size="base"
                          className="[&>p]:my-0 [&>p]:text-[15px] [&>p]:leading-relaxed"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {entry.technologies.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-5 border-t border-white/[0.07]">
                  {entry.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="px-3 py-1 rounded-full bg-surface-2/90 text-xs sm:text-[13px] text-foreground/85 font-mono border border-white/[0.08]"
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
        <Card className="p-6 sm:p-8 border-white/[0.08]">
          <MarkdownRenderer content={experience.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
