'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  User,
  Code2,
  Brain,
  Shield,
  Layers,
  FileText,
  Github,
  Linkedin,
  Sparkles,
  GraduationCap,
  Briefcase,
  Trophy,
  Cpu,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ParsedAbout, ParsedAchievements, PortfolioManifest } from '@/lib/content/schema';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

interface AboutSectionProps {
  about: ParsedAbout;
  manifest?: PortfolioManifest;
  achievements?: ParsedAchievements;
  onOpenAskAI?: () => void;
  highlighted?: boolean;
  previewMode?: boolean;
}

function getPillarIcon(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes('privacy') || lower.includes('security')) return Shield;
  if (lower.includes('agent') || lower.includes('ai') || lower.includes('ml')) return Brain;
  if (lower.includes('full') || lower.includes('software') || lower.includes('web')) return Code2;
  return Layers;
}

function shortenUniversity(name?: string): string {
  if (!name) return 'IIT Madras';
  if (name.toLowerCase().includes('indian institute of technology madras')) return 'IIT Madras';
  return name;
}

function shortenOrganization(name?: string): string {
  if (!name) return 'SGBC, IIT Madras';
  if (name.toLowerCase().includes('sudha gopalakrishnan brain centre')) return 'SGBC, IIT Madras';
  return name;
}

