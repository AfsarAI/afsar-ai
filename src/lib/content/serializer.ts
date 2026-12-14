import {
  BaseFrontmatter,
  BaseFrontmatterSchema,
  ParsedAchievementGroup,
  ParsedEducationEntry,
  ParsedExperienceEntry,
  ParsedExternalLink,
  ParsedPillar,
  ParsedSkillCategory,
  ProjectFrontmatter,
  ProjectFrontmatterSchema,
} from './schema';

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

function formatYamlValue(value: unknown): string {
  if (typeof value === 'boolean' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => JSON.stringify(String(item)));
    return `[${items.join(', ')}]`;
  }
  return JSON.stringify(String(value ?? ''));
}

export function serializeFrontmatterAndBody(
  frontmatter: Record<string, unknown>,
  body: string
): string {
  const cleanFrontmatter = stripUndefined(frontmatter);
  const yamlLines = Object.entries(cleanFrontmatter).map(
    ([key, val]) => `${key}: ${formatYamlValue(val)}`
  );
  const normalizedBody = body.replace(/\r\n/g, '\n').trim();
  return `---\n${yamlLines.join('\n')}\n---\n\n${normalizedBody}\n`;
}

/**
 * Browser-safe lightweight frontmatter splitter for live preview & raw-to-form sync.
 */
export function splitFrontmatterForPreview(raw: string): {
  frontmatter: Record<string, unknown> | null;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: null, body: normalized.trim() };
  }

  const yamlText = match[1];
  const body = match[2].trim();
  const parsed: Record<string, unknown> = {};

  for (const line of yamlText.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();
    if (!key) continue;
    if (rawVal === 'true') parsed[key] = true;
    else if (rawVal === 'false') parsed[key] = false;
    else if (/^-?\d+(\.\d+)?$/.test(rawVal)) parsed[key] = Number(rawVal);
    else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      try {
        parsed[key] = JSON.parse(rawVal);
      } catch {
        parsed[key] = rawVal
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
      }
    } else if (
      (rawVal.startsWith('"') && rawVal.endsWith('"')) ||
      (rawVal.startsWith("'") && rawVal.endsWith("'"))
    ) {
      parsed[key] = rawVal.slice(1, -1);
    } else {
      parsed[key] = rawVal;
    }
  }

  return { frontmatter: parsed, body };
}

export function validateAndSerializeDocument(
  categoryPath: string,
  rawFrontmatter: Record<string, unknown>,
  body: string
): { valid: true; markdown: string; frontmatter: BaseFrontmatter | ProjectFrontmatter } | { valid: false; errors: string[] } {
  const isProject = categoryPath.startsWith('content/projects/') || categoryPath.startsWith('projects/');
  const schema = isProject ? ProjectFrontmatterSchema : BaseFrontmatterSchema;
  const parsed = schema.safeParse(rawFrontmatter);

  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((iss) => `${iss.path.join('.') || 'frontmatter'}: ${iss.message}`),
    };
  }

  if (!body.trim()) {
    return {
      valid: false,
      errors: ['Markdown body cannot be empty'],
    };
  }

  return {
    valid: true,
    frontmatter: parsed.data,
    markdown: serializeFrontmatterAndBody(parsed.data as unknown as Record<string, unknown>, body),
  };
}

/**
 * Browser-safe validation for full raw Markdown (YAML frontmatter + body).
 * Mirrors server-side `validateMarkdownDocumentContent` without Node `fs`/`path`.
 */
