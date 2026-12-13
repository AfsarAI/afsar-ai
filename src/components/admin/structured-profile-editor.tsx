'use client';

import * as React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  ContentItem,
  ParsedAchievementGroup,
  ParsedEducationEntry,
  ParsedExperienceEntry,
  ParsedExternalLink,
  ParsedPillar,
  ParsedSkillCategory,
} from '@/lib/content/schema';
import {
  parseAboutContent,
  parseAchievementsContent,
  parseContactContent,
  parseEducationContent,
  parseExperienceContent,
  parseLinksContent,
  parseSkillsContent,
} from '@/lib/content/parser';
import {
  serializeAboutBody,
  serializeAchievementsBody,
  serializeContactBody,
  serializeEducationBody,
  serializeExperienceBody,
  serializeLinksBody,
  serializeSkillsBody,
} from '@/lib/content/serializer';

interface StructuredProfileEditorProps {
  filePath: string;
  frontmatter: Record<string, unknown>;
  body: string;
  onChangeBody: (nextBody: string) => void;
  onChangeFrontmatter: (nextFm: Record<string, unknown>) => void;
}

const inputCls =
  'w-full h-9 px-3 rounded-xl bg-surface-2 border border-border text-xs text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent';
const textareaCls =
  'w-full p-3 rounded-xl bg-surface-2 border border-border text-xs text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-y';
const labelCls = 'text-[11px] font-mono uppercase tracking-wider text-muted block mb-1';

