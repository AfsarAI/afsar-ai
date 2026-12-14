import {
  ContentItem,
  ParsedAbout,
  ParsedAchievementEntry,
  ParsedAchievementGroup,
  ParsedAchievements,
  ParsedContact,
  ParsedEducation,
  ParsedEducationEntry,
  ParsedEmail,
  ParsedExperience,
  ParsedExperienceEntry,
  ParsedExternalLink,
  ParsedLinks,
  ParsedPillar,
  ParsedSkillCategory,
  ParsedSkillItem,
  ParsedSkills,
  isSafeHttpOrMailOrRelativeUrl,
} from './schema';

export interface MarkdownSectionBlock {
  heading: string;
  body: string;
}

/**
 * Splits markdown content into an intro block (under H1 or before first H2)
 * and ordered H2 sections (`## Heading`).
 */
export function splitH2Sections(markdown: string): {
  h1Title?: string;
  intro: string;
  sections: MarkdownSectionBlock[];
} {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let h1Title: string | undefined;
  const introLines: string[] = [];
  const sections: MarkdownSectionBlock[] = [];
  let currentHeading: string | null = null;
  let currentLines: string[] = [];

  for (const line of lines) {
    const h1Match = line.match(/^#\s+(.+)$/);
    if (h1Match && !currentHeading && !h1Title) {
      h1Title = h1Match[1].trim();
      continue;
    }

    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      if (currentHeading !== null) {
        sections.push({
          heading: currentHeading,
          body: currentLines.join('\n').trim(),
        });
      }
      currentHeading = h2Match[1].trim();
      currentLines = [];
      continue;
    }

    if (currentHeading === null) {
      introLines.push(line);
    } else {
      currentLines.push(line);
    }
  }

  if (currentHeading !== null) {
    sections.push({
      heading: currentHeading,
      body: currentLines.join('\n').trim(),
    });
  }

  return {
    h1Title,
    intro: introLines.join('\n').trim(),
    sections,
  };
}

interface ParsedBulletEntry {
  key?: string;
  value: string;
  subItems: string[];
}

/**
 * Parses top-level `- ...` items (supporting `- **Key**: Value` and indented `  - child` lists).
 */
function parseStructuredBullets(body: string): ParsedBulletEntry[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const entries: ParsedBulletEntry[] = [];
  let current: ParsedBulletEntry | null = null;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;

    // Nested bullet (`  - ...` or `    - ...` or `\t- ...`)
    const nestedMatch = rawLine.match(/^(?:\s{2,}|\t)[-*+]\s+(.+)$/);
    if (nestedMatch && current) {
      current.subItems.push(nestedMatch[1].trim());
      continue;
    }

    // Top-level bullet
    const topMatch = rawLine.match(/^[-*+]\s+(.+)$/);
    if (topMatch) {
      const content = topMatch[1].trim();
      const kvMatch = content.match(/^\*\*(.+?)\*\*\s*:\s*(.*)$/);
      if (kvMatch) {
        current = {
          key: kvMatch[1].trim(),
          value: kvMatch[2].trim(),
          subItems: [],
        };
      } else {
        current = {
          value: content,
          subItems: [],
        };
      }
      entries.push(current);
    }
  }

  return entries;
}

function stripInlineMarkdownFormatting(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function extractMarkdownLink(raw: string): { label: string; url: string; note?: string } | null {
  const linkMatch = raw.match(/\[([^\]]+)\]\(([^)]+)\)(.*)$/);
  if (linkMatch) {
    const rawNote = linkMatch[3]
      .replace(/^\s*\*\(([^)]+)\)\*\s*/, '$1')
      .replace(/^\s*\(([^)]+)\)\s*/, '$1')
      .trim();
    return {
      label: linkMatch[1].trim(),
      url: linkMatch[2].trim(),
      note: rawNote || undefined,
    };
  }
  const bareUrlMatch = raw.match(/(https?:\/\/[^\s]+|mailto:[^\s]+)/);
  if (bareUrlMatch) {
    return { label: bareUrlMatch[1], url: bareUrlMatch[1] };
  }
  return null;
}