export function validateRawMarkdownForPreview(
  filePath: string,
  rawMarkdown: string
):
  | { valid: true; frontmatter: Record<string, unknown>; body: string; markdown: string }
  | { valid: false; errors: string[] } {
  const split = splitFrontmatterForPreview(rawMarkdown);
  if (!split.frontmatter) {
    return {
      valid: false,
      errors: ['Missing valid YAML frontmatter block (--- ... ---)'],
    };
  }

  const isProject = filePath.startsWith('content/projects/') || filePath.startsWith('projects/');
  const check = validateAndSerializeDocument(filePath, split.frontmatter, split.body);
  if (!check.valid) {
    return check;
  }

  const filename = filePath.split('/').pop() || '';
  const expectedSlug = filename.replace(/\.md$/i, '');
  if (isProject && expectedSlug && check.frontmatter.id !== expectedSlug) {
    return {
      valid: false,
      errors: [
        `Project frontmatter id "${check.frontmatter.id}" must match filename "${expectedSlug}.md"`,
      ],
    };
  }

  return {
    valid: true,
    frontmatter: check.frontmatter as unknown as Record<string, unknown>,
    body: split.body,
    markdown: check.markdown,
  };
}

export function serializeAboutBody(input: {
  ownerName: string;
  bioParagraphs: string[];
  pillars: ParsedPillar[];
  philosophy?: string;
  extraSections?: Array<{ title: string; markdown: string }>;
}): string {
  const parts: string[] = [`# About ${input.ownerName || 'Mohd Afsar'}`];

  for (const para of input.bioParagraphs) {
    if (para.trim()) parts.push(para.trim());
  }

  if (input.pillars.length > 0) {
    parts.push('## Core Technical Focus');
    const lines = input.pillars
      .filter((p) => p.title.trim())
      .map((p) => `- **${p.title.trim()}**: ${p.description.trim()}`);
    parts.push(lines.join('\n'));
  }

  if (input.philosophy && input.philosophy.trim()) {
    parts.push('## Philosophy');
    parts.push(input.philosophy.trim());
  }

  if (input.extraSections) {
    for (const sec of input.extraSections) {
      if (sec.title.trim() && sec.markdown.trim()) {
        parts.push(`## ${sec.title.trim()}\n${sec.markdown.trim()}`);
      }
    }
  }

  return parts.join('\n\n');
}

export function serializeEducationBody(entries: ParsedEducationEntry[]): string {
  const parts: string[] = ['# Education'];

  for (const entry of entries) {
    if (!entry.institution.trim()) continue;
    const lines: string[] = [`## ${entry.institution.trim()}`];
    if (entry.degree.trim()) {
      lines.push(`- **Degree**: ${entry.degree.trim()}`);
    }
    if (entry.duration?.trim()) {
      lines.push(`- **Duration**: ${entry.duration.trim()}`);
    }
    if (entry.location?.trim()) {
      lines.push(`- **Location**: ${entry.location.trim()}`);
    }
    if (entry.gpa?.trim()) {
      const scale = entry.gpaScale?.trim() || '10.0';
      lines.push(`- **Cumulative GPA**: ${entry.gpa.trim()} / ${scale}`);
    }
    if (entry.focus?.trim()) {
      lines.push(`- **Focus**: ${entry.focus.trim()}`);
    }
    if (entry.coursework.length > 0) {
      lines.push('- **Relevant Coursework**:');
      for (const c of entry.coursework) {
        if (c.trim()) lines.push(`  - ${c.trim()}`);
      }
    }
    parts.push(lines.join('\n'));
  }

  return parts.join('\n\n');
}

export function serializeExperienceBody(entries: ParsedExperienceEntry[]): string {
  const parts: string[] = ['# Work Experience & Leadership'];

  for (const entry of entries) {
    if (!entry.title.trim()) continue;
    const lines: string[] = [`## ${entry.title.trim()}`];
    if (entry.organization.trim()) {
      lines.push(`- **Organization**: ${entry.organization.trim()}`);
    }
    if (entry.location?.trim()) {
      lines.push(`- **Location**: ${entry.location.trim()}`);
    }
    if (entry.duration?.trim()) {
      lines.push(`- **Duration**: ${entry.duration.trim()}`);
    }
    if (entry.badge?.trim() && !['Internship', 'Leadership', 'Experience'].includes(entry.badge.trim())) {
      lines.push(`- **Type**: ${entry.badge.trim()}`);
    }
    if (entry.technologies.length > 0) {
      lines.push(`- **Technologies**: ${entry.technologies.join(', ')}`);
    }
    if (entry.summary?.trim()) {
      lines.push(`- **Summary**: ${entry.summary.trim()}`);
    }
    if (entry.highlights.length > 0) {
      lines.push('- **Key Contributions**:');
      for (const h of entry.highlights) {
        if (h.trim()) lines.push(`  - ${h.trim()}`);
      }
    }
    parts.push(lines.join('\n'));
  }

  return parts.join('\n\n');
}

