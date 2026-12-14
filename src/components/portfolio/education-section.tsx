import * as React from 'react';
import { GraduationCap, Calendar, BookOpen, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ParsedEducation } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface EducationSectionProps {
  education: ParsedEducation;
  highlighted?: boolean;
  previewMode?: boolean;
}

export function EducationSection({
  education,
  highlighted = false,
  previewMode = false,
}: EducationSectionProps) {
  return (
    <section
      id={previewMode ? undefined : 'education'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      <div className="mb-8 space-y-2.5">
        <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-[0.14em]">
          <GraduationCap className="h-4 w-4" />
          <span>Academic Background</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
          {education.title}
        </h2>
        {education.intro && (
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            {education.intro}
          </p>
        )}
      </div>

      {education.entries.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {education.entries.map((entry, idx) => {
            const isPrimary = idx === 0 || entry.coursework.length > 0 || Boolean(entry.gpa);
            const colSpan =
              education.entries.length === 1
                ? 'md:col-span-12'
                : isPrimary
                ? 'md:col-span-7 lg:col-span-8'
                : 'md:col-span-5 lg:col-span-4';

            return (
              <Card
                key={`${entry.institution}-${idx}`}
                className={`${colSpan} p-6 sm:p-8 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors flex flex-col justify-between`}
              >
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Badge
                          variant={idx === 0 ? 'accent' : 'default'}
                          className="text-xs px-3 py-1 font-semibold"
                        >
                          {entry.badge}
                        </Badge>
                        {entry.duration && (
                          <span className="text-xs sm:text-[13px] font-mono text-foreground/75 flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-accent-light" />
                            <span>{entry.duration}</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground pt-1">
                        {entry.institution}
                      </h3>
                      {entry.degree && (
                        <p className="text-base font-semibold text-accent-light leading-snug">
                          {entry.degree}
                        </p>
                      )}
                      {entry.location && (
                        <div className="flex items-center gap-1.5 text-xs sm:text-[13px] text-muted pt-0.5">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{entry.location}</span>
                        </div>
                      )}
                    </div>

                    {entry.gpa && (
                      <div className="px-4 py-3.5 rounded-2xl bg-surface-2/90 border border-accent/35 text-center sm:text-right min-w-[140px] flex-shrink-0 shadow-sm">
                        <span className="text-[11px] text-muted font-mono uppercase tracking-wider block">
                          Cumulative GPA
                        </span>
                        <div className="mt-0.5 flex items-baseline justify-center sm:justify-end gap-1">
                          <span className="text-3xl font-extrabold text-foreground tracking-tight">
                            {entry.gpa}
                          </span>
                          {entry.gpaScale && (
                            <span className="text-sm text-muted font-mono">/ {entry.gpaScale}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {entry.focus && (
                    <p className="text-[15px] text-foreground/80 mt-3 leading-relaxed">
                      {entry.focus}
                    </p>
                  )}
                </div>

                {entry.coursework.length > 0 && (
                  <div className="pt-5 mt-5 border-t border-white/[0.07]">
                    <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-foreground uppercase tracking-wider font-mono mb-3">
                      <BookOpen className="h-4 w-4 text-accent-light" />
                      <span>Relevant Coursework</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {entry.coursework.map((course) => (
                        <span
                          key={course}
                          className="px-3 py-1.5 rounded-lg bg-surface-2/90 text-xs sm:text-[13px] text-foreground/85 border border-white/[0.08] font-medium"
                        >
                          {course}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : education.rawItem ? (
        <Card className="p-6 sm:p-8 border-white/[0.08]">
          <MarkdownRenderer content={education.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