function deriveHandleFromUrl(platform: string, url: string): string | undefined {
  try {
    if (url.startsWith('mailto:')) {
      return url.replace(/^mailto:/, '');
    }
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (platform === 'github' && parts[0]) return `@${parts[0]}`;
    if (platform === 'codolio' && parts.length >= 1) return `@${parts[parts.length - 1]}`;
    if (platform === 'linkedin' && parts.length >= 2) return `${parts[0]}/${parts[1]}`;
    if (platform === 'leetcode' && parts.length >= 1) return parts[parts.length - 1];
    if (parts.length > 0) return parts[parts.length - 1];
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function normalizePlatformSlug(label: string, url: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('github')) return 'github';
  if (lower.includes('codolio')) return 'codolio';
  if (lower.includes('linkedin')) return 'linkedin';
  if (lower.includes('leetcode')) return 'leetcode';
  if (lower.includes('primary') && lower.includes('email')) return 'email';
  if (lower === 'email' || (url.startsWith('mailto:') && !lower.includes('personal'))) return 'email';
  if (lower.includes('twitter') || lower === 'x') return 'twitter';
  if (lower.includes('resume')) return 'resume';

  return lower
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'link';
}

export function parseAboutContent(item: ContentItem | null): ParsedAbout {
  if (!item) {
    return {
      ownerName: 'Mohd Afsar',
      shortName: 'Afsar',
      headline: 'Building Systems at the Intersection of AI & Clean Software Design',
      tagline: 'Ask anything about my projects, engineering background, skills, or portfolio.',
      bioParagraphs: [],
      pillars: [],
      extraSections: [],
      rawItem: null,
    };
  }

  const { h1Title, intro, sections } = splitH2Sections(item.content);
  const bioParagraphs = intro
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Derive ownerName and shortName dynamically from frontmatter or content
  let ownerName = item.metadata.ownerName?.trim() || '';
  if (!ownerName && h1Title) {
    ownerName = h1Title.replace(/^About\s+/i, '').trim();
  }
  if (!ownerName) ownerName = 'Mohd Afsar';

  let shortName = item.metadata.shortName?.trim() || '';
  if (!shortName && bioParagraphs[0]) {
    const knownAsMatch = bioParagraphs[0].match(/commonly known as \*\*([^*]+)\*\*/i);
    if (knownAsMatch) shortName = knownAsMatch[1].trim();
  }
  if (!shortName) {
    const tokens = ownerName.split(/\s+/).filter(Boolean);
    shortName = tokens.length > 1 ? tokens[tokens.length - 1] : ownerName;
  }

  const headline =
    item.metadata.headline?.trim() ||
    'Building Systems at the Intersection of AI & Clean Software Design';

  const tagline =
    item.metadata.tagline?.trim() ||
    'Ask anything about my projects, engineering background, skills, or portfolio.';

  const pillars: ParsedPillar[] = [];
  let philosophy: string | undefined;
  const extraSections: Array<{ title: string; markdown: string }> = [];

  for (const sec of sections) {
    const lower = sec.heading.toLowerCase();
    if (lower.includes('focus') || lower.includes('pillar')) {
      const bullets = parseStructuredBullets(sec.body);
      for (const b of bullets) {
        if (b.key) {
          pillars.push({ title: b.key, description: stripInlineMarkdownFormatting(b.value) });
        } else if (b.value) {
          pillars.push({ title: b.value, description: '' });
        }
      }
    } else if (lower.includes('philosophy')) {
      philosophy = sec.body;
    } else {
      extraSections.push({ title: sec.heading, markdown: sec.body });
    }
  }

  return {
    ownerName,
    shortName,
    headline,
    tagline,
    bioParagraphs,
    pillars,
    philosophy,
    extraSections,
    rawItem: item,
  };
}

export function parseExperienceContent(item: ContentItem | null): ParsedExperience {
  if (!item) {
    return { title: 'Work & Leadership', entries: [], rawItem: null };
  }

  const { intro, sections } = splitH2Sections(item.content);
  const entries: ParsedExperienceEntry[] = sections.map((sec) => {
    const bullets = parseStructuredBullets(sec.body);
    let organization = '';
    let location: string | undefined;
    let duration: string | undefined;
    let technologies: string[] = [];
    let summary: string | undefined;
    let badge = '';
    const highlights: string[] = [];

    for (const b of bullets) {
      const k = (b.key || '').toLowerCase();
      if (k === 'organization' || k === 'company') {
        organization = b.value;
      } else if (k === 'location') {
        location = b.value;
      } else if (k === 'duration' || k === 'dates' || k === 'period') {
        duration = b.value;
      } else if (k === 'technologies' || k === 'tech stack' || k === 'tech') {
        technologies = b.value
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
      } else if (k === 'summary' || k === 'description') {
        summary = b.value;
      } else if (k === 'type' || k === 'badge') {
        badge = b.value;
      } else if (
        k.includes('contribution') ||
        k.includes('responsibilit') ||
        k.includes('highlight')
      ) {
        if (b.value) highlights.push(b.value);
        highlights.push(...b.subItems);
      } else if (!b.key && b.value) {
        highlights.push(b.value);
      }
    }

    if (!badge) {
      const lowerTitle = sec.heading.toLowerCase();
      if (lowerTitle.includes('intern')) badge = 'Internship';
      else if (lowerTitle.includes('leader') || lowerTitle.includes('mentor')) badge = 'Leadership';
      else badge = 'Experience';
    }

    return {
      title: sec.heading,
      badge,
      organization,
      location,
      duration,
      technologies,
      summary,
      highlights,
    };
  });

  return {
    title: item.metadata.title || 'Work & Leadership',
    intro: intro || undefined,
    entries,
    rawItem: item,
  };
}

export function parseEducationContent(item: ContentItem | null): ParsedEducation {
  if (!item) {
    return { title: 'Education & Foundations', entries: [], rawItem: null };
  }

  const { intro, sections } = splitH2Sections(item.content);
  const entries: ParsedEducationEntry[] = sections.map((sec) => {
    const bullets = parseStructuredBullets(sec.body);
    let degree = '';
    let duration: string | undefined;
    let location: string | undefined;
    let gpa: string | undefined;
    let gpaScale: string | undefined;
    let focus: string | undefined;
    let badge = '';
    const coursework: string[] = [];

    for (const b of bullets) {
      const k = (b.key || '').toLowerCase();
      if (k === 'degree' || k === 'program') {
        degree = b.value;
      } else if (k === 'duration' || k === 'dates') {
        duration = b.value;
      } else if (k === 'location') {
        location = b.value;
      } else if (k.includes('gpa') || k.includes('grade')) {
        const match = b.value.match(/([\d.]+)\s*(?:\/\s*([\d.]+))?/);
        if (match) {
          gpa = match[1];
          gpaScale = match[2] || '10.0';
        } else {
          gpa = b.value;
        }
      } else if (k.includes('coursework') || k.includes('courses')) {
        if (b.value) {
          coursework.push(...b.value.split(',').map((c) => c.trim()).filter(Boolean));
        }
        coursework.push(...b.subItems);
      } else if (k === 'focus' || k === 'summary') {
        focus = b.value;
      } else if (k === 'badge' || k === 'type') {
        badge = b.value;
      }
    }

    if (!badge) {
      const lowerDeg = `${sec.heading} ${degree}`.toLowerCase();
      if (lowerDeg.includes('bachelor') || lowerDeg.includes('master') || lowerDeg.includes('iit')) {
        badge = 'Higher Education';
      } else if (lowerDeg.includes('secondary') || lowerDeg.includes('school') || lowerDeg.includes('jnv')) {
        badge = 'Senior Secondary';
      } else {
        badge = 'Education';
      }
    }

    return {
      institution: sec.heading,
      badge,
      degree,
      duration,
      location,
      gpa,
      gpaScale,
      coursework,
      focus,
    };
  });

  return {
    title: item.metadata.title || 'Education & Foundations',
    intro: intro || undefined,
    entries,
    rawItem: item,
  };
}

export function parseSkillsContent(item: ContentItem | null): ParsedSkills {
  if (!item) {
    return { title: 'Technical Skills', categories: [], rawItem: null };
  }

  const { intro, sections } = splitH2Sections(item.content);
  const categories: ParsedSkillCategory[] = sections.map((sec) => {
    const bullets = parseStructuredBullets(sec.body);
    const items: ParsedSkillItem[] = bullets.map((b) => {
      if (b.key) {
        return { name: b.key, detail: b.value || undefined };
      }
      return { name: stripInlineMarkdownFormatting(b.value) };
    });
    return {
      title: sec.heading,
      items,
    };
  });

  return {
    title: item.metadata.title || 'Technical Skills',
    intro: intro || undefined,
    categories,
    rawItem: item,
  };
}

export function parseAchievementsContent(item: ContentItem | null): ParsedAchievements {
  if (!item) {
    return { title: 'Achievements & Milestones', groups: [], rawItem: null };
  }

  const { intro, sections } = splitH2Sections(item.content);
  const groups: ParsedAchievementGroup[] = sections.map((sec) => {
    const bullets = parseStructuredBullets(sec.body);
    const items: ParsedAchievementEntry[] = bullets.map((b) => ({
      title: b.key || stripInlineMarkdownFormatting(b.value),
      detail: b.key ? b.value || undefined : undefined,
      subItems: b.subItems,
    }));
    return {
      title: sec.heading,
      items,
    };
  });

  return {
    title: item.metadata.title || 'Achievements & Milestones',
    intro: intro || undefined,
    groups,
    rawItem: item,
  };
}

export function parseContactContent(item: ContentItem | null): ParsedContact {
  if (!item) {
    return {
      title: 'Contact Information',
      intro: '',
      emails: [],
      rawItem: null,
    };
  }

  const lines = item.content.replace(/\r\n/g, '\n').split('\n');
  const introLines: string[] = [];
  const emails: ParsedEmail[] = [];
  let phone: string | undefined;
  let whatsappUrl: string | undefined;
  let githubUrl: string | undefined;
  let location: string | undefined;
  let availability: string | undefined;

  const bullets = parseStructuredBullets(item.content);
  for (const line of lines) {
    if (!line.startsWith('#') && !line.trim().startsWith('-') && line.trim()) {
      introLines.push(line.trim());
    }
  }

  for (const b of bullets) {
    const label = b.key || '';
    const lower = label.toLowerCase();

    if (lower.includes('email')) {
      const link = extractMarkdownLink(b.value);
      const rawAddress = link ? link.url.replace(/^mailto:/i, '') : b.value.trim();
      if (rawAddress) {
        emails.push({
          label,
          address: rawAddress,
          primary: lower.includes('primary') || emails.length === 0,
        });
      }
    } else if (lower.includes('phone')) {
      phone = b.value.trim();
      const digits = phone.replace(/[^\d]/g, '');
      if (digits.length >= 10 && !whatsappUrl) {
        whatsappUrl = `https://wa.me/${digits}`;
      }
    } else if (lower.includes('whatsapp')) {
      const link = extractMarkdownLink(b.value);
      if (link && isSafeHttpOrMailOrRelativeUrl(link.url)) {
        whatsappUrl = link.url;
      } else {
        const digits = b.value.replace(/[^\d]/g, '');
        if (digits) whatsappUrl = `https://wa.me/${digits}`;
      }
    } else if (lower.includes('github')) {
      const link = extractMarkdownLink(b.value);
      if (link && isSafeHttpOrMailOrRelativeUrl(link.url)) {
        githubUrl = link.url;
      }
    } else if (lower.includes('location')) {
      location = b.value.trim();
    } else if (lower.includes('availability')) {
      availability = b.value.trim();
    }
  }

  return {
    title: item.metadata.title || 'Contact Information',
    intro: introLines.join(' '),
    emails,
    phone,
    whatsappUrl,
    githubUrl,
    location,
    availability,
    rawItem: item,
  };
}

export function parseLinksContent(item: ContentItem | null): ParsedLinks {
  if (!item) {
    return { title: 'Verified Links & Profiles', links: [], rawItem: null };
  }

  const lines = item.content.replace(/\r\n/g, '\n').split('\n');
  const introLines: string[] = [];
  for (const line of lines) {
    if (!line.startsWith('#') && !line.trim().startsWith('-') && line.trim()) {
      introLines.push(line.trim());
    }
  }

  const bullets = parseStructuredBullets(item.content);
  const links: ParsedExternalLink[] = [];
  const seenPlatforms = new Set<string>();

  for (const b of bullets) {
    const label = b.key || '';
    const extracted = extractMarkdownLink(b.value);
    if (!extracted) continue;
    if (!isSafeHttpOrMailOrRelativeUrl(extracted.url)) continue;

    let platform = normalizePlatformSlug(label, extracted.url);
    if (platform === 'resume' || extracted.url === '/resume.pdf') {
      continue;
    }

    // Ensure unique platform key (e.g. primary email = 'email', second email = 'personal-email')
    if (seenPlatforms.has(platform)) {
      platform = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      if (seenPlatforms.has(platform)) {
        platform = `${platform}-${links.length + 1}`;
      }
    }
    seenPlatforms.add(platform);

    links.push({
      platform,
      label: label || platform,
      url: extracted.url,
      handle: deriveHandleFromUrl(platform, extracted.url),
      note: extracted.note,
    });
  }

  return {
    title: item.metadata.title || 'Verified Links & Profiles',
    intro: introLines.join(' ') || undefined,
    links,
    rawItem: item,
  };
}
