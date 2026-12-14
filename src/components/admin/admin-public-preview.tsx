'use client';

import * as React from 'react';
import {
  ContentItem,
  PortfolioManifest,
  ProjectItem,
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
import { AboutSection } from '@/components/portfolio/about-section';
import { ExperienceSection } from '@/components/portfolio/experience-section';
import { EducationSection } from '@/components/portfolio/education-section';
import { SkillsSection } from '@/components/portfolio/skills-section';
import { AchievementsSection } from '@/components/portfolio/achievements-section';
import { ContactSection } from '@/components/portfolio/contact-section';
import { ProjectCard } from '@/components/portfolio/project-card';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import {
  ArrowUpRight,
  Calendar,
  ExternalLink,
  FileText,
  Github,
  Globe,
  Linkedin,
  Terminal,
  UserCheck,
} from 'lucide-react';

interface AdminPublicPreviewProps {
  filePath: string;
  frontmatter: Record<string, unknown>;
  body: string;
  contextLinksRaw?: { frontmatter: Record<string, unknown>; body: string } | null;
  contextAboutRaw?: { frontmatter: Record<string, unknown>; body: string } | null;
  contextEducationRaw?: { frontmatter: Record<string, unknown>; body: string } | null;
  contextExperienceRaw?: { frontmatter: Record<string, unknown>; body: string } | null;
  contextContactRaw?: { frontmatter: Record<string, unknown>; body: string } | null;
  projectCount?: number;
  featuredProjectCount?: number;
}

function buildContentItem(
  filePath: string,
  frontmatter: Record<string, unknown>,
  body: string
): ContentItem {
  const slug =
    filePath.split('/').pop()?.replace(/\.md$/, '') ||
    String(frontmatter.id || 'entry');

  return {
    metadata: {
      id: String(frontmatter.id || slug),
      title: String(frontmatter.title || slug),
      category: (frontmatter.category as ContentItem['metadata']['category']) || 'profile',
      section: typeof frontmatter.section === 'string' ? frontmatter.section : undefined,
      tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.map(String) : [],
      updatedAt: String(frontmatter.updatedAt || '2026-01-01'),
      ownerName: typeof frontmatter.ownerName === 'string' ? frontmatter.ownerName : undefined,
      shortName: typeof frontmatter.shortName === 'string' ? frontmatter.shortName : undefined,
      headline: typeof frontmatter.headline === 'string' ? frontmatter.headline : undefined,
      tagline: typeof frontmatter.tagline === 'string' ? frontmatter.tagline : undefined,
      order: typeof frontmatter.order === 'number' ? frontmatter.order : undefined,
    },
    content: body,
    slug,
    filePath,
  };
}

function getPlatformIcon(platform: string) {
  if (platform === 'github') return Github;
  if (platform === 'linkedin') return Linkedin;
  if (platform === 'leetcode') return Terminal;
  return Globe;
}

export function AdminPublicPreview({
  filePath,
  frontmatter,
  body,
  contextLinksRaw,
  contextAboutRaw,
  contextEducationRaw,
  contextExperienceRaw,
  contextContactRaw,
  projectCount = 4,
  featuredProjectCount = 3,
}: AdminPublicPreviewProps) {
  const item = React.useMemo(
    () => buildContentItem(filePath, frontmatter, body),
    [filePath, frontmatter, body]
  );

  const parsedLinks = React.useMemo(() => {
    const linksSource =
      filePath === 'content/links/links.md'
        ? item
        : contextLinksRaw
        ? buildContentItem('content/links/links.md', contextLinksRaw.frontmatter, contextLinksRaw.body)
        : null;
    return parseLinksContent(linksSource);
  }, [filePath, item, contextLinksRaw]);

  const parsedAboutForContext = React.useMemo(() => {
    const aboutSource =
      filePath === 'content/profile/about.md'
        ? item
        : contextAboutRaw
        ? buildContentItem('content/profile/about.md', contextAboutRaw.frontmatter, contextAboutRaw.body)
        : null;
    return parseAboutContent(aboutSource);
  }, [filePath, item, contextAboutRaw]);

  const previewManifest: PortfolioManifest = React.useMemo(() => {
    const eduParsed = contextEducationRaw
      ? parseEducationContent(
          buildContentItem(
            'content/profile/education.md',
            contextEducationRaw.frontmatter,
            contextEducationRaw.body
          )
        )
      : null;
    const expParsed = contextExperienceRaw
      ? parseExperienceContent(
          buildContentItem(
            'content/profile/experience.md',
            contextExperienceRaw.frontmatter,
            contextExperienceRaw.body
          )
        )
      : null;
    const contactParsed = contextContactRaw
      ? parseContactContent(
          buildContentItem(
            'content/profile/contact.md',
            contextContactRaw.frontmatter,
            contextContactRaw.body
          )
        )
      : null;

    const primaryEdu = eduParsed?.entries[0];
    const primaryExp = expParsed?.entries[0];

    return {
      generatedAt: new Date().toISOString(),
      owner: {
        name: parsedAboutForContext.ownerName,
        shortName: parsedAboutForContext.shortName,
        headline: parsedAboutForContext.headline,
        tagline: parsedAboutForContext.tagline,
        organization: primaryExp?.organization,
        university: primaryEdu?.institution,
        degree: primaryEdu?.degree,
        cgpa: primaryEdu?.gpa
          ? `${primaryEdu.gpa}${primaryEdu.gpaScale ? ` / ${primaryEdu.gpaScale}` : ''}`
          : undefined,
        location: contactParsed?.location,
        emails: contactParsed?.emails || [],
        phone: contactParsed?.phone,
        whatsappUrl: contactParsed?.whatsappUrl,
        availability: contactParsed?.availability,
      },
      projects: [],
      sections: [],
      externalLinks: parsedLinks.links,
      suggestedPrompts: [],
      stats: {
        projectCount,
        featuredProjectCount,
        skillCount: 25,
      },
    };
  }, [
    parsedAboutForContext,
    parsedLinks.links,
    contextEducationRaw,
    contextExperienceRaw,
    contextContactRaw,
    projectCount,
    featuredProjectCount,
  ]);

  // 1. Profile sections
  if (filePath === 'content/profile/about.md') {
    const parsed = parseAboutContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <AboutSection about={parsed} manifest={previewManifest} previewMode />
      </div>
    );
  }

  if (filePath === 'content/profile/experience.md') {
    const parsed = parseExperienceContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <ExperienceSection experience={parsed} previewMode />
      </div>
    );
  }

  if (filePath === 'content/profile/education.md') {
    const parsed = parseEducationContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <EducationSection education={parsed} previewMode />
      </div>
    );
  }

  if (filePath === 'content/profile/skills.md') {
    const parsed = parseSkillsContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <SkillsSection skills={parsed} previewMode />
      </div>
    );
  }

  if (filePath === 'content/profile/achievements.md') {
    const parsed = parseAchievementsContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <AchievementsSection achievements={parsed} previewMode />
      </div>
    );
  }

  if (filePath === 'content/profile/contact.md') {
    const parsed = parseContactContent(item);
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-4 sm:p-6 overflow-hidden">
        <ContactSection
          contact={parsed}
          links={parsedLinks}
          ownerName={parsedAboutForContext.ownerName}
          previewMode
        />
      </div>
    );
  }

  // 2. Projects: show BOTH live Project Card preview + full Deep-Dive Architecture view
  if (filePath.startsWith('content/projects/')) {
    const slug = filePath.split('/').pop()?.replace(/\.md$/, '') || String(frontmatter.id || 'project');
    const projectItem: ProjectItem = {
      metadata: {
        id: String(frontmatter.id || slug),
        title: String(frontmatter.title || 'Untitled Project'),
        subtitle: typeof frontmatter.subtitle === 'string' ? frontmatter.subtitle : undefined,
        category: 'project',
        tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.map(String) : [],
        featured: Boolean(frontmatter.featured),
        github: typeof frontmatter.github === 'string' ? frontmatter.github : undefined,
        demo: typeof frontmatter.demo === 'string' ? frontmatter.demo : undefined,
        video: typeof frontmatter.video === 'string' ? frontmatter.video : undefined,
        startDate: typeof frontmatter.startDate === 'string' ? frontmatter.startDate : undefined,
        endDate: typeof frontmatter.endDate === 'string' ? frontmatter.endDate : undefined,
        role: typeof frontmatter.role === 'string' ? frontmatter.role : undefined,
        updatedAt: String(frontmatter.updatedAt || '2026-01-01'),
      },
      content: body,
      slug,
      filePath,
    };

    return (
      <div className="space-y-6 rounded-2xl bg-background border border-white/[0.08] p-5 sm:p-7">
        {/* Card Preview as seen in Featured Projects Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-accent-light">
              Public Card Preview (Featured Projects Grid)
            </span>
            <Badge variant="outline" className="text-xs font-mono">
              1:1 Live Component
            </Badge>
          </div>
          <div className="max-w-xl">
            <ProjectCard project={projectItem} onOpenDetails={() => {}} />
          </div>
        </div>

        {/* Full Deep Dive Modal / Page Preview */}
        <div className="pt-6 border-t border-white/[0.08] space-y-5">
          <span className="text-xs font-mono uppercase tracking-wider text-emerald-light block">
            Public Deep-Dive Architecture View
          </span>

          <div className="rounded-2xl border border-white/[0.09] bg-surface-1/90 p-6 sm:p-8 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">PROJECT</Badge>
                {projectItem.metadata.featured && (
                  <Badge variant="secondary">Featured Project</Badge>
                )}
                {projectItem.metadata.startDate && (
                  <span className="text-xs sm:text-[13px] text-muted font-mono flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {projectItem.metadata.startDate}
                    {projectItem.metadata.endDate ? ` – ${projectItem.metadata.endDate}` : ''}
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                {projectItem.metadata.title}
              </h2>

              {projectItem.metadata.subtitle && (
                <p className="text-base text-foreground/80 leading-relaxed">
                  {projectItem.metadata.subtitle}
                </p>
              )}

              {projectItem.metadata.role && (
                <div className="flex items-center gap-2 text-sm text-accent-light font-medium pt-1">
                  <UserCheck className="h-4 w-4" />
                  <span>{projectItem.metadata.role}</span>
                </div>
              )}
            </div>

            {projectItem.metadata.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {projectItem.metadata.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs px-3 py-1 font-mono">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            {(projectItem.metadata.github ||
              projectItem.metadata.demo ||
              projectItem.metadata.video) && (
              <div className="flex flex-wrap gap-3 pt-2 pb-4 border-b border-white/[0.07]">
                {projectItem.metadata.github && (
                  <a
                    href={projectItem.metadata.github}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" size="md" className="gap-2 text-sm">
                      <Github className="h-4 w-4" />
                      <span>GitHub Repository</span>
                    </Button>
                  </a>
                )}
                {projectItem.metadata.demo && (
                  <a href={projectItem.metadata.demo} target="_blank" rel="noopener noreferrer">
                    <Button variant="accent" size="md" className="gap-2 text-sm">
                      <ExternalLink className="h-4 w-4" />
                      <span>Live Demo</span>
                    </Button>
                  </a>
                )}
                {projectItem.metadata.video && (
                  <a href={projectItem.metadata.video} target="_blank" rel="noopener noreferrer">
                    <Button variant="secondary" size="md" className="gap-2 text-sm">
                      <ExternalLink className="h-4 w-4" />
                      <span>Demo Video</span>
                    </Button>
                  </a>
                )}
              </div>
            )}

            <MarkdownRenderer content={projectItem.content} size="base" />
          </div>
        </div>
      </div>
    );
  }

  // 3. Links preview (Contact profile grid mirror + AI allowlist)
  if (filePath === 'content/links/links.md') {
    const socialLinks = parsedLinks.links.filter((l) => !l.url.startsWith('mailto:'));
    return (
      <div className="rounded-2xl bg-background border border-white/[0.08] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-accent-light block">
            Public Verified Channels Preview
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
            {parsedLinks.title}
          </h2>
          {parsedLinks.intro && (
            <p className="text-base text-muted leading-relaxed">{parsedLinks.intro}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {socialLinks.map((link) => {
            const Icon = getPlatformIcon(link.platform);
            return (
              <a
                key={`${link.platform}-${link.url}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl bg-surface-1/90 border border-white/[0.08] hover:border-accent/40 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="h-5 w-5 text-muted group-hover:text-foreground flex-shrink-0" />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-foreground block truncate">
                      {link.label}
                    </span>
                    {link.handle && (
                      <span className="text-xs text-muted font-mono truncate block">
                        {link.handle}
                      </span>
                    )}
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted group-hover:text-accent-light flex-shrink-0" />
              </a>
            );
          })}
        </div>

        <div className="pt-4 border-t border-white/[0.07]">
          <p className="text-xs font-mono uppercase tracking-wider text-muted mb-2.5">
            AI Allowlisted Tool Platforms (`openExternalLink`)
          </p>
          <div className="flex flex-wrap gap-2">
            {parsedLinks.links.map((l) => (
              <Badge key={l.platform} variant="secondary" className="font-mono text-xs px-3 py-1">
                {l.platform}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. Resume Markdown or Custom Profile Sections
  return (
    <div className="rounded-2xl bg-background border border-white/[0.08] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
        <div>
          <span className="text-xs font-mono uppercase tracking-wider text-accent-light block mb-1">
            {filePath === 'content/resume/resume.md'
              ? 'Canonical Resume Knowledge Preview'
              : 'Custom Section Public Preview'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
            {item.metadata.title}
          </h2>
        </div>

        {filePath === 'content/resume/resume.md' && (
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="md" className="gap-2 text-sm">
              <FileText className="h-4 w-4 text-accent-light" />
              <span>Open public/resume.pdf</span>
            </Button>
          </a>
        )}
      </div>

      <Card className="p-6 sm:p-8 border-white/[0.08]">
        <MarkdownRenderer content={body} size="base" />
      </Card>
    </div>
  );
}
