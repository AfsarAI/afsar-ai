'use client';

import * as React from 'react';
import { ProjectItem } from '@/lib/content/schema';
import { ProjectCard } from './project-card';
import { ProjectModal } from './project-modal';
import { Layers, Search, X } from 'lucide-react';

interface ProjectsSectionProps {
  projects: ProjectItem[];
  activeProjectId?: string | null;
  onClearActiveProject?: () => void;
  onSelectProject?: (project: ProjectItem) => void;
  highlighted?: boolean;
  previewMode?: boolean;
}

export function ProjectsSection({
  projects,
  activeProjectId,
  onClearActiveProject,
  onSelectProject,
  highlighted = false,
  previewMode = false,
}: ProjectsSectionProps) {
  const [selectedProject, setSelectedProject] = React.useState<ProjectItem | null>(null);
  const [activeFilter, setActiveFilter] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // React to programmatic activeProjectId changes from AI tools (only when managing modal locally)
  React.useEffect(() => {
    if (onSelectProject) return;
    if (activeProjectId) {
      const match = projects.find((p) => p.metadata.id === activeProjectId);
      if (match) {
        setSelectedProject(match);
      }
    }
  }, [activeProjectId, projects, onSelectProject]);

  // Derive dynamic filter tabs from actual project metadata & tags
  const filterTabs = React.useMemo(() => {
    const tabs: Array<{ id: string; label: string }> = [
      { id: 'all', label: `All (${projects.length})` },
    ];
    if (projects.some((p) => p.metadata.featured) && projects.some((p) => !p.metadata.featured)) {
      tabs.push({
        id: 'featured',
        label: `Featured (${projects.filter((p) => p.metadata.featured).length})`,
      });
    }
    const tagCounts = new Map<string, number>();
    for (const p of projects) {
      for (const tag of p.metadata.tags || []) {
        const key = tag.trim().toLowerCase();
        if (key) tagCounts.set(key, (tagCounts.get(key) || 0) + 1);
      }
    }
    const topTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([tag]) => ({
        id: `tag:${tag}`,
        label: tag.replace(/\b\w/g, (c) => c.toUpperCase()),
      }));
    return [...tabs, ...topTags];
  }, [projects]);

  const filteredProjects = React.useMemo(() => {
    let list = projects;
    if (activeFilter === 'featured') {
      list = list.filter((p) => p.metadata.featured);
    } else if (activeFilter.startsWith('tag:')) {
      const targetTag = activeFilter.slice(4);
      list = list.filter((p) =>
        p.metadata.tags?.some((t) => t.trim().toLowerCase() === targetTag)
      );
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const haystack = [
          p.metadata.title,
          p.metadata.subtitle || '',
          p.metadata.role || '',
          ...(p.metadata.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    return list;
  }, [projects, activeFilter, searchQuery]);

  const handleCloseModal = (open: boolean) => {
    if (!open) {
      setSelectedProject(null);
      if (onClearActiveProject) onClearActiveProject();
    }
  };

  return (
    <section
      id={previewMode ? undefined : 'projects'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-8 gap-5">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-[0.14em]">
            <Layers className="h-4 w-4" />
            <span>Engineered Systems</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
            Featured Projects
          </h2>
          <p className="text-base sm:text-[17px] text-muted max-w-2xl leading-relaxed">
            Production and research implementations across on-device privacy-preserving AI agents, scientific neuroimaging tools, and full-stack platforms.
          </p>
        </div>

        {/* Category Filters & Scaling Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {projects.length >= 6 && (
            <div className="relative">
              <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by stack or title..."
                aria-label="Filter projects"
                className="h-10 w-full sm:w-52 pl-9 pr-8 rounded-xl bg-surface-1 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-accent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 p-1 bg-surface-1 border border-white/[0.08] rounded-xl overflow-x-auto no-scrollbar">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all ${
                  activeFilter === tab.id
                    ? 'bg-accent/15 text-foreground font-semibold border border-accent/35 shadow-sm'
                    : 'border border-transparent text-muted hover:text-foreground hover:bg-surface-2/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.metadata.id}
              project={project}
              onOpenDetails={(proj) => {
                if (onSelectProject) {
                  onSelectProject(proj);
                } else {
                  setSelectedProject(proj);
                }
              }}
            />
          ))}
        </div>
      ) : (
        <div className="p-10 rounded-2xl border border-white/[0.08] bg-surface-1/60 text-center space-y-3">
          <p className="text-base text-muted">No projects match the current filter.</p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setSearchQuery('');
            }}
            className="text-sm font-medium text-accent-light hover:underline"
          >
            Show all {projects.length} projects
          </button>
        </div>
      )}

      {/* Fallback local modal only when not lifted to top-level PortfolioClientView */}
      {!onSelectProject && (
        <ProjectModal
          project={selectedProject}
          open={Boolean(selectedProject)}
          onOpenChange={handleCloseModal}
        />
      )}
    </section>
  );
}
