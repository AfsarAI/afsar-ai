import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import {
  BaseFrontmatterSchema,
  ProjectFrontmatterSchema,
  ContentItem,
  ProjectItem,
} from './schema';

export function getDefaultContentDir(): string {
  return path.join(process.cwd(), 'content');
}

export function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  const files = fs.readdirSync(dirPath).sort();

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else if (file.endsWith('.md')) {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
}

export function loadContentItem(
  filePath: string,
  contentRoot: string = getDefaultContentDir()
): ContentItem {
  const fileContents = fs.readFileSync(filePath, 'utf8');
  const { data, content } = matter(fileContents);
  const relativePath = path.relative(contentRoot, filePath).replace(/\\/g, '/');
  const slug = path.basename(filePath, '.md');

  const validated = BaseFrontmatterSchema.parse(data);

  return {
    metadata: validated,
    content: content.trim(),
    slug,
    filePath: relativePath,
  };
}

export function loadAllContent(contentRoot: string = getDefaultContentDir()): ContentItem[] {
  const files = getAllFiles(contentRoot);
  return files.map((file) => loadContentItem(file, contentRoot));
}

export function loadProjects(contentRoot: string = getDefaultContentDir()): ProjectItem[] {
  const projectsDir = path.join(contentRoot, 'projects');
  const files = getAllFiles(projectsDir);

  const items = files.map((file) => {
    const fileContents = fs.readFileSync(file, 'utf8');
    const { data, content } = matter(fileContents);
    const relativePath = path.relative(contentRoot, file).replace(/\\/g, '/');
    const slug = path.basename(file, '.md');

    const validated = ProjectFrontmatterSchema.parse(data);

    return {
      metadata: validated,
      content: content.trim(),
      slug,
      filePath: relativePath,
    };
  });

  return items.sort((a, b) => {
    if (a.metadata.featured !== b.metadata.featured) {
      return a.metadata.featured ? -1 : 1;
    }
    const dateA = a.metadata.startDate || a.metadata.updatedAt || '';
    const dateB = b.metadata.startDate || b.metadata.updatedAt || '';
    if (dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    return a.metadata.title.localeCompare(b.metadata.title);
  });
}

export function loadProfileSection(
  id: string,
  contentRoot: string = getDefaultContentDir()
): ContentItem | null {
  const filePath = path.join(contentRoot, 'profile', `${id}.md`);
  if (!fs.existsSync(filePath)) return null;
  return loadContentItem(filePath, contentRoot);
}
