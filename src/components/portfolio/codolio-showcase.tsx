'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  Award,
  Code2,
  ExternalLink,
  Flame,
  GitBranch,
  Github,
  Globe,
  Layers,
  Terminal,
  Trophy,
  ArrowUpRight,
  Monitor,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ParsedLinks } from '@/lib/content/schema';

interface CodolioShowcaseProps {
  links?: ParsedLinks;
  highlighted?: boolean;
  previewMode?: boolean;
}

type CodolioTab = 'problem-solving' | 'development';
type CodolioViewMode = 'obsidian' | 'live';

const PROBLEM_SOLVING_PLATFORMS = [
  {
    name: 'LeetCode',
    handle: 'afsar_ai_',
    url: 'https://leetcode.com/u/afsar_ai_/',
    badgeColor: 'text-amber-300 bg-amber-500/12 border-amber-500/30',
  },
  {
    name: 'CodeForces',
    handle: 'Afsar_AI_',
    url: 'https://codeforces.com/profile/Afsar_AI_',
    badgeColor: 'text-cyan-light bg-cyan/12 border-cyan/30',
  },
  {
    name: 'GeeksforGeeks',
    handle: 'afsarai',
    url: 'https://www.geeksforgeeks.org/user/afsarai/',
    badgeColor: 'text-emerald-light bg-emerald/12 border-emerald/30',
  },
  {
    name: 'CodeChef',
    handle: 'afsarai',
    url: 'https://www.codechef.com/users/afsarai',
    badgeColor: 'text-orange-300 bg-orange-500/12 border-orange-500/30',
  },
  {
    name: 'HackerRank',
    handle: 'afsarai',
    url: 'https://www.hackerrank.com/profile/afsarai',
    badgeColor: 'text-emerald-light bg-emerald/12 border-emerald/30',
  },
  {
    name: 'AtCoder',
    handle: 'afsarai',
    url: 'https://atcoder.jp/users/afsarai',
    badgeColor: 'text-accent-light bg-accent/12 border-accent/30',
  },
];

const PROBLEM_SOLVING_TAGS = ['#JAVA', '#DSA', '#MYSQL', '#BASH', '#CP'];
const DEVELOPMENT_TAGS = ['#JAVA', '#C++', '#CSS', '#C', '#CMAKE', '#VUE'];