export function AboutSection({
  about,
  manifest,
  achievements,
  onOpenAskAI,
  highlighted = false,
  previewMode = false,
}: AboutSectionProps) {
  const [imgFailed, setImgFailed] = React.useState(false);

  const shortName = about.shortName || manifest?.owner.shortName || 'Afsar';
  const ownerName = about.ownerName || manifest?.owner.name || 'Mohd Afsar';

  const githubUrl =
    manifest?.externalLinks.find((l) => l.platform === 'github')?.url ||
    'https://github.com/AfsarAI';
  const linkedinUrl = manifest?.externalLinks.find((l) => l.platform === 'linkedin')?.url;

  const universityLabel = shortenUniversity(manifest?.owner.university);
  const organizationLabel = shortenOrganization(manifest?.owner.organization);
  const cgpa = manifest?.owner.cgpa;

  // Derive flagship project signal dynamically from manifest
  const flagshipProject =
    manifest?.projects.find((p) => p.id.includes('redactvision')) ||
    manifest?.projects.find((p) => p.featured) ||
    manifest?.projects[0];

  const isIsroFlagship = Boolean(
    flagshipProject &&
      `${flagshipProject.title} ${flagshipProject.subtitle || ''} ${flagshipProject.tags.join(' ')}`
        .toLowerCase()
        .includes('isro')
  );

  // Derive DSA / competitive programming signal dynamically from achievements
  const dsaMilestone = achievements?.groups
    .flatMap((g) => g.items)
    .find((item) => /300\+|dsa|leetcode|problem/i.test(`${item.title} ${item.detail || ''}`));

  const highlightBadges = [
    {
      icon: GraduationCap,
      accent: 'text-accent-light bg-accent/15 border-accent/30',
      label: universityLabel,
      value: cgpa ? `B.S. Data Science · ${cgpa}` : 'B.S. Data Science (2023–2027)',
    },
    {
      icon: Briefcase,
      accent: 'text-emerald-light bg-emerald/15 border-emerald/30',
      label: organizationLabel,
      value: 'Full-Stack Developer Intern',
    },
    ...(flagshipProject
      ? [
          {
            icon: Shield,
            accent: 'text-cyan-light bg-cyan/15 border-cyan/30',
            label: isIsroFlagship ? 'SIH 26171 · ISRO' : 'Flagship Build',
            value: flagshipProject.title.split(/\s+[—–]\s+/)[0].trim(),
          },
        ]
      : []),
    ...(dsaMilestone
      ? [
          {
            icon: Trophy,
            accent: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
            label: dsaMilestone.title,
            value: 'LeetCode & Core Algorithms',
          },
        ]
      : []),
    ...(manifest
      ? [
          {
            icon: Cpu,
            accent: 'text-accent-light bg-accent/15 border-accent/30',
            label: `${manifest.stats.projectCount} Engineered Systems`,
            value: `${manifest.stats.skillCount}+ Core Technologies`,
          },
        ]
      : []),
  ];

  const primaryBio = about.bioParagraphs[0];
  const secondaryBios = about.bioParagraphs.slice(1);

  const initials = ownerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <section
      id={previewMode ? undefined : 'about'}
      className={`scroll-mt-28 py-8 sm:py-12 transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      {/* 1. HIGH-IMPACT HERO / IDENTITY BAND (5-10 Second Recruiter Scan) */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-br from-[#121621]/95 via-[#0e1118]/95 to-[#0b0e15]/95 p-6 sm:p-10 lg:p-12 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]">
        {/* Subtle atmospheric Obsidian glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-accent/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-emerald/10 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Identity & CTAs */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 order-2 lg:order-1">
            {/* Availability & Eyebrow */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald/10 border border-emerald/25 text-xs sm:text-[13px] font-medium text-emerald-light">
                <span className="h-2 w-2 rounded-full bg-emerald-light animate-pulse" />
                <span>
                  {manifest?.owner.availability ||
                    'Open to Software Engineering, Full-Stack & AI Systems Roles'}
                </span>
              </div>
              {manifest?.owner.location && (
                <div className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] text-muted font-mono">
                  <MapPin className="h-3.5 w-3.5 text-accent-light" />
                  <span>{manifest.owner.location}</span>
                </div>
              )}
            </div>

            {/* Name & Role Positioning */}
            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-foreground leading-[1.08]">
                {ownerName}
              </h1>
              <p className="text-xl sm:text-2xl font-semibold text-accent-light tracking-tight leading-snug">
                {about.headline}
              </p>
              <p className="text-sm sm:text-base font-medium text-foreground/80">
                {manifest?.owner.degree
                  ? `${manifest.owner.degree} @ ${universityLabel}`
                  : `B.S. Data Science @ ${universityLabel}`}{' '}
                <span className="text-border-hover mx-1.5">·</span>{' '}
                Full-Stack Developer Intern @ {organizationLabel}
              </p>
            </div>

            {/* Concise 5-Second Bio Lead */}
            {primaryBio ? (
              <div className="max-w-2xl">
                <MarkdownRenderer
                  content={primaryBio}
                  size="base"
                  className="[&>p]:my-0 [&>p]:text-base sm:[&>p]:text-[17px] [&>p]:text-foreground/85 [&>p]:leading-[1.7]"
                />
              </div>
            ) : about.rawItem ? (
              <div className="max-w-2xl">
                <MarkdownRenderer content={about.rawItem.content} size="base" />
              </div>
            ) : null}

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                <Button variant="accent" size="lg" className="h-11 px-5 text-sm font-semibold gap-2">
                  <FileText className="h-4 w-4" />
                  <span>View Resume</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </a>

              <a href={githubUrl} target="_blank" rel="noopener noreferrer">
                <Button
                  variant="secondary"
                  size="lg"
                  className="h-11 px-4 text-sm font-medium gap-2 border-white/[0.1] hover:border-white/[0.2]"
                >
                  <Github className="h-4 w-4" />
                  <span>GitHub</span>
                </Button>
              </a>

              {linkedinUrl && (
                <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-11 px-4 text-sm font-medium gap-2 border-white/[0.1] hover:border-white/[0.2]"
                  >
                    <Linkedin className="h-4 w-4 text-cyan-light" />
                    <span>LinkedIn</span>
                  </Button>
                </a>
              )}

              {onOpenAskAI && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={onOpenAskAI}
                  className="h-11 px-4 text-sm font-medium gap-2 border-accent/35 text-accent-light hover:bg-accent/10 hover:text-foreground"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Ask {shortName} AI</span>
                </Button>
              )}
            </div>
          </div>

          {/* Right Portrait Card */}
          <div className="lg:col-span-5 xl:col-span-4 order-1 lg:order-2 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[280px] sm:max-w-[310px] lg:max-w-[330px]">
              {/* Subtle outer Obsidian-indigo glow ring */}
              <div
                aria-hidden="true"
                className="absolute -inset-1 rounded-[1.75rem] bg-gradient-to-br from-accent/40 via-white/[0.08] to-emerald/30 blur-sm opacity-75"
              />
              <div className="relative rounded-3xl p-1.5 bg-gradient-to-br from-white/[0.14] via-white/[0.05] to-accent/25 shadow-2xl shadow-black/70">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[1.25rem] bg-[#0b0e16] border border-white/[0.08]">
                  {!imgFailed ? (
                    <Image
                      src="/images/profile.jpg"
                      alt={`${ownerName} — ${about.headline}`}
                      width={864}
                      height={1152}
                      priority={!previewMode}
                      sizes="(max-width: 640px) 280px, (max-width: 1024px) 310px, 330px"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover object-top transition-transform duration-700 hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface-2 to-background">
                      <span className="text-4xl font-extrabold tracking-tight text-accent-light">
                        {initials || 'MA'}
                      </span>
                    </div>
                  )}

                  {/* Subtle bottom gradient + verified caption */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/75 to-transparent pt-10 pb-3.5 px-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground leading-tight">
                          {ownerName}
                        </p>
                        <p className="text-xs text-muted font-mono mt-0.5">
                          {universityLabel}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2/90 border border-white/[0.12] px-2.5 py-1 text-[11px] font-mono text-emerald-light">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-light" />
                        Verified
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. 5-SECOND HIGHLIGHT STRIP / STAT BADGES */}
        <div className="relative mt-8 pt-7 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {highlightBadges.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={`${item.label}-${item.value}`}
                className="flex items-center gap-3 rounded-2xl bg-surface-2/70 border border-white/[0.07] hover:border-accent/35 px-4 py-3.5 transition-colors"
              >
                <div
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${item.accent}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{item.label}</p>
                  <p className="text-xs text-muted truncate mt-0.5">{item.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. BACKGROUND STORY & CORE TECHNICAL FOCUS PILLARS */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Background & Engineering Philosophy */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-[0.14em]">
            <User className="h-4 w-4" />
            <span>Engineering Background &amp; Philosophy</span>
          </div>

          <div className="space-y-4">
            {secondaryBios.map((para, idx) => (
              <MarkdownRenderer
                key={idx}
                content={para}
                size="base"
                className="[&>p]:my-0 [&>p]:text-base sm:[&>p]:text-[17px] [&>p]:text-foreground/85 [&>p]:leading-[1.75]"
              />
            ))}

            {about.philosophy && (
              <Card className="p-6 border-accent/25 bg-gradient-to-br from-accent/[0.07] to-surface-1/90">
                <p className="text-xs font-mono uppercase tracking-[0.14em] text-accent-light mb-2">
                  Design &amp; AI Philosophy
                </p>
                <MarkdownRenderer
                  content={about.philosophy}
                  size="base"
                  className="[&>p]:my-0 [&>p]:text-base [&>p]:text-foreground/90 [&>p]:leading-[1.72]"
                />
              </Card>
            )}

            {about.extraSections.map((sec) => (
              <div key={sec.title} className="pt-4 border-t border-border/50 space-y-2">
                <h3 className="text-lg font-semibold text-foreground">{sec.title}</h3>
                <MarkdownRenderer content={sec.markdown} size="base" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Key Technical Focus Pillars */}
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-muted uppercase tracking-[0.14em] mb-1">
            <Layers className="h-4 w-4 text-accent-light" />
            <span>Core Technical Focus</span>
          </div>

          {about.pillars.map((pillar) => {
            const Icon = getPillarIcon(pillar.title);
            return (
              <Card
                key={pillar.title}
                className="p-6 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="h-11 w-11 rounded-xl bg-accent/12 border border-accent/25 flex items-center justify-center text-accent-light flex-shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                      {pillar.title}
                    </h3>
                    {pillar.description && (
                      <p className="text-[15px] text-muted leading-relaxed">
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