export function serializeSkillsBody(categories: ParsedSkillCategory[]): string {
  const parts: string[] = ['# Technical Skills'];

  for (const cat of categories) {
    if (!cat.title.trim()) continue;
    const lines: string[] = [`## ${cat.title.trim()}`];
    for (const item of cat.items) {
      if (!item.name.trim()) continue;
      if (item.detail?.trim()) {
        lines.push(`- **${item.name.trim()}**: ${item.detail.trim()}`);
      } else {
        lines.push(`- ${item.name.trim()}`);
      }
    }
    parts.push(lines.join('\n'));
  }

  return parts.join('\n\n');
}

export function serializeAchievementsBody(groups: ParsedAchievementGroup[]): string {
  const parts: string[] = ['# Achievements & Milestones'];

  for (const group of groups) {
    if (!group.title.trim()) continue;
    const lines: string[] = [`## ${group.title.trim()}`];
    for (const item of group.items) {
      if (!item.title.trim()) continue;
      if (item.detail?.trim()) {
        lines.push(`- **${item.title.trim()}**: ${item.detail.trim()}`);
      } else {
        lines.push(`- **${item.title.trim()}**:`);
      }
      for (const sub of item.subItems) {
        if (sub.trim()) lines.push(`  - ${sub.trim()}`);
      }
    }
    parts.push(lines.join('\n'));
  }

  return parts.join('\n\n');
}

export function serializeContactBody(input: {
  intro: string;
  emails: Array<{ label: string; address: string }>;
  phone?: string;
  githubUrl?: string;
  location?: string;
  availability?: string;
}): string {
  const lines: string[] = ['# Contact Information', ''];
  if (input.intro.trim()) {
    lines.push(input.intro.trim(), '');
  }

  for (const email of input.emails) {
    if (email.address.trim()) {
      const label = email.label.trim() || 'Email';
      lines.push(`- **${label}**: [${email.address.trim()}](mailto:${email.address.trim()})`);
    }
  }
  if (input.phone?.trim()) {
    lines.push(`- **Phone**: ${input.phone.trim()}`);
  }
  if (input.githubUrl?.trim()) {
    lines.push(`- **GitHub**: [${input.githubUrl.trim()}](${input.githubUrl.trim()})`);
  }
  if (input.location?.trim()) {
    lines.push(`- **Location**: ${input.location.trim()}`);
  }
  if (input.availability?.trim()) {
    lines.push(`- **Availability**: ${input.availability.trim()}`);
  }

  return lines.join('\n');
}

export function serializeLinksBody(input: {
  ownerName?: string;
  intro?: string;
  links: ParsedExternalLink[];
}): string {
  const lines: string[] = [
    '# Verified Links & Profiles',
    '',
    input.intro?.trim() ||
      `The following links represent the verified public channels and profiles for ${input.ownerName || 'Mohd Afsar'}:`,
    '',
  ];

  for (const link of input.links) {
    if (!link.url.trim()) continue;
    const label = link.label.trim() || link.platform;
    const noteSuffix = link.note?.trim() ? ` *(${link.note.trim()})*` : '';
    lines.push(`- **${label}**: [${link.url.trim()}](${link.url.trim()})${noteSuffix}`);
  }

  lines.push('- **Resume Download**: [/resume.pdf](/resume.pdf)');
  return lines.join('\n');
}
