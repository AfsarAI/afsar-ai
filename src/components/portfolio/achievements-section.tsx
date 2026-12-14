import * as React from 'react';
import { Award, Trophy, Sparkles, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ParsedAchievements } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface AchievementsSectionProps {
  achievements: ParsedAchievements;
  highlighted?: boolean;
  previewMode?: boolean;
}

function getGroupIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('hackathon') || lower.includes('competition')) return Trophy;
  if (lower.includes('research') || lower.includes('academic')) return Award;
  return Sparkles;
}

export function AchievementsSection({
  achievements,
  highlighted = false,
  previewMode = false,
}: AchievementsSectionProps) {
  return (
    <section
      id={previewMode ? undefined : 'achievements'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      <div className="mb-8 space-y-2.5">
        <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-emerald-light uppercase tracking-[0.14em]">
          <Trophy className="h-4 w-4" />
          <span>Recognition &amp; Milestones</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
          {achievements.title}
        </h2>
        {achievements.intro && (
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            {achievements.intro}
          </p>
        )}
      </div>

      {achievements.groups.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {achievements.groups.map((group) => {
            const Icon = getGroupIcon(group.title);
            return (
              <Card
                key={group.title}
                className="p-6 sm:p-7 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors flex flex-col"
              >
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2.5 rounded-xl bg-accent/12 border border-accent/25">
                    <Icon className="h-5 w-5 text-accent-light" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                    {group.title}
                  </h3>
                </div>

                <div className="space-y-4 text-[15px] text-muted leading-relaxed">
                  {group.items.map((item, idx) => (
                    <div key={idx} className="space-y-2">
                      <div className="flex items-start gap-2.5 text-foreground/90">
                        <CheckCircle2 className="h-4 w-4 text-emerald-light flex-shrink-0 mt-1" />
                        <div>
                          <span className="font-semibold text-foreground">{item.title}</span>
                          {item.detail && (
                            <span className="text-foreground/75">: {item.detail}</span>
                          )}
                        </div>
                      </div>
                      {item.subItems.length > 0 && (
                        <ul className="pl-6 space-y-1.5 text-muted list-disc">
                          {item.subItems.map((sub, sIdx) => (
                            <li key={sIdx}>
                              <MarkdownRenderer
                                content={sub}
                                size="sm"
                                className="[&>p]:my-0 [&>p]:text-sm [&>p]:leading-relaxed"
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
        <Card className="p-6 sm:p-8 border-white/[0.08]">
          <MarkdownRenderer content={achievements.rawItem.content} size="base" />
        </Card>
      ) : null}
    </section>
  );
}
