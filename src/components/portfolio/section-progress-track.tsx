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
      className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-20 flex-col items-end gap-2 select-none"
    >
      <div className="relative flex flex-col items-end gap-1.5 px-2.5 py-3 rounded-2xl bg-[#0b0d14]/80 backdrop-blur-md border border-white/[0.07] shadow-2xl shadow-black/50">
        {/* Subtle vertical track rail */}
        <div
          aria-hidden="true"
          className="absolute right-[17px] top-5 bottom-5 w-[2px] rounded-full bg-white/[0.08] overflow-hidden"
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
              aria-current={isActive ? 'true' : undefined}
              className="group relative flex items-center gap-2.5 py-1 pl-2 pr-0.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              <span
                className={`text-[11px] font-mono tracking-wide transition-all duration-200 ${
                  isActive
                    ? 'text-foreground font-semibold opacity-100 translate-x-0'
                    : 'text-muted opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 2xl:opacity-75 2xl:translate-x-0'
                }`}
              >
                {sec.label}
              </span>
              <span
                className={`relative z-10 h-2.5 w-2.5 rounded-full border transition-all duration-200 ${
                  isActive
                    ? 'bg-accent-light border-accent-light scale-110 shadow-[0_0_10px_rgba(129,140,248,0.65)]'
                    : 'bg-surface-2 border-white/25 group-hover:border-accent-light/70 group-hover:scale-110'
                }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
