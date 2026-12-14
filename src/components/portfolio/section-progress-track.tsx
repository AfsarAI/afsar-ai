'use client';

import * as React from 'react';

export interface SectionTrackItem {
  id: string;
  label: string;
}

interface SectionProgressTrackProps {
  sections: SectionTrackItem[];
  activeSectionId: string;
  onSelectSection: (sectionId: string) => void;
}

export function SectionProgressTrack({
  sections,
  activeSectionId,
  onSelectSection,
}: SectionProgressTrackProps) {
  if (sections.length === 0) return null;

  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );
  const progressPct =
    sections.length > 1 ? Math.round((activeIndex / (sections.length - 1)) * 100) : 100;

  return (
    <nav
      aria-label="Portfolio section progress"
      className="hidden lg:flex fixed right-4 xl:right-6 top-1/2 -translate-y-1/2 z-20 flex-col select-none"
    >
      <div className="relative min-w-[195px] px-4 py-4 rounded-2xl bg-[#0b0d14]/90 backdrop-blur-xl border border-white/[0.09] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-white/[0.07]">
          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            On This Page
          </span>
          <span className="text-[11px] font-mono text-accent-light">
            {activeIndex + 1}/{sections.length}
          </span>
        </div>

        <div className="relative flex flex-col gap-1">
          {/* Vertical track rail aligned behind indicator dots */}
          <div
            aria-hidden="true"
            className="absolute right-[13px] top-3.5 bottom-3.5 w-[2px] rounded-full bg-white/[0.08] overflow-hidden"
          >
            <div
              className="w-full bg-gradient-to-b from-accent-light via-accent to-emerald-light transition-all duration-300 ease-out"
              style={{ height: `${progressPct}%` }}
            />
          </div>

          {sections.map((sec) => {
            const isActive = sec.id === activeSectionId;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelectSection(sec.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`group relative w-full flex items-center justify-between gap-3 py-1.5 pl-2.5 pr-2 rounded-xl text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                  isActive
                    ? 'bg-accent/12 text-foreground'
                    : 'text-muted hover:text-foreground hover:bg-white/[0.04]'
                }`}
              >
                <span
                  className={`text-sm transition-colors duration-200 truncate ${
                    isActive
                      ? 'font-semibold text-foreground'
                      : 'font-medium text-muted group-hover:text-foreground'
                  }`}
                >
                  {sec.label}
                </span>

                <span
                  className={`relative z-10 h-3 w-3 rounded-full border-2 flex-shrink-0 transition-all duration-200 ${
                    isActive
                      ? 'bg-accent-light border-accent-light scale-110 ring-4 ring-accent/25 shadow-[0_0_12px_rgba(129,140,248,0.8)]'
                      : 'bg-surface-2 border-white/25 group-hover:border-accent-light/70 group-hover:scale-105'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
