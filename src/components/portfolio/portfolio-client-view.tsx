'use client';

import * as React from 'react';
import { PortfolioData, ProjectItem } from '@/lib/content/schema';
import { Navbar, ViewMode } from './navbar';
import { ProjectsSection } from './projects-section';
import { AboutSection } from './about-section';
import { CodolioShowcase } from './codolio-showcase';
import { ExperienceSection } from './experience-section';
import { EducationSection } from './education-section';
import { SkillsSection } from './skills-section';
import { AchievementsSection } from './achievements-section';
import { ContactSection } from './contact-section';
import { Footer } from './footer';
import { ProjectModal } from './project-modal';
import { ScrollReveal } from './scroll-reveal';
import { SectionProgressTrack } from './section-progress-track';
import { ChatContainer } from '@/components/ai/chat-container';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Card } from '@/components/ui/card';
import { Sparkles, Compass, PanelLeft, PanelLeftClose } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getSessionMeta,
  getSidebarPreference,
  setSidebarPreference,
} from '@/lib/chat-storage';

interface PortfolioClientViewProps {
  portfolio: PortfolioData;
}

export function PortfolioClientView({ portfolio }: PortfolioClientViewProps) {
  const { manifest, projects } = portfolio;
  const ownerShort = manifest.owner.shortName || 'Afsar';

  const availableSections = React.useMemo(
    () => manifest.sections.filter((s) => s.available).map((s) => ({ id: s.id, label: s.label })),
    [manifest.sections]
  );

  const [viewMode, setViewMode] = React.useState<ViewMode>('ask');
  const [selectedProject, setSelectedProject] = React.useState<ProjectItem | null>(null);
  const [highlightedSection, setHighlightedSection] = React.useState<string | null>(null);
  const [forcedVisibleSections, setForcedVisibleSections] = React.useState<Record<string, boolean>>({});
  const [activeSectionId, setActiveSectionId] = React.useState<string>(
    availableSections[0]?.id || 'about'
  );
  const [actionNotification, setActionNotification] = React.useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  // Prevents intermediate smooth-scroll frames from overwriting the clicked/AI target
  const navLockRef = React.useRef<{ targetId: string; expiresAt: number } | null>(null);

  // Determine initial sidebar visibility on desktop
  React.useEffect(() => {
    const isDesktop = window.innerWidth >= 1024;
    if (!isDesktop) return;

    const pref = getSidebarPreference();
    if (pref !== null) {
      setSidebarOpen(pref);
      return;
    }

    const meta = getSessionMeta();
    if (meta && (meta.sessionCount > 0 || meta.messageCount > 0)) {
      setSidebarOpen(true);
    }
  }, []);

  // Unified single-source-of-truth Scroll-Spy for Navbar AND SectionProgressTrack
  React.useEffect(() => {
    if (viewMode !== 'explore' || availableSections.length === 0) return;

    let rafId: number | null = null;

    const releaseNavLockOnUserScroll = () => {
      navLockRef.current = null;
    };

    const updateActiveSection = () => {
      rafId = null;

      // Respect active programmatic smooth-scroll lock until settled
      const lock = navLockRef.current;
      if (lock && Date.now() < lock.expiresAt) {
        setActiveSectionId(lock.targetId);
        return;
      }
      navLockRef.current = null;

      // Trigger line below sticky navbar (top ~34% of viewport) so target sections
      // near the bottom of the page (like Achievements) don't fall behind by 1 step.
      const triggerLine = Math.min(340, Math.max(200, Math.round(window.innerHeight * 0.34)));
      let current = availableSections[0].id;

      for (const sec of availableSections) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerLine) {
          current = sec.id;
        }
      }

      // If scrolled to the very bottom of the page and final section is well inside view, activate it
      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - scrollBottom <= 20) {
        const lastSec = availableSections[availableSections.length - 1];
        const lastEl = document.getElementById(lastSec.id);
        if (lastEl && lastEl.getBoundingClientRect().top <= window.innerHeight * 0.58) {
          current = lastSec.id;
        }
      }

      setActiveSectionId(current);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', releaseNavLockOnUserScroll, { passive: true });
    window.addEventListener('touchstart', releaseNavLockOnUserScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', releaseNavLockOnUserScroll);
      window.removeEventListener('touchstart', releaseNavLockOnUserScroll);
    };
  }, [viewMode, availableSections]);

  const handleSetSidebarOpen = React.useCallback((open: boolean) => {
    setSidebarOpen(open);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSidebarPreference(open);
    }
  }, []);

  const handleToggleSidebar = React.useCallback(() => {
    handleSetSidebarOpen(!sidebarOpen);
  }, [sidebarOpen, handleSetSidebarOpen]);

  const showNotification = (text: string) => {
    setActionNotification(text);
    setTimeout(() => {
      setActionNotification(null);
    }, 3000);
  };

  const revealSectionImmediately = (sectionId: string) => {
    setForcedVisibleSections((prev) =>
      prev[sectionId] ? prev : { ...prev, [sectionId]: true }
    );
  };

  const handleSelectMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'explore') {
      navLockRef.current = null;
      setActiveSectionId(availableSections[0]?.id || 'about');
    }
  };

  const handleOpenProject = (projectId: string) => {
    setViewMode('explore');
    revealSectionImmediately('projects');
    setActiveSectionId('projects');
    navLockRef.current = { targetId: 'projects', expiresAt: Date.now() + 950 };

    const match = projects.find((p) => p.metadata.id === projectId) || null;
    if (match) {
      setSelectedProject(match);
    }

    showNotification(`✦ Opened Project Details`);
    setTimeout(() => {
      const el = document.getElementById('projects');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleNavigateSection = (sectionId: string) => {
    setViewMode('explore');
    revealSectionImmediately(sectionId);
    setActiveSectionId(sectionId);
    navLockRef.current = { targetId: sectionId, expiresAt: Date.now() + 950 };

    const formatted = sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
    showNotification(`✦ Navigated to ${formatted}`);

    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setHighlightedSection(sectionId);
        setTimeout(() => setHighlightedSection(null), 2400);
      }
    }, 100);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative selection:bg-accent/25 selection:text-accent-light">
      {/* Stable, Fixed-Position Sidebar Toggle (Ask AI mode only; zero jumping) */}
      {viewMode === 'ask' && (
        <button
          type="button"
          onClick={handleToggleSidebar}
          aria-label={sidebarOpen ? 'Collapse chat history sidebar' : 'Expand chat history sidebar'}
          title={sidebarOpen ? 'Hide chat history' : 'Show chat history'}
          className={`fixed top-[23px] left-4 z-[60] h-9 w-9 rounded-xl border flex items-center justify-center transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
            sidebarOpen
              ? 'bg-surface-2/90 border-white/[0.1] text-foreground hover:bg-surface-3'
              : 'bg-[#0e1118]/90 backdrop-blur-xl border-white/[0.08] text-muted hover:text-foreground hover:border-white/[0.16] shadow-lg shadow-black/40'
          }`}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeft className="h-4 w-4" />
          )}
        </button>
      )}

      {/* Top Navbar with Mode Selector & Unified Scroll-Spy */}
      <Navbar
        manifest={manifest}
        viewMode={viewMode}
        onSelectMode={handleSelectMode}
        onNavigateSection={handleNavigateSection}
        activeSectionId={activeSectionId}
        sidebarOpen={sidebarOpen}
      />

      {/* Action Notification Toast (e.g. "✦ Opened Projects") */}
      {actionNotification && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="px-4 py-2 rounded-full bg-surface-1 border border-accent/40 text-xs sm:text-sm font-medium text-accent-light shadow-2xl shadow-accent/15 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
            <span>{actionNotification}</span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 pt-24">
        {/* MODE 1: ASK AI (Kept mounted so mid-stream tool redirects never lose persistence) */}
        <div
          className={viewMode === 'ask' ? 'block animate-in fade-in duration-300' : 'hidden'}
          aria-hidden={viewMode !== 'ask'}
        >
          <ChatContainer
            manifest={manifest}
            isVisible={viewMode === 'ask'}
            sidebarOpen={sidebarOpen}
            onSetSidebarOpen={handleSetSidebarOpen}
            onOpenProject={handleOpenProject}
            onNavigateSection={handleNavigateSection}
            onSwitchToExplore={() => handleSelectMode('explore')}
          />
        </div>

        {/* MODE 2: EXPLORE PORTFOLIO (SECONDARY EXPERIENCE) */}
        {viewMode === 'explore' && (
          <div className="animate-in fade-in duration-300 max-w-6xl mx-auto px-4 sm:px-6 lg:pr-60 min-[1640px]:pr-6 pb-20">
            {/* Unified, enlarged desktop vertical section progress track */}
            <SectionProgressTrack
              sections={availableSections}
              activeSectionId={activeSectionId}
              onSelectSection={handleNavigateSection}
            />

            {/* Header banner explaining mode and offering quick return to AI */}
            <div className="mt-2 mb-4 p-4 sm:px-5 rounded-2xl bg-surface-1/90 border border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm text-muted text-center sm:text-left">
                <Compass className="h-4.5 w-4.5 text-accent-light flex-shrink-0" />
                <span>
                  Browsing <strong className="text-foreground">Explore Portfolio</strong>. Ask{' '}
                  {ownerShort} AI about any project or skill at any time.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setViewMode('ask');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="gap-1.5 text-xs sm:text-sm h-9 px-3.5 flex-shrink-0 border-white/[0.12]"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent-light" />
                <span>Return to AI Chat</span>
              </Button>
            </div>

            {/* 1. About Me / High-Impact Profile Hero (Lead Section — preserved intact) */}
            <ScrollReveal forceVisible>
              <AboutSection
                about={portfolio.about}
                manifest={manifest}
                achievements={portfolio.achievements}
                onOpenAskAI={() => {
                  setViewMode('ask');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                highlighted={highlightedSection === 'about'}
              />
            </ScrollReveal>

            {/* 2. Interactive Codolio Showcase (@afsarai) */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['codolio'] || highlightedSection === 'codolio'
              )}
            >
              <CodolioShowcase
                links={portfolio.links}
                highlighted={highlightedSection === 'codolio'}
              />
            </ScrollReveal>

            {/* 3. Featured Projects */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['projects'] || highlightedSection === 'projects'
              )}
            >
              <ProjectsSection
                projects={projects}
                onSelectProject={(proj) => setSelectedProject(proj)}
                highlighted={highlightedSection === 'projects'}
              />
            </ScrollReveal>

            {/* 4. Experience */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['experience'] || highlightedSection === 'experience'
              )}
            >
              <ExperienceSection
                experience={portfolio.experience}
                highlighted={highlightedSection === 'experience'}
              />
            </ScrollReveal>

            {/* 5. Education */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['education'] || highlightedSection === 'education'
              )}
            >
              <EducationSection
                education={portfolio.education}
                highlighted={highlightedSection === 'education'}
              />
            </ScrollReveal>

            {/* 6. Skills */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['skills'] || highlightedSection === 'skills'
              )}
            >
              <SkillsSection
                skills={portfolio.skills}
                highlighted={highlightedSection === 'skills'}
              />
            </ScrollReveal>

            {/* 7. Achievements */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['achievements'] || highlightedSection === 'achievements'
              )}
            >
              <AchievementsSection
                achievements={portfolio.achievements}
                highlighted={highlightedSection === 'achievements'}
              />
            </ScrollReveal>

            {/* Any custom profile sections added dynamically to content/profile/ */}
            {portfolio.customProfileSections.map((custom) => {
              const cid = custom.metadata.id;
              return (
                <ScrollReveal
                  key={cid}
                  forceVisible={Boolean(forcedVisibleSections[cid] || highlightedSection === cid)}
                >
                  <section
                    id={cid}
                    className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
                      highlightedSection === cid
                        ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]'
                        : ''
                    }`}
                  >
                    <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground mb-6">
                      {custom.metadata.title}
                    </h2>
                    <Card className="p-6 sm:p-8 border-white/[0.08]">
                      <MarkdownRenderer content={custom.content} size="base" />
                    </Card>
                  </section>
                </ScrollReveal>
              );
            })}

            {/* 8. Contact */}
            <ScrollReveal
              forceVisible={Boolean(
                forcedVisibleSections['contact'] || highlightedSection === 'contact'
              )}
            >
              <ContactSection
                contact={portfolio.contact}
                links={portfolio.links}
                ownerName={manifest.owner.name}
                highlighted={highlightedSection === 'contact'}
              />
            </ScrollReveal>

            {/* Footer */}
            <Footer ownerName={manifest.owner.name} />
          </div>
        )}
      </main>

      {/* Top-Level Project Deep-Dive Modal rendered cleanly outside any ScrollReveal transform */}
      <ProjectModal
        project={selectedProject}
        open={Boolean(selectedProject)}
        onOpenChange={(open) => {
          if (!open) setSelectedProject(null);
        }}
      />

      {/* Floating Mode Return Button when in Explore Mode */}
      {viewMode === 'explore' && (
        <div className="fixed bottom-6 right-6 z-40 animate-in fade-in zoom-in">
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={() => {
              setViewMode('ask');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="rounded-full shadow-2xl shadow-accent/25 gap-2 px-5 h-12"
          >
            <Sparkles className="h-4 w-4" />
            <span className="font-semibold text-sm">Ask {ownerShort} AI</span>
          </Button>
        </div>
      )}
    </div>
  );
}
