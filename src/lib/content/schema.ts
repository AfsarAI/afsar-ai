import { z } from 'zod';

export const SAFE_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,79}$/;

export function isSafeHttpOrMailOrRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export const SafeOptionalUrlSchema = z
  .string()
  .trim()
  .refine(isSafeHttpOrMailOrRelativeUrl, {
    message: 'Must be a valid http(s), mailto, or relative "/" URL',
  })
  .optional();

export const ContentCategorySchema = z.enum(['profile', 'project', 'links', 'resume']);

export const BaseFrontmatterSchema = z.object({
  id: z.string().min(1).regex(SAFE_SLUG_REGEX, 'ID must be lowercase alphanumeric with hyphens'),
  title: z.string().min(1),
  category: ContentCategorySchema,
  section: z.string().optional(),
  tags: z.array(z.string()).default([]),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
  ownerName: z.string().optional(),
  shortName: z.string().optional(),
  headline: z.string().optional(),
  tagline: z.string().optional(),
  order: z.number().int().optional(),
});

export const ProjectFrontmatterSchema = BaseFrontmatterSchema.extend({
  category: z.literal('project'),
  subtitle: z.string().optional(),
  featured: z.boolean().default(false),
  github: SafeOptionalUrlSchema,
  demo: SafeOptionalUrlSchema,
  video: SafeOptionalUrlSchema,
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  role: z.string().optional(),
});

export type ContentCategory = z.infer<typeof ContentCategorySchema>;
export type BaseFrontmatter = z.infer<typeof BaseFrontmatterSchema>;
export type ProjectFrontmatter = z.infer<typeof ProjectFrontmatterSchema>;

export interface ContentItem<T = BaseFrontmatter> {
  metadata: T;
  content: string;
  slug: string;
  filePath: string;
}

export type ProjectItem = ContentItem<ProjectFrontmatter>;

// ─── Structured Portfolio Domain Models ───────────────────────────────────────

export interface ParsedPillar {
  title: string;
  description: string;
}

export interface ParsedAbout {
  ownerName: string;
  shortName: string;
  headline: string;
  tagline: string;
  bioParagraphs: string[];
  pillars: ParsedPillar[];
  philosophy?: string;
  extraSections: Array<{ title: string; markdown: string }>;
  rawItem: ContentItem | null;
}

export interface ParsedExperienceEntry {
  title: string;
  badge: string;
  organization: string;
  location?: string;
  duration?: string;
  technologies: string[];
  summary?: string;
  highlights: string[];
}

export interface ParsedExperience {
  title: string;
  intro?: string;
  entries: ParsedExperienceEntry[];
  rawItem: ContentItem | null;
}

export interface ParsedEducationEntry {
  institution: string;
  badge: string;
  degree: string;
  duration?: string;
  location?: string;
  gpa?: string;
  gpaScale?: string;
  coursework: string[];
  focus?: string;
}

export interface ParsedEducation {
  title: string;
  intro?: string;
  entries: ParsedEducationEntry[];
  rawItem: ContentItem | null;
}

export interface ParsedSkillItem {
  name: string;
  detail?: string;
}

export interface ParsedSkillCategory {
  title: string;
  items: ParsedSkillItem[];
}

export interface ParsedSkills {
  title: string;
  intro?: string;
  categories: ParsedSkillCategory[];
  rawItem: ContentItem | null;
}

export interface ParsedAchievementEntry {
  title: string;
  detail?: string;
  subItems: string[];
}

export interface ParsedAchievementGroup {
  title: string;
  items: ParsedAchievementEntry[];
}

export interface ParsedAchievements {
  title: string;
  intro?: string;
  groups: ParsedAchievementGroup[];
  rawItem: ContentItem | null;
}

export interface ParsedEmail {
  label: string;
  address: string;
  primary?: boolean;
}

export interface ParsedContact {
  title: string;
  intro: string;
  emails: ParsedEmail[];
  phone?: string;
  whatsappUrl?: string;
  githubUrl?: string;
  location?: string;
  availability?: string;
  rawItem: ContentItem | null;
}

export interface ParsedExternalLink {
  platform: string;
  label: string;
  url: string;
  handle?: string;
  note?: string;
}

export interface ParsedLinks {
  title: string;
  intro?: string;
  links: ParsedExternalLink[];
  rawItem: ContentItem | null;
}

export interface ProjectSummary {
  id: string;
  title: string;
  subtitle?: string;
  role?: string;
  featured: boolean;
  tags: string[];
  github?: string;
  demo?: string;
  video?: string;
  startDate?: string;
  endDate?: string;
  updatedAt: string;
}

export interface SectionMeta {
  id: string;
  label: string;
  title: string;
  available: boolean;
}

export interface PortfolioManifest {
  generatedAt: string;
  owner: {
    name: string;
    shortName: string;
    headline: string;
    tagline: string;
    organization?: string;
    university?: string;
    degree?: string;
    cgpa?: string;
    location?: string;
    emails: ParsedEmail[];
    phone?: string;
    whatsappUrl?: string;
    availability?: string;
  };
  projects: ProjectSummary[];
  sections: SectionMeta[];
  externalLinks: ParsedExternalLink[];
  suggestedPrompts: string[];
  stats: {
    projectCount: number;
    featuredProjectCount: number;
    skillCount: number;
  };
}

export interface PortfolioData {
  about: ParsedAbout;
  experience: ParsedExperience;
  education: ParsedEducation;
  skills: ParsedSkills;
  achievements: ParsedAchievements;
  contact: ParsedContact;
  links: ParsedLinks;
  resume: ContentItem | null;
  projects: ProjectItem[];
  customProfileSections: ContentItem[];
  manifest: PortfolioManifest;
}