export function CodolioShowcase({
  links,
  highlighted = false,
  previewMode = false,
}: CodolioShowcaseProps) {
  const [activeTab, setActiveTab] = React.useState<CodolioTab>('problem-solving');
  const [cardMode, setCardMode] = React.useState<CodolioViewMode>('obsidian');

  const codolioProfileUrl =
    links?.links.find((l) => l.platform === 'codolio')?.url ||
    'https://codolio.com/profile/afsarai';
  const codolioCardUrl = `${codolioProfileUrl.replace(/\/$/, '')}/card`;
  const githubUrl =
    links?.links.find((l) => l.platform === 'github')?.url ||
    'https://github.com/AfsarAI';
  const leetcodeLink = links?.links.find((l) => l.platform === 'leetcode')?.url;

  const platforms = React.useMemo(
    () =>
      PROBLEM_SOLVING_PLATFORMS.map((p) =>
        p.name === 'LeetCode' && leetcodeLink ? { ...p, url: leetcodeLink } : p
      ),
    [leetcodeLink]
  );

  const isProblemSolving = activeTab === 'problem-solving';

  return (
    <section
      id={previewMode ? undefined : 'codolio'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-amber-300 uppercase tracking-[0.14em]">
            <Award className="h-4 w-4" />
            <span>Codolio Profile · @afsarai</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
            Coding &amp; Developer Profile
          </h2>
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            Unified competitive programming problem solving across 6 coding platforms alongside active GitHub engineering contributions.
          </p>
        </div>

        {/* External Profile & Live Card Actions */}
        <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
          <a href={codolioProfileUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="accent" size="md" className="h-10 px-4 text-sm font-semibold gap-2">
              <Globe className="h-4 w-4" />
              <span>Open Codolio Profile</span>
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </a>
          <a href={codolioCardUrl} target="_blank" rel="noopener noreferrer">
            <Button
              variant="outline"
              size="md"
              className="h-10 px-4 text-sm font-medium gap-2 border-white/[0.12] hover:border-accent/45"
            >
              <ExternalLink className="h-4 w-4 text-accent-light" />
              <span>Open Live Card</span>
            </Button>
          </a>
        </div>
      </div>

      {/* Interactive Main Surface */}
      <Card className="p-6 sm:p-8 border-white/[0.09] bg-gradient-to-br from-[#121621]/95 via-[#0e1118]/95 to-[#0b0d14]/95 shadow-2xl">
        {/* Controls Toolbar: Track Tabs + Obsidian / Live Card Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-white/[0.08]">
          {/* Switcher: Problem Solving | Development */}
          <div
            role="tablist"
            aria-label="Codolio card tracks"
            className="inline-flex items-center p-1 rounded-xl bg-surface-2/90 border border-white/[0.08] self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isProblemSolving}
              onClick={() => setActiveTab('problem-solving')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                isProblemSolving
                  ? 'bg-accent/15 text-foreground font-semibold border border-accent/40 shadow-sm'
                  : 'border border-transparent text-muted hover:text-foreground'
              }`}
            >
              <Trophy className="h-4 w-4 text-amber-300" />
              <span>Problem Solving</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isProblemSolving}
              onClick={() => setActiveTab('development')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                !isProblemSolving
                  ? 'bg-accent/15 text-foreground font-semibold border border-accent/40 shadow-sm'
                  : 'border border-transparent text-muted hover:text-foreground'
              }`}
            >
              <GitBranch className="h-4 w-4 text-emerald-light" />
              <span>Development</span>
            </button>
          </div>

          {/* View Toggle: Obsidian Card (Default) | Live Codolio Card */}
          <div className="inline-flex items-center p-1 rounded-xl bg-surface-2/70 border border-white/[0.08] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCardMode('obsidian')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                cardMode === 'obsidian'
                  ? 'bg-surface-3 text-foreground font-semibold shadow-sm border border-white/[0.1]'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-accent-light" />
              <span>Obsidian Card</span>
            </button>
            <button
              type="button"
              onClick={() => setCardMode('live')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                cardMode === 'live'
                  ? 'bg-surface-3 text-foreground font-semibold shadow-sm border border-white/[0.1]'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              <Monitor className="h-3.5 w-3.5 text-cyan-light" />
              <span>Live Codolio Card</span>
            </button>
          </div>
        </div>

        {cardMode === 'live' ? (
          /* LIVE CODOLIO EMBED MODE (Graceful Fallback Always Visible) */
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-surface-2/75 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-muted leading-relaxed">
                Showing live card from <code className="font-mono text-foreground">{codolioCardUrl}</code>. If your browser or network blocks third-party iframe embedding, use the button to open directly or switch back to <strong className="text-foreground">Obsidian Card</strong>.
              </p>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a href={codolioCardUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="h-9 text-xs sm:text-sm gap-1.5">
                    <span>Open Live Card</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCardMode('obsidian')}
                  className="h-9 text-xs sm:text-sm"
                >
                  Obsidian Card
                </Button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0b0e16]">
              <iframe
                src={codolioCardUrl}
                title="Mohd Afsar Codolio Live Card"
                loading="lazy"
                className="w-full h-[640px] bg-white"
              />
            </div>
          </div>
        ) : (
          /* DEFAULT OBSIDIAN CARD SHOWCASE (Zero White Flash / Zero Blocking) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Interactive Stats & Verified Profiles */}
            <div className="lg:col-span-7 space-y-6">
              {/* Identity Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
                    {isProblemSolving ? (
                      <Terminal className="h-5 w-5" />
                    ) : (
                      <Code2 className="h-5 w-5 text-emerald-light" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-bold text-foreground">Mohd Afsar</h3>
                      <Badge variant="emerald" className="text-[11px] font-mono">
                        @afsarai
                      </Badge>
                    </div>
                    <p className="text-sm text-muted">
                      {isProblemSolving
                        ? 'Competitive Programming & Algorithmic Problem Solving'
                        : 'Open Source, Personal Builds & GitHub Activity'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Big Stat Cards */}
              {isProblemSolving ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-surface-2/80 border border-white/[0.08] hover:border-amber-400/40 transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-mono uppercase tracking-wider text-amber-300">
                        Questions Solved
                      </span>
                      <Trophy className="h-4 w-4 text-amber-300" />
                    </div>
                    <p className="text-4xl font-extrabold tracking-tight text-foreground">560</p>
                    <p className="text-xs text-muted mt-1">
                      Across DSA, competitive contests &amp; SQL challenges
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-surface-2/80 border border-white/[0.08] hover:border-emerald/40 transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-mono uppercase tracking-wider text-emerald-light">
                        Active Days
                      </span>
                      <Flame className="h-4 w-4 text-emerald-light" />
                    </div>
                    <p className="text-4xl font-extrabold tracking-tight text-foreground">280</p>
                    <p className="text-xs text-muted mt-1">
                      Consistent problem-solving streak across 6 judges
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-surface-2/80 border border-white/[0.08] hover:border-emerald/40 transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-mono uppercase tracking-wider text-emerald-light">
                        Active Days
                      </span>
                      <Flame className="h-4 w-4 text-emerald-light" />
                    </div>
                    <p className="text-4xl font-extrabold tracking-tight text-foreground">161</p>
                    <p className="text-xs text-muted mt-1">
                      Active software engineering &amp; commit days
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-surface-2/80 border border-white/[0.08] hover:border-accent/40 transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-mono uppercase tracking-wider text-accent-light">
                        Contributions
                      </span>
                      <Layers className="h-4 w-4 text-accent-light" />
                    </div>
                    <p className="text-4xl font-extrabold tracking-tight text-foreground">641</p>
                    <p className="text-xs text-muted mt-1">
                      Verified commits, PRs &amp; repository builds
                    </p>
                  </div>
                </div>
              )}

              {/* Verified Platform Links */}
              <div className="space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-muted block">
                  {isProblemSolving
                    ? 'Verified Problem-Solving Platforms'
                    : 'Verified Development Profile'}
                </span>

                {isProblemSolving ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {platforms.map((platform) => (
                      <a
                        key={platform.name}
                        href={platform.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3 rounded-xl bg-surface-2/65 border border-white/[0.08] hover:border-accent/45 hover:bg-surface-2 transition-all flex items-center justify-between gap-2 group"
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-foreground block truncate">
                            {platform.name}
                          </span>
                          <span className="text-xs font-mono text-muted truncate block">
                            @{platform.handle}
                          </span>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-muted group-hover:text-accent-light flex-shrink-0 transition-colors" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-xl bg-surface-2/75 border border-white/[0.08] hover:border-accent/45 hover:bg-surface-2 transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-surface-3 border border-white/[0.1] flex items-center justify-center text-foreground">
                        <Github className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-base font-bold text-foreground block">
                          GitHub · AfsarAI
                        </span>
                        <span className="text-xs font-mono text-muted truncate block">
                          {githubUrl}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4.5 w-4.5 text-muted group-hover:text-accent-light flex-shrink-0" />
                  </a>
                )}
              </div>

              {/* Track Hashtags */}
              <div className="flex flex-wrap gap-2 pt-1">
                {(isProblemSolving ? PROBLEM_SOLVING_TAGS : DEVELOPMENT_TAGS).map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-lg bg-surface-2/90 border border-white/[0.08] text-xs sm:text-[13px] font-mono text-foreground/85"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Right Codolio Verified Card Visual Snapshot */}
            <div className="lg:col-span-5 flex justify-center">
              <a
                href={codolioCardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative w-full max-w-[260px] sm:max-w-[285px] rounded-2xl p-2 bg-gradient-to-br from-white/[0.12] via-white/[0.04] to-accent/25 border border-white/[0.1] shadow-2xl hover:border-accent/50 transition-all"
                title="Open official Codolio Card"
              >
                <div className="relative aspect-[594/1024] w-full overflow-hidden rounded-xl bg-[#090a0f]">
                  <Image
                    src={
                      isProblemSolving
                        ? '/images/codolio-problem-solving-card.png'
                        : '/images/codolio-dev-card.png'
                    }
                    alt={
                      isProblemSolving
                        ? 'Codolio Problem Solving Card — Mohd Afsar (@afsarai)'
                        : 'Codolio Development Card — Mohd Afsar (@afsarai)'
                    }
                    width={594}
                    height={1024}
                    sizes="(max-width: 640px) 260px, 285px"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="mt-2.5 px-1.5 pb-1 flex items-center justify-between text-xs font-mono text-muted group-hover:text-foreground transition-colors">
                  <span>
                    {isProblemSolving ? 'Problem Solving Card' : 'Development Card'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-accent-light">
                    <span>@afsarai</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </a>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
