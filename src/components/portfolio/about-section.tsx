import * as React from 'react';
import { User, Code2, Brain, Shield, Layers } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ParsedAbout } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface AboutSectionProps {
  about: ParsedAbout;
}

function getPillarIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('privacy') || lower.includes('security')) return Shield;
  if (lower.includes('agent') || lower.includes('ai') || lower.includes('ml')) return Brain;
  if (lower.includes('full') || lower.includes('software') || lower.includes('web')) return Code2;
  return Layers;
}

export function AboutSection({ about }: AboutSectionProps) {
  return (
    <section id="about" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-border/40">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Bio */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-accent-light uppercase tracking-wider">
            <User className="h-3.5 w-3.5" />
            <span>About {about.ownerName}</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {about.headline}
          </h2>

          <div className="space-y-3 text-sm sm:text-base text-muted leading-relaxed font-sans">
            {about.bioParagraphs.length > 0 ? (
              about.bioParagraphs.map((para, idx) => (
                <MarkdownRenderer key={idx} content={para} size="base" />
              ))
            ) : about.rawItem ? (
              <MarkdownRenderer content={about.rawItem.content} size="base" />
            ) : null}

            {about.philosophy && (
              <div className="pt-2 border-t border-border/40">
                <MarkdownRenderer content={about.philosophy} size="sm" />
              </div>
            )}

            {about.extraSections.map((sec) => (
              <div key={sec.title} className="pt-2 border-t border-border/40">
                <h3 className="text-sm font-semibold text-foreground mb-1">{sec.title}</h3>
                <MarkdownRenderer content={sec.markdown} size="sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Key Pillars */}
        <div className="lg:col-span-5 grid grid-cols-1 gap-4">
          {about.pillars.map((pillar) => {
            const Icon = getPillarIcon(pillar.title);
            return (
              <Card
                key={pillar.title}
                className="p-5 border-border hover:border-accent/40 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div className="h-9 w-9 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent-light flex-shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">{pillar.title}</h4>
                    {pillar.description && (
                      <p className="text-xs text-muted mt-1 leading-relaxed">
                        {pillar.description}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
