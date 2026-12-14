import * as React from 'react';
import { Cpu, Terminal, Code2, Database, Brain, Layers, Wrench } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ParsedSkills } from '@/lib/content/schema';

interface SkillsSectionProps {
  skills: ParsedSkills;
  highlighted?: boolean;
  previewMode?: boolean;
}

function getCategoryIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('language')) return Code2;
  if (lower.includes('frontend')) return Layers;
  if (lower.includes('backend') || lower.includes('api')) return Terminal;
  if (lower.includes('database') || lower.includes('storage')) return Database;
  if (lower.includes('ai') || lower.includes('machine') || lower.includes('agent')) return Brain;
  if (lower.includes('tool') || lower.includes('environment')) return Wrench;
  return Cpu;
}

export function SkillsSection({
  skills,
  highlighted = false,
  previewMode = false,
}: SkillsSectionProps) {
  return (
    <section
      id={previewMode ? undefined : 'skills'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      <div className="mb-8 space-y-2.5">
        <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-[0.14em]">
          <Cpu className="h-4 w-4" />
          <span>Technical Toolkit</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
          {skills.title}
        </h2>
        {skills.intro && (
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            {skills.intro}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {skills.categories.map((cat) => {
          const Icon = getCategoryIcon(cat.title);
          return (
            <Card
              key={cat.title}
              className="p-6 sm:p-7 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2.5 rounded-xl bg-accent/12 border border-accent/25">
                  <Icon className="h-5 w-5 text-accent-light" />
                </div>
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                  {cat.title}
                </h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {cat.items.map((item) => (
                  <span
                    key={item.name}
                    title={item.detail || item.name}
                    className="px-3 py-1.5 rounded-xl bg-surface-2/90 text-xs sm:text-[13px] text-foreground/90 font-mono border border-white/[0.08] hover:border-accent/45 hover:text-foreground hover:bg-surface-3/80 transition-colors"
                  >
                    {item.name}
                  </span>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
