import * as React from 'react';
import { GraduationCap, Calendar, BookOpen, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ParsedEducation } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface EducationSectionProps {
  education: ParsedEducation;
}

export function EducationSection({ education }: EducationSectionProps) {
  return (
    <section id="education" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-border/40">
      <div className="mb-10">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-accent-light uppercase tracking-wider mb-2">
          <GraduationCap className="h-3.5 w-3.5" />
          <span>Academic Background</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          {education.title}
        </h2>
        {education.intro && (
          <p className="text-sm text-muted mt-2 max-w-xl">{education.intro}</p>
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
                ? 'md:col-span-8'
                : 'md:col-span-4';

            return (
              <Card
                key={`${entry.institution}-${idx}`}
                className={`${colSpan} p-6 sm:p-8 border-border hover:border-accent/40 transition-colors flex flex-col justify-between`}
              >
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={idx === 0 ? 'accent' : 'default'}>{entry.badge}</Badge>
                        {entry.duration && (
                          <span className="text-xs font-mono text-muted flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {entry.duration}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-foreground mt-2">
                        {entry.institution}
                      </h3>
                      {entry.degree && (
                        <p className="text-sm font-semibold text-accent-light mt-0.5">
                          {entry.degree}
                        </p>
                      )}
                      {entry.location && (
                        <div className="flex items-center gap-1 text-xs text-muted mt-1">
                          <MapPin className="h-3 w-3" />
                          <span>{entry.location}</span>
                        </div>
                      )}
                    </div>

                    {entry.gpa && (
                      <div className="p-3 rounded-2xl bg-surface-2 border border-accent/30 text-center sm:text-right min-w-[120px] flex-shrink-0">
                        <span className="text-[11px] text-muted font-mono uppercase block">
                          Cumulative GPA
                        </span>
                        <span className="text-2xl font-extrabold text-foreground tracking-tight">
                          {entry.gpa}
                        </span>
                        {entry.gpaScale && (
                          <span className="text-xs text-muted"> / {entry.gpaScale}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {entry.focus && (
                    <p className="text-xs text-muted mt-3 leading-relaxed">{entry.focus}</p>
                  )}
                </div>

                {entry.coursework.length > 0 && (
                  <div className="pt-4 mt-4 border-t border-border/50">
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground mb-3">
                      <BookOpen className="h-3.5 w-3.5 text-accent" />
                      <span>Relevant Coursework</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {entry.coursework.map((course) => (
                        <span
                          key={course}
                          className="px-2.5 py-1 rounded-lg bg-surface-2 text-xs text-foreground/80 border border-border/60 font-medium"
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
        <Card className="p-6 sm:p-8 border-border">
          <MarkdownRenderer content={education.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