export function StructuredProfileEditor({
  filePath,
  frontmatter,
  body,
  onChangeBody,
  onChangeFrontmatter,
}: StructuredProfileEditorProps) {
  const mockItem: ContentItem = React.useMemo(
    () => ({
      metadata: {
        id: String(frontmatter.id || 'profile'),
        title: String(frontmatter.title || 'Profile'),
        category: (frontmatter.category as ContentItem['metadata']['category']) || 'profile',
        section: typeof frontmatter.section === 'string' ? frontmatter.section : undefined,
        tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.map(String) : [],
        updatedAt: String(frontmatter.updatedAt || '2026-01-01'),
        ownerName: typeof frontmatter.ownerName === 'string' ? frontmatter.ownerName : undefined,
        shortName: typeof frontmatter.shortName === 'string' ? frontmatter.shortName : undefined,
        headline: typeof frontmatter.headline === 'string' ? frontmatter.headline : undefined,
        tagline: typeof frontmatter.tagline === 'string' ? frontmatter.tagline : undefined,
      },
      content: body,
      slug: String(frontmatter.id || 'profile'),
      filePath,
    }),
    [filePath, frontmatter, body]
  );

  // 1. EDUCATION EDITOR (with instant CGPA field!)
  if (filePath === 'content/profile/education.md') {
    const parsed = parseEducationContent(mockItem);
    const updateEntries = (next: ParsedEducationEntry[]) => {
      onChangeBody(serializeEducationBody(next));
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Edit institutions, degrees, coursework, or update your CGPA below.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateEntries([
                ...parsed.entries,
                {
                  institution: 'New Institution',
                  badge: 'Education',
                  degree: 'Degree / Program',
                  duration: '',
                  location: '',
                  gpa: '',
                  gpaScale: '10.0',
                  coursework: [],
                },
              ])
            }
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Education</span>
          </Button>
        </div>

        {parsed.entries.map((entry, idx) => (
          <div key={idx} className="p-4 rounded-2xl bg-surface-1 border border-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-accent-light">
                Education Entry #{idx + 1}
              </span>
              {parsed.entries.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateEntries(parsed.entries.filter((_, i) => i !== idx))}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Institution</label>
                <input
                  className={inputCls}
                  value={entry.institution}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, institution: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Degree / Program</label>
                <input
                  className={inputCls}
                  value={entry.degree}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, degree: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Duration</label>
                <input
                  className={inputCls}
                  value={entry.duration || ''}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, duration: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Location</label>
                <input
                  className={inputCls}
                  value={entry.location || ''}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, location: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Cumulative GPA / CGPA</label>
                <input
                  className={inputCls}
                  placeholder="e.g. 8.35"
                  value={entry.gpa || ''}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, gpa: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>GPA Scale</label>
                <input
                  className={inputCls}
                  placeholder="10.0"
                  value={entry.gpaScale || '10.0'}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, gpaScale: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Focus / Summary (Optional)</label>
              <input
                className={inputCls}
                value={entry.focus || ''}
                onChange={(e) => {
                  const copy = [...parsed.entries];
                  copy[idx] = { ...entry, focus: e.target.value };
                  updateEntries(copy);
                }}
              />
            </div>

            <div>
              <label className={labelCls}>Relevant Coursework (one per line)</label>
              <textarea
                rows={4}
                className={textareaCls}
                value={entry.coursework.join('\n')}
                onChange={(e) => {
                  const copy = [...parsed.entries];
                  copy[idx] = {
                    ...entry,
                    coursework: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  updateEntries(copy);
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // 2. EXPERIENCE EDITOR
  if (filePath === 'content/profile/experience.md') {
    const parsed = parseExperienceContent(mockItem);
    const updateEntries = (next: ParsedExperienceEntry[]) => {
      onChangeBody(serializeExperienceBody(next));
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Add new internships, full-time roles, or leadership positions.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateEntries([
                {
                  title: 'New Role / Internship',
                  badge: 'Internship',
                  organization: 'Organization Name',
                  location: '',
                  duration: '',
                  technologies: [],
                  highlights: ['Key engineering contribution'],
                },
                ...parsed.entries,
              ])
            }
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Experience</span>
          </Button>
        </div>

        {parsed.entries.map((entry, idx) => (
          <div key={idx} className="p-4 rounded-2xl bg-surface-1 border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-accent-light">
                Role #{idx + 1}
              </span>
              {parsed.entries.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateEntries(parsed.entries.filter((_, i) => i !== idx))}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Role Title</label>
                <input
                  className={inputCls}
                  value={entry.title}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, title: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Organization</label>
                <input
                  className={inputCls}
                  value={entry.organization}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, organization: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Duration</label>
                <input
                  className={inputCls}
                  value={entry.duration || ''}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, duration: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
              <div>
                <label className={labelCls}>Location</label>
                <input
                  className={inputCls}
                  value={entry.location || ''}
                  onChange={(e) => {
                    const copy = [...parsed.entries];
                    copy[idx] = { ...entry, location: e.target.value };
                    updateEntries(copy);
                  }}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Technologies (comma-separated)</label>
              <input
                className={inputCls}
                value={entry.technologies.join(', ')}
                onChange={(e) => {
                  const copy = [...parsed.entries];
                  copy[idx] = {
                    ...entry,
                    technologies: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  updateEntries(copy);
                }}
              />
            </div>

            <div>
              <label className={labelCls}>Key Contributions (one bullet per line)</label>
              <textarea
                rows={4}
                className={textareaCls}
                value={entry.highlights.join('\n')}
                onChange={(e) => {
                  const copy = [...parsed.entries];
                  copy[idx] = {
                    ...entry,
                    highlights: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  updateEntries(copy);
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // 3. SKILLS EDITOR
  if (filePath === 'content/profile/skills.md') {
    const parsed = parseSkillsContent(mockItem);
    const updateCats = (next: ParsedSkillCategory[]) => {
      onChangeBody(serializeSkillsBody(next));
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Manage skill categories. Use <code className="font-mono">Name: detail</code> or plain skill names per line.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateCats([
                ...parsed.categories,
                { title: 'New Category', items: [{ name: 'New Skill', detail: '' }] },
              ])
            }
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Category</span>
          </Button>
        </div>

        {parsed.categories.map((cat, idx) => (
          <div key={idx} className="p-4 rounded-2xl bg-surface-1 border border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <input
                className={inputCls}
                value={cat.title}
                onChange={(e) => {
                  const copy = [...parsed.categories];
                  copy[idx] = { ...cat, title: e.target.value };
                  updateCats(copy);
                }}
              />
              {parsed.categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateCats(parsed.categories.filter((_, i) => i !== idx))}
                  className="text-xs text-red-400 hover:text-red-300 flex-shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            <div>
              <label className={labelCls}>Skills (one per line, optional &quot;Skill: detail&quot;)</label>
              <textarea
                rows={4}
                className={textareaCls}
                value={cat.items
                  .map((it) => (it.detail ? `${it.name}: ${it.detail}` : it.name))
                  .join('\n')}
                onChange={(e) => {
                  const items = e.target.value
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line) => {
                      const colon = line.indexOf(':');
                      if (colon > 0) {
                        return {
                          name: line.slice(0, colon).trim(),
                          detail: line.slice(colon + 1).trim(),
                        };
                      }
                      return { name: line };
                    });
                  const copy = [...parsed.categories];
                  copy[idx] = { ...cat, items };
                  updateCats(copy);
                }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // 4. ABOUT EDITOR
  if (filePath === 'content/profile/about.md') {
    const parsed = parseAboutContent(mockItem);
    const updateAbout = (patch: Partial<typeof parsed>) => {
      const next = { ...parsed, ...patch };
      onChangeFrontmatter({
        ...frontmatter,
        ownerName: next.ownerName,
        shortName: next.shortName,
        headline: next.headline,
        tagline: next.tagline,
      });
      onChangeBody(
        serializeAboutBody({
          ownerName: next.ownerName,
          bioParagraphs: next.bioParagraphs,
          pillars: next.pillars,
          philosophy: next.philosophy,
          extraSections: next.extraSections,
        })
      );
    };

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-surface-1 border border-border">
          <div>
            <label className={labelCls}>Full Owner Name</label>
            <input
              className={inputCls}
              value={parsed.ownerName}
              onChange={(e) => updateAbout({ ownerName: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Short Name / Assistant Brand</label>
            <input
              className={inputCls}
              value={parsed.shortName}
              onChange={(e) => updateAbout({ shortName: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Portfolio Headline</label>
            <input
              className={inputCls}
              value={parsed.headline}
              onChange={(e) => updateAbout({ headline: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Landing Subtitle / Tagline</label>
            <input
              className={inputCls}
              value={parsed.tagline}
              onChange={(e) => updateAbout({ tagline: e.target.value })}
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-border space-y-2">
          <label className={labelCls}>Bio Paragraphs (separate paragraphs with blank line)</label>
          <textarea
            rows={6}
            className={textareaCls}
            value={parsed.bioParagraphs.join('\n\n')}
            onChange={(e) =>
              updateAbout({
                bioParagraphs: e.target.value
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-border space-y-3">
          <div className="flex items-center justify-between">
            <label className={labelCls}>Core Technical Focus Pillars</label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                updateAbout({
                  pillars: [...parsed.pillars, { title: 'New Focus Area', description: '' }],
                })
              }
              className="text-xs gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Pillar</span>
            </Button>
          </div>
          {parsed.pillars.map((pillar: ParsedPillar, idx: number) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
              <input
                className={`${inputCls} sm:col-span-4`}
                placeholder="Pillar Title"
                value={pillar.title}
                onChange={(e) => {
                  const copy = [...parsed.pillars];
                  copy[idx] = { ...pillar, title: e.target.value };
                  updateAbout({ pillars: copy });
                }}
              />
              <input
                className={`${inputCls} sm:col-span-7`}
                placeholder="Description"
                value={pillar.description}
                onChange={(e) => {
                  const copy = [...parsed.pillars];
                  copy[idx] = { ...pillar, description: e.target.value };
                  updateAbout({ pillars: copy });
                }}
              />
              <button
                type="button"
                onClick={() =>
                  updateAbout({ pillars: parsed.pillars.filter((_, i) => i !== idx) })
                }
                className="sm:col-span-1 h-9 flex items-center justify-center text-red-400 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-surface-1 border border-border space-y-2">
          <label className={labelCls}>Engineering Philosophy</label>
          <textarea
            rows={3}
            className={textareaCls}
            value={parsed.philosophy || ''}
            onChange={(e) => updateAbout({ philosophy: e.target.value })}
          />
        </div>
      </div>
    );
  }

  // 5. ACHIEVEMENTS EDITOR
  if (filePath === 'content/profile/achievements.md') {
    const parsed = parseAchievementsContent(mockItem);
    const updateGroups = (next: ParsedAchievementGroup[]) => {
      onChangeBody(serializeAchievementsBody(next));
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Organize hackathons, competitive programming milestones, and honors.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateGroups([
                ...parsed.groups,
                { title: 'New Achievement Group', items: [{ title: 'Milestone', detail: '', subItems: [] }] },
              ])
            }
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Group</span>
          </Button>
        </div>

        {parsed.groups.map((grp, idx) => (
          <div key={idx} className="p-4 rounded-2xl bg-surface-1 border border-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <input
                className={inputCls}
                value={grp.title}
                onChange={(e) => {
                  const copy = [...parsed.groups];
                  copy[idx] = { ...grp, title: e.target.value };
                  updateGroups(copy);
                }}
              />
              {parsed.groups.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateGroups(parsed.groups.filter((_, i) => i !== idx))}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {grp.items.map((item, iIdx) => (
              <div key={iIdx} className="p-3 rounded-xl bg-surface-2/60 border border-border/60 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    className={inputCls}
                    placeholder="Achievement Title"
                    value={item.title}
                    onChange={(e) => {
                      const copy = [...parsed.groups];
                      const items = [...grp.items];
                      items[iIdx] = { ...item, title: e.target.value };
                      copy[idx] = { ...grp, items };
                      updateGroups(copy);
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="Short Summary"
                    value={item.detail || ''}
                    onChange={(e) => {
                      const copy = [...parsed.groups];
                      const items = [...grp.items];
                      items[iIdx] = { ...item, detail: e.target.value };
                      copy[idx] = { ...grp, items };
                      updateGroups(copy);
                    }}
                  />
                </div>
                <textarea
                  rows={2}
                  className={textareaCls}
                  placeholder="Optional sub-bullets (one per line)"
                  value={item.subItems.join('\n')}
                  onChange={(e) => {
                    const copy = [...parsed.groups];
                    const items = [...grp.items];
                    items[iIdx] = {
                      ...item,
                      subItems: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    };
                    copy[idx] = { ...grp, items };
                    updateGroups(copy);
                  }}
                />
              </div>
            ))}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const copy = [...parsed.groups];
                copy[idx] = {
                  ...grp,
                  items: [...grp.items, { title: 'New Milestone', detail: '', subItems: [] }],
                };
                updateGroups(copy);
              }}
              className="text-xs gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Milestone</span>
            </Button>
          </div>
        ))}
      </div>
    );
  }

  // 6. CONTACT EDITOR
  if (filePath === 'content/profile/contact.md') {
    const parsed = parseContactContent(mockItem);
    const updateContact = (patch: Partial<typeof parsed>) => {
      const next = { ...parsed, ...patch };
      onChangeBody(
        serializeContactBody({
          intro: next.intro,
          emails: next.emails,
          phone: next.phone,
          githubUrl: next.githubUrl,
          location: next.location,
          availability: next.availability,
        })
      );
    };

    return (
      <div className="space-y-4 p-4 rounded-2xl bg-surface-1 border border-border">
        <div>
          <label className={labelCls}>Contact Intro</label>
          <textarea
            rows={2}
            className={textareaCls}
            value={parsed.intro}
            onChange={(e) => updateContact({ intro: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Phone (with country code)</label>
            <input
              className={inputCls}
              value={parsed.phone || ''}
              onChange={(e) => updateContact({ phone: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>GitHub URL</label>
            <input
              className={inputCls}
              value={parsed.githubUrl || ''}
              onChange={(e) => updateContact({ githubUrl: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Location</label>
            <input
              className={inputCls}
              value={parsed.location || ''}
              onChange={(e) => updateContact({ location: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Availability</label>
            <input
              className={inputCls}
              value={parsed.availability || ''}
              onChange={(e) => updateContact({ availability: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={labelCls}>Email Addresses</label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                updateContact({
                  emails: [...parsed.emails, { label: 'Secondary Email', address: '' }],
                })
              }
              className="text-xs gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Email</span>
            </Button>
          </div>
          {parsed.emails.map((email, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                className={`${inputCls} sm:col-span-4`}
                value={email.label}
                onChange={(e) => {
                  const copy = [...parsed.emails];
                  copy[idx] = { ...email, label: e.target.value };
                  updateContact({ emails: copy });
                }}
              />
              <input
                className={`${inputCls} sm:col-span-7`}
                value={email.address}
                onChange={(e) => {
                  const copy = [...parsed.emails];
                  copy[idx] = { ...email, address: e.target.value };
                  updateContact({ emails: copy });
                }}
              />
              <button
                type="button"
                onClick={() =>
                  updateContact({ emails: parsed.emails.filter((_, i) => i !== idx) })
                }
                className="sm:col-span-1 h-9 flex items-center justify-center text-red-400 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 7. LINKS EDITOR
  if (filePath === 'content/links/links.md') {
    const parsed = parseLinksContent(mockItem);
    const updateLinks = (nextLinks: ParsedExternalLink[]) => {
      onChangeBody(
        serializeLinksBody({
          intro: parsed.intro,
          links: nextLinks,
        })
      );
    };

    return (
      <div className="space-y-4 p-4 rounded-2xl bg-surface-1 border border-border">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Verified external links power Contact cards and the AI&apos;s allowlisted{' '}
            <code className="font-mono">openExternalLink</code> tool.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              updateLinks([
                ...parsed.links,
                { platform: 'website', label: 'Website', url: 'https://' },
              ])
            }
            className="text-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Link</span>
          </Button>
        </div>

        {parsed.links.map((link, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input
              className={`${inputCls} sm:col-span-3`}
              placeholder="Label (e.g. LinkedIn)"
              value={link.label}
              onChange={(e) => {
                const copy = [...parsed.links];
                copy[idx] = { ...link, label: e.target.value };
                updateLinks(copy);
              }}
            />
            <input
              className={`${inputCls} sm:col-span-6`}
              placeholder="https://... or mailto:..."
              value={link.url}
              onChange={(e) => {
                const copy = [...parsed.links];
                copy[idx] = { ...link, url: e.target.value };
                updateLinks(copy);
              }}
            />
            <input
              className={`${inputCls} sm:col-span-2`}
              placeholder="Optional note"
              value={link.note || ''}
              onChange={(e) => {
                const copy = [...parsed.links];
                copy[idx] = { ...link, note: e.target.value };
                updateLinks(copy);
              }}
            />
            <button
              type="button"
              onClick={() => updateLinks(parsed.links.filter((_, i) => i !== idx))}
              className="sm:col-span-1 h-9 flex items-center justify-center text-red-400 hover:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    );
  }

  // Fallback for Resume or Custom Profile Markdown files
  return (
    <div className="p-4 rounded-2xl bg-surface-1 border border-border space-y-2">
      <label className={labelCls}>Markdown Content</label>
      <textarea
        rows={16}
        className={`${textareaCls} font-mono`}
        value={body}
        onChange={(e) => onChangeBody(e.target.value)}
      />
    </div>
  );
}
