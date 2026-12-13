import * as React from 'react';
import { Award, Trophy, Sparkles, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ParsedAchievements } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface AchievementsSectionProps {
  achievements: ParsedAchievements;
}

function getGroupIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('hackathon') || lower.includes('competition')) return Trophy;
  if (lower.includes('research') || lower.includes('academic')) return Award;
  return Sparkles;
}

export function AchievementsSection({ achievements }: AchievementsSectionProps) {
  return (
    <section id="achievements" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-border/40">
      <div className="mb-10">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-light uppercase tracking-wider mb-2">
          <Trophy className="h-3.5 w-3.5" />
          <span>Recognition & Milestones</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          {achievements.title}
        </h2>
        {achievements.intro && (
          <p className="text-sm text-muted mt-2 max-w-xl">{achievements.intro}</p>
        )}
      </div>

      {achievements.groups.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {achievements.groups.map((group) => {
            const Icon = getGroupIcon(group.title);
            return (
              <Card
                key={group.title}
                className="p-6 border-border hover:border-accent/40 transition-colors flex flex-col"
              >
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="p-2 rounded-xl bg-surface-2 border border-border">
                    <Icon className="h-4 w-4 text-accent-light" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
                </div>

                <div className="space-y-3 text-xs text-muted leading-relaxed">
                  {group.items.map((item, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-start gap-2 text-foreground/90">
                        <CheckCircle2 className="h-3.5 w-3.5 text-accent flex-shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold text-foreground">{item.title}</span>
                          {item.detail && (
                            <span className="text-muted">: {item.detail}</span>
                          )}
                        </div>
                      </div>
                      {item.subItems.length > 0 && (
                        <ul className="pl-5 space-y-1 text-muted list-disc">
                          {item.subItems.map((sub, sIdx) => (
                            <li key={sIdx}>
                              <MarkdownRenderer
                                content={sub}
                                size="sm"
                                className="[&>p]:my-0 [&>p]:text-xs"
                              />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      ) : achievements.rawItem ? (
        <Card className="p-6 sm:p-8 border-border">
          <MarkdownRenderer content={achievements.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
