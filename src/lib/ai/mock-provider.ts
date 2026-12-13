import { AIProvider, ChatMessage, GenerateStreamOptions } from './provider-interface';
import { loadPortfolioData } from '../content/portfolio-data';
import { ProjectItem } from '../content/schema';

function matchProject(query: string, projects: ProjectItem[]): ProjectItem | undefined {
  const lower = query.toLowerCase();
  for (const proj of projects) {
    if (lower.includes(proj.metadata.id.toLowerCase())) {
      return proj;
    }
    const shortTitle = proj.metadata.title.split(/\s+[—–]\s+/)[0].trim().toLowerCase();
    if (shortTitle && lower.includes(shortTitle)) {
      return proj;
    }
    const tokens = shortTitle.split(/\s+/).filter((t) => t.length >= 4);
    if (tokens.some((t) => lower.includes(t))) {
      return proj;
    }
  }
  return undefined;
}

function summarizeMarkdownSection(content: string, maxChars = 420): string {
  const cleaned = content
    .replace(/^#\s+.*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (cleaned.length <= maxChars) return cleaned;
  return cleaned.slice(0, maxChars).trimEnd() + '…';
}

export class MockProvider implements AIProvider {
  public readonly name = 'mock';

  public async generateStream(
    messages: ChatMessage[],
    options?: GenerateStreamOptions
  ): Promise<ReadableStream<Uint8Array>> {
    const portfolio = loadPortfolioData();
    const { manifest } = portfolio;
    const ownerShort = manifest.owner.shortName || 'Afsar';
    const ownerName = manifest.owner.name || 'Mohd Afsar';

    const nonSystem = messages.filter((m) => m.role !== 'system');
    const lastUserMessage = [...nonSystem].reverse().find((m) => m.role === 'user')?.content || '';
    const rawQuery = lastUserMessage.toLowerCase();

    const priorHistoryText = nonSystem
      .slice(0, -1)
      .map((m) => m.content.toLowerCase())
      .join(' ');

    const hasExplicitProject = Boolean(matchProject(rawQuery, portfolio.projects));
    const isDeicticFollowup =
      /\b(it|its|that|this|that project|this project|more)\b/i.test(rawQuery) &&
      !hasExplicitProject;
    const query = isDeicticFollowup && priorHistoryText ? `${rawQuery} ${priorHistoryText}` : rawQuery;

    let responseText = '';
    let toolCall: { name: string; arguments: Record<string, unknown> } | undefined;

    const matchedProject = matchProject(query, portfolio.projects);
    const wantsOpen = /\b(open|show|details|view|go to|navigate to|scroll to|download)\b/i.test(rawQuery);

    // 1. Missing information / hallucination defense
    if (/\b(salary|password|crypto|startup|google|married|wife|age|car|net worth)\b/i.test(rawQuery)) {
      responseText = `I don't have that information in ${ownerShort}'s portfolio.`;
    }
    // 2. Resume tool
    else if (wantsOpen && /\bresume\b/i.test(rawQuery)) {
      toolCall = { name: 'openResume', arguments: {} };
      responseText = `I've opened ${ownerShort}'s verified resume PDF for you.`;
    }
    // 3. External link tools (dynamically matched from links.md)
    else if (
      wantsOpen &&
      manifest.externalLinks.some(
        (l) =>
          rawQuery.includes(l.platform) ||
          rawQuery.includes(l.label.toLowerCase()) ||
          (l.platform === 'github' && /\b(repo|repository)\b/i.test(rawQuery))
      )
    ) {
      const matchedLink =
        manifest.externalLinks.find(
          (l) =>
            rawQuery.includes(l.platform) ||
            rawQuery.includes(l.label.toLowerCase()) ||
            (l.platform === 'github' && /\b(repo|repository)\b/i.test(rawQuery))
        ) || manifest.externalLinks[0];
      if (matchedLink) {
        toolCall = { name: 'openExternalLink', arguments: { platform: matchedLink.platform } };
        responseText = `I've opened ${ownerShort}'s ${matchedLink.label} (${matchedLink.url}).`;
      }
    }
    // 4. Open project tool (dynamically matched from content/projects/*.md)
    else if (matchedProject && (rawQuery.includes('open') || rawQuery.includes('details') || rawQuery.includes('show'))) {
      toolCall = { name: 'openProject', arguments: { projectId: matchedProject.metadata.id } };
      responseText = `I've opened the **${matchedProject.metadata.title}** project modal for you.`;
    }
    // 5. Open section tool (dynamically matched from sections)
    else if (wantsOpen && /\b(project|projects)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'projects' } };
      responseText = `I've navigated to ${ownerShort}'s Projects section.`;
    } else if (wantsOpen && /\b(education|college|degree)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'education' } };
      responseText = "I've navigated to the Education section.";
    } else if (wantsOpen && /\b(experience|internship|work)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'experience' } };
      responseText = "I've navigated to the Work Experience section.";
    } else if (wantsOpen && /\b(skill|skills)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'skills' } };
      responseText = "I've navigated to the Technical Skills section.";
    } else if (wantsOpen && /\b(achievement|achievements|award|awards)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'achievements' } };
      responseText = "I've navigated to the Achievements section.";
    } else if (wantsOpen && /\b(contact|email|hire)\b/i.test(rawQuery)) {
      toolCall = { name: 'openSection', arguments: { section: 'contact' } };
      responseText = "I've navigated to the Contact section.";
    }
    // 6. Dynamic content-grounded responses
    else if (matchedProject && /(tech|stack|framework|backend|frontend|built with|use)/i.test(rawQuery)) {
      responseText = `**${matchedProject.metadata.title}** uses: ${matchedProject.metadata.tags.join(', ')}.\n\n${summarizeMarkdownSection(matchedProject.content, 360)}`;
    } else if (rawQuery.includes('who is') || rawQuery.includes('tell me about afsar') || rawQuery.includes('about himself') || rawQuery.includes('bio')) {
      const firstBio = portfolio.about.bioParagraphs[0] || `${ownerName} is an AI and software engineer.`;
      const gpaNote = manifest.owner.cgpa ? ` (CGPA: ${manifest.owner.cgpa})` : '';
      responseText = `${firstBio}${gpaNote}`;
    } else if (matchedProject) {
      responseText = `**${matchedProject.metadata.title}**${matchedProject.metadata.subtitle ? ` — ${matchedProject.metadata.subtitle}` : ''}\n\n${summarizeMarkdownSection(matchedProject.content)}`;
    } else if (query.includes('sgbc') || query.includes('brain centre') || query.includes('internship') || query.includes('experience')) {
      const primaryExp = portfolio.experience.entries[0];
      if (primaryExp) {
        responseText = `At **${primaryExp.organization}**, ${ownerShort} served as **${primaryExp.title}** (${primaryExp.duration || 'recent'}).\n\n${primaryExp.highlights.slice(0, 3).map((h) => `- ${h}`).join('\n')}`;
      } else {
        responseText = summarizeMarkdownSection(portfolio.experience.rawItem?.content || '');
      }
    } else if (query.includes('gpa') || query.includes('cgpa') || query.includes('grade')) {
      const primaryEdu = portfolio.education.entries[0];
      if (primaryEdu?.gpa) {
        responseText = `${ownerShort}'s cumulative GPA at ${primaryEdu.institution} is ${primaryEdu.gpa} / ${primaryEdu.gpaScale || '10.0'}.`;
      } else {
        responseText = `I don't have that information in ${ownerShort}'s portfolio.`;
      }
    } else if (query.includes('education') || query.includes('iit madras') || query.includes('study') || query.includes('college')) {
      const primaryEdu = portfolio.education.entries[0];
      if (primaryEdu) {
        responseText = `${ownerShort} is pursuing **${primaryEdu.degree}** at **${primaryEdu.institution}** (${primaryEdu.duration || ''})${primaryEdu.gpa ? ` with a **CGPA of ${primaryEdu.gpa}/${primaryEdu.gpaScale || '10.0'}**` : ''}. Coursework includes ${primaryEdu.coursework.join(', ')}.`;
      } else {
        responseText = summarizeMarkdownSection(portfolio.education.rawItem?.content || '');
      }
    } else if (query.includes('technology') || query.includes('tech stack') || query.includes('skills') || query.includes('programming language')) {
      const catLines = portfolio.skills.categories.map(
        (cat) => `- **${cat.title}**: ${cat.items.map((i) => i.name).join(', ')}`
      );
      responseText = `${ownerShort}'s technical toolkit includes:\n${catLines.join('\n')}`;
    } else if (query.includes('project')) {
      const projList = portfolio.projects
        .map((p) => `- **${p.metadata.title}**: ${p.metadata.subtitle || p.metadata.tags.join(', ')}`)
        .join('\n');
      responseText = `${ownerShort} has built ${portfolio.projects.length} featured systems:\n${projList}`;
    } else {
      const featuredNames = portfolio.projects
        .filter((p) => p.metadata.featured)
        .map((p) => p.metadata.title.split(/\s+[—–]\s+/)[0].trim())
        .join(', ');
      responseText = `${ownerName} is an AI and full-stack engineer${manifest.owner.university ? ` studying at ${manifest.owner.university}` : ''}. His projects include ${featuredNames || 'several full-stack and AI systems'}. Ask about his projects, experience, skills, education, or ask me to open any section!`;
    }

    const encoder = new TextEncoder();
    const words = responseText.split(' ');

    return new ReadableStream<Uint8Array>({
      async start(controller) {
        for (const word of words) {
          const payload = JSON.stringify({ type: 'text', content: word + ' ' });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
          await new Promise((r) => setTimeout(r, 12));
        }

        if (toolCall) {
          const toolPayload = JSON.stringify({ type: 'tool_call', toolCall });
          controller.enqueue(encoder.encode(`data: ${toolPayload}\n\n`));
        }

        if (options?.sources && options.sources.length > 0) {
          const sourcePayload = JSON.stringify({ type: 'sources', sources: options.sources });
          controller.enqueue(encoder.encode(`data: ${sourcePayload}\n\n`));
        }

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
        controller.close();
      },
    });
  }
}
