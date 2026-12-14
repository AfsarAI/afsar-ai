import fs from 'fs';
import path from 'path';
import {
  getAllFiles,
  getDefaultContentDir,
  loadContentItem,
  loadProfileSection,
  loadProjects,
} from './loader';
import {
  parseAboutContent,
  parseAchievementsContent,
  parseContactContent,
  parseEducationContent,
  parseExperienceContent,
  parseLinksContent,
  parseSkillsContent,
} from './parser';
import {
  ContentItem,
  PortfolioData,
  PortfolioManifest,
  SectionMeta,
} from './schema';

const CORE_PROFILE_IDS = new Set([
  'about',
  'experience',
  'education',
  'skills',
  'achievements',
  'contact',
]);

const SECTION_LABEL_OVERRIDES: Record<string, string> = {
  projects: 'Projects',
  about: 'About',
  codolio: 'Codolio',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  achievements: 'Achievements',
  contact: 'Contact',
};

function titleCase(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function buildSuggestedPrompts(
  shortName: string,
  projects: PortfolioManifest['projects']
): string[] {
  const topProject = projects.find((p) => p.featured) || projects[0];
  const prompts = [
    `Who is ${shortName}?`,
    'What projects has he built?',
    'What technologies does he use?',
  ];
  if (topProject) {
    const crispTitle = topProject.title.split(/\s+[—–]\s+/)[0].trim();
    prompts.push(`Tell me about ${crispTitle}`);
  }
  prompts.push('What is his education?');
  return prompts;
}

export function loadPortfolioData(contentRoot: string = getDefaultContentDir()): PortfolioData {
  const aboutItem = loadProfileSection('about', contentRoot);
  const experienceItem = loadProfileSection('experience', contentRoot);
  const educationItem = loadProfileSection('education', contentRoot);
  const skillsItem = loadProfileSection('skills', contentRoot);
  const achievementsItem = loadProfileSection('achievements', contentRoot);
  const contactItem = loadProfileSection('contact', contentRoot);

  const linksPath = path.join(contentRoot, 'links', 'links.md');
  const linksItem = fs.existsSync(linksPath) ? loadContentItem(linksPath, contentRoot) : null;

  const resumePath = path.join(contentRoot, 'resume', 'resume.md');
  const resumeItem = fs.existsSync(resumePath) ? loadContentItem(resumePath, contentRoot) : null;

  const projects = loadProjects(contentRoot);

  // Also detect any extra/custom profile files added dynamically
  const profileDir = path.join(contentRoot, 'profile');
  const customProfileSections: ContentItem[] = getAllFiles(profileDir)
    .map((filePath) => loadContentItem(filePath, contentRoot))
    .filter((item) => !CORE_PROFILE_IDS.has(item.metadata.id));

  const about = parseAboutContent(aboutItem);
  const experience = parseExperienceContent(experienceItem);
  const education = parseEducationContent(educationItem);
  const skills = parseSkillsContent(skillsItem);
  const achievements = parseAchievementsContent(achievementsItem);
  const contact = parseContactContent(contactItem);
  const links = parseLinksContent(linksItem);

  const projectSummaries: PortfolioManifest['projects'] = projects.map((p) => ({
    id: p.metadata.id,
    title: p.metadata.title,
    subtitle: p.metadata.subtitle,
    role: p.metadata.role,
    featured: Boolean(p.metadata.featured),
    tags: p.metadata.tags || [],
    github: p.metadata.github,
    demo: p.metadata.demo,
    video: p.metadata.video,
    startDate: p.metadata.startDate,
    endDate: p.metadata.endDate,
    updatedAt: p.metadata.updatedAt,
  }));

  const orderedSectionIds = [
    'about',
    'codolio',
    'projects',
    'experience',
    'education',
    'skills',
    'achievements',
    'contact',
    ...customProfileSections.map((s) => s.metadata.id),
  ];

  const sectionTitleMap: Record<string, string> = {
    about: about.rawItem?.metadata.title || 'About',
    codolio: 'Codolio Coding Profile',
    projects: 'Featured Projects',
    experience: experience.title,
    education: education.title,
    skills: skills.title,
    achievements: achievements.title,
    contact: contact.title,
  };
  for (const custom of customProfileSections) {
    sectionTitleMap[custom.metadata.id] = custom.metadata.title;
  }

  const sections: SectionMeta[] = orderedSectionIds.map((id) => ({
    id,
    label: SECTION_LABEL_OVERRIDES[id] || titleCase(id),
    title: sectionTitleMap[id] || titleCase(id),
    available:
      id === 'projects'
        ? projects.length > 0
        : id === 'codolio'
        ? links.links.some((l) => l.platform === 'codolio')
        : Boolean(
            id === 'about'
              ? aboutItem
              : id === 'experience'
              ? experienceItem
              : id === 'education'
              ? educationItem
              : id === 'skills'
              ? skillsItem
              : id === 'achievements'
              ? achievementsItem
              : id === 'contact'
              ? contactItem
              : true
          ),
  }));

  // Ensure links include primary email if links.md omitted mailto
  const externalLinks = [...links.links];
  if (!externalLinks.some((l) => l.platform === 'email') && contact.emails[0]?.address) {
    externalLinks.push({
      platform: 'email',
      label: 'Email',
      url: `mailto:${contact.emails[0].address}`,
      handle: contact.emails[0].address,
    });
  }

  const primaryExp = experience.entries[0];
  const primaryEdu = education.entries[0];
  const totalSkillCount = skills.categories.reduce((acc, c) => acc + c.items.length, 0);

  const manifest: PortfolioManifest = {
    generatedAt: new Date().toISOString(),
    owner: {
      name: about.ownerName,
      shortName: about.shortName,
      headline: about.headline,
      tagline: about.tagline,
      organization: primaryExp?.organization,
      university: primaryEdu?.institution,
      degree: primaryEdu?.degree,
      cgpa: primaryEdu?.gpa
        ? `${primaryEdu.gpa}${primaryEdu.gpaScale ? ` / ${primaryEdu.gpaScale}` : ''}`
        : undefined,
      location: contact.location,
      emails: contact.emails,
      phone: contact.phone,
      whatsappUrl: contact.whatsappUrl,
      availability: contact.availability,
    },
    projects: projectSummaries,
    sections,
    externalLinks,
    suggestedPrompts: buildSuggestedPrompts(about.shortName, projectSummaries),
    stats: {
      projectCount: projects.length,
      featuredProjectCount: projects.filter((p) => p.metadata.featured).length,
      skillCount: totalSkillCount,
    },
  };

  return {
    about,
    experience,
    education,
    skills,
    achievements,
    contact,
    links,
    resume: resumeItem,
    projects,
    customProfileSections,
    manifest,
  };
}

function getContentSignature(contentRoot: string): string {
  if (!fs.existsSync(contentRoot)) return 'missing';
  const files = getAllFiles(contentRoot);
  return files
    .map((f) => {
      const stat = fs.statSync(f);
      return `${f}:${stat.mtimeMs}:${stat.size}`;
    })
    .join('|');
}

let cachedSig = '';
let cachedManifest: PortfolioManifest | null = null;
let cachedRoot = '';

/**
 * Loads the canonical PortfolioManifest on the server, automatically refreshing
 * whenever any markdown file under `content/` changes on disk.
 * Falls back to `data/portfolio-manifest.json` if `content/` is unavailable.
 */
export function loadPortfolioManifest(
  contentRoot: string = getDefaultContentDir()
): PortfolioManifest {
  if (fs.existsSync(contentRoot)) {
    const sig = getContentSignature(contentRoot);
    if (cachedManifest && cachedRoot === contentRoot && cachedSig === sig) {
      return cachedManifest;
    }
    const data = loadPortfolioData(contentRoot);
    cachedSig = sig;
    cachedRoot = contentRoot;
    cachedManifest = data.manifest;
    return cachedManifest;
  }

  // Fallback to pre-generated build manifest if content dir isn't present
  const manifestPath = path.join(process.cwd(), 'data', 'portfolio-manifest.json');
  if (fs.existsSync(manifestPath)) {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as PortfolioManifest;
  }

  return loadPortfolioData(contentRoot).manifest;
}

export function clearPortfolioManifestCache(): void {
  cachedSig = '';
  cachedManifest = null;
  cachedRoot = '';
}
