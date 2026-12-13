import * as React from 'react';
import { Cpu, Terminal, Code2, Database, Brain, Layers, Wrench } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ParsedSkills } from '@/lib/content/schema';

interface SkillsSectionProps {
  skills: ParsedSkills;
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

export function SkillsSection({ skills }: SkillsSectionProps) {
  return (
    <section id="skills" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-border/40">
      <div className="mb-10">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-accent-light uppercase tracking-wider mb-2">
          <Cpu className="h-3.5 w-3.5" />
          <span>Technical Toolkit</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          {skills.title}
        </h2>
        {skills.intro && (
          <p className="text-sm text-muted mt-2 max-w-xl">{skills.intro}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {skills.categories.map((cat) => {
          const Icon = getCategoryIcon(cat.title);
          return (
            <Card key={cat.title} className="p-6 border-border hover:border-accent/40 transition-colors">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="p-2 rounded-xl bg-surface-2 border border-border">
                  <Icon className="h-4 w-4 text-accent-light" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{cat.title}</h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {cat.items.map((item) => (
                  <span
                    key={item.name}
                    title={item.detail || item.name}
                    className="px-2.5 py-1 rounded-lg bg-surface-2 text-xs text-foreground/80 font-mono border border-border hover:border-accent/40 hover:text-foreground transition-colors"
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
