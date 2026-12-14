'use client';

import * as React from 'react';
import { Sparkles, Compass, FileText, Github, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PortfolioManifest } from '@/lib/content/schema';

export type ViewMode = 'ask' | 'explore';

interface NavbarProps {
  manifest: PortfolioManifest;
  viewMode: ViewMode;
  onSelectMode: (mode: ViewMode) => void;
  onNavigateSection?: (sectionId: string) => void;
  activeSectionId?: string;
  sidebarOpen?: boolean;
}

export function Navbar({
  manifest,
  viewMode,
  onSelectMode,
  onNavigateSection,
  activeSectionId,
  sidebarOpen = false,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  const ownerShort = manifest.owner.shortName || 'Afsar';
  const sectionLinks = manifest.sections
    .filter((s) => s.available)
    .map((s) => ({ label: s.label, href: s.id }));
  const githubLink =
    manifest.externalLinks.find((l) => l.platform === 'github')?.url ||
    'https://github.com/AfsarAI';

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSectionClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (viewMode !== 'explore') {
      onSelectMode('explore');
      setTimeout(() => {
        onNavigateSection?.(sectionId);
      }, 60);
    } else {
      onNavigateSection?.(sectionId);
    }
  };

  // Reserve clear top-left margin for the fixed sidebar toggle when in Ask AI mode,
  // and shift cleanly in lockstep with the desktop sidebar when expanded.
  const headerInsetClass =
    viewMode === 'ask'
      ? sidebarOpen
        ? 'pl-[3.75rem] lg:pl-[19.25rem] pr-4 sm:pr-6'
        : 'pl-[3.75rem] xl:pl-6 pr-4 sm:pr-6'
      : 'px-3 sm:px-6';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-30 pt-3.5 pb-2 transition-[padding] duration-300 ease-out ${headerInsetClass}`}
    >
      <nav
        aria-label="Primary navigation"
        className={`mx-auto ${
          viewMode === 'explore' ? 'max-w-[1400px]' : 'max-w-7xl'
        } rounded-2xl px-3.5 sm:px-5 py-2.5 transition-all duration-300 flex items-center justify-between gap-2 sm:gap-3 border ${
          scrolled
            ? 'bg-[#090a0f]/90 backdrop-blur-2xl border-white/[0.11] shadow-[0_18px_50px_-15px_rgba(0,0,0,0.85)]'
            : 'bg-[#090a0f]/75 backdrop-blur-xl border-white/[0.08] shadow-lg shadow-black/40'
        }`}
      >
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onSelectMode('ask');
          }}
          className="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded-xl pr-1 flex-shrink-0"
        >
          <div className="h-9 w-9 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center text-accent-light shadow-sm group-hover:scale-105 transition-transform flex-shrink-0">
            <Sparkles className="h-4 w-4 text-accent-light" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-sm sm:text-[15px] tracking-tight text-foreground flex items-center gap-1.5 whitespace-nowrap">
              {ownerShort} AI
              <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
            </span>
            <span
              className={`text-[11px] text-muted font-mono tracking-wider whitespace-nowrap ${
                viewMode === 'explore' ? 'hidden' : 'hidden sm:inline'
              }`}
            >
              Portfolio Assistant
            </span>
          </div>
        </button>

        {/* Center-Left: Mode Switcher */}
        <div className="flex items-center p-1 bg-surface-2/85 rounded-xl border border-white/[0.08] flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSelectMode('ask');
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all ${
              viewMode === 'ask'
                ? 'bg-surface-3 text-foreground font-semibold shadow-sm border border-white/[0.1]'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-accent-light flex-shrink-0" />
            <span>Ask AI</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onSelectMode('explore');
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all ${
              viewMode === 'explore'
                ? 'bg-surface-3 text-foreground font-semibold shadow-sm border border-white/[0.1]'
                : 'text-muted hover:text-foreground'
            }`}
          >
            <Compass
              className={`h-3.5 w-3.5 flex-shrink-0 ${
                viewMode === 'explore' ? 'text-accent-light' : 'text-muted'
              }`}
            />
            <span className={viewMode === 'explore' ? 'hidden xl:inline' : 'hidden sm:inline'}>
              Explore Portfolio
            </span>
            <span className={viewMode === 'explore' ? 'xl:hidden' : 'sm:hidden'}>
              Explore
            </span>
          </button>
        </div>

        {/* Center-Right: Desktop Section Links (Explore Mode) */}
        {viewMode === 'explore' && (
          <div className="hidden lg:flex flex-1 justify-center items-center gap-0.5 xl:gap-1 min-w-0 overflow-x-auto no-scrollbar">
            {sectionLinks.map((link) => {
              const isActive = activeSectionId === link.href;
              return (
                <button
                  key={link.href}
                  type="button"
                  onClick={() => handleSectionClick(link.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`px-2 xl:px-2.5 py-1.5 rounded-lg text-[12px] xl:text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-all border ${
                    isActive
                      ? 'bg-accent/15 text-foreground font-semibold border-accent/35 shadow-sm shadow-accent/10'
                      : 'border-transparent text-muted hover:text-foreground hover:bg-white/[0.05]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Right Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <a
            href={githubLink}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex flex-shrink-0"
            title={`${ownerShort} GitHub`}
            aria-label={`${ownerShort} GitHub`}
          >
            <Button
              variant="ghost"
              size="sm"
              className="h-9 px-2.5 text-muted hover:text-foreground border border-transparent hover:border-white/[0.08]"
            >
              <Github className="h-4 w-4" />
            </Button>
          </a>

          <a
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex flex-shrink-0"
          >
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3.5 text-xs sm:text-[13px] gap-1.5 whitespace-nowrap border-white/[0.12] hover:border-accent/45"
            >
              <FileText className="h-3.5 w-3.5 text-accent-light flex-shrink-0" />
              <span>Resume</span>
            </Button>
          </a>

          {/* Mobile / Tablet Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-xl text-muted hover:text-foreground hover:bg-surface-2 transition-colors border border-transparent hover:border-white/[0.08]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden mt-2 mx-auto max-w-7xl rounded-2xl bg-[#090a0f]/95 backdrop-blur-2xl border border-white/[0.1] p-4 shadow-2xl shadow-black/80 space-y-3.5 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
            <span className="text-xs font-mono text-muted uppercase tracking-wider">Navigation</span>
            <span className="text-xs text-accent-light font-medium">
              Mode: {viewMode === 'ask' ? 'Ask AI' : 'Explore Portfolio'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSelectMode('ask');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl text-sm font-medium border transition-colors ${
                viewMode === 'ask'
                  ? 'bg-accent/15 border-accent/40 text-foreground font-semibold'
                  : 'bg-surface-2 border-border text-muted hover:text-foreground'
              }`}
            >
              <Sparkles className="h-4 w-4 text-accent-light" />
              <span>Ask {ownerShort} AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectMode('explore');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl text-sm font-medium border transition-colors ${
                viewMode === 'explore'
                  ? 'bg-accent/15 border-accent/40 text-foreground font-semibold'
                  : 'bg-surface-2 border-border text-muted hover:text-foreground'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Explore Portfolio</span>
            </button>
          </div>

          {viewMode === 'explore' && (
            <div className="pt-2.5 border-t border-white/[0.08] space-y-2">
              <span className="text-xs text-muted px-1 font-mono uppercase tracking-wider block">
                Portfolio Sections
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {sectionLinks.map((link) => {
                  const isActive = activeSectionId === link.href;
                  return (
                    <button
                      key={link.href}
                      type="button"
                      onClick={() => handleSectionClick(link.href)}
                      className={`text-left px-3 py-2.5 rounded-xl text-sm transition-colors border ${
                        isActive
                          ? 'bg-accent/15 border-accent/35 text-foreground font-semibold'
                          : 'border-transparent text-muted hover:text-foreground hover:bg-surface-2'
                      }`}
                    >
                      {link.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-sm">
            <a
              href="/resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-accent-light hover:underline font-medium"
            >
              <FileText className="h-4 w-4" />
              <span>View Resume PDF</span>
            </a>
            <a
              href={githubLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-muted hover:text-foreground"
            >
              <Github className="h-4 w-4" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
