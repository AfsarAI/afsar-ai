import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { BaseFrontmatterSchema, ProjectFrontmatterSchema } from '../src/lib/content/schema';
import { loadPortfolioData } from '../src/lib/content/portfolio-data';

function validateKnowledgeBase() {
  console.log('🔍 Validating canonical portfolio knowledge base...');
  const contentDir = path.join(process.cwd(), 'content');

  if (!fs.existsSync(contentDir)) {
    console.error(`❌ Content directory not found: ${contentDir}`);
    process.exit(1);
  }

  const seenIds = new Set<string>();
  let totalFiles = 0;
  let hasErrors = false;

  function walk(dir: string) {
    const files = fs.readdirSync(dir).sort();
    for (const file of files) {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isDirectory()) {
        walk(fullPath);
      } else if (file.endsWith('.md')) {
        totalFiles++;
        const relPath = path.relative(contentDir, fullPath).replace(/\\/g, '/');
        const slug = path.basename(file, '.md');
        const rawContent = fs.readFileSync(fullPath, 'utf8');

        try {
          const { data, content } = matter(rawContent);
          const isProject = relPath.startsWith('projects/');

          const schema = isProject ? ProjectFrontmatterSchema : BaseFrontmatterSchema;
          const validated = schema.parse(data);

          if (seenIds.has(validated.id)) {
            console.error(`❌ Duplicate ID found: "${validated.id}" in ${relPath}`);
            hasErrors = true;
          }
          seenIds.add(validated.id);

          if (isProject && validated.id !== slug) {
            console.error(
              `❌ Project ID mismatch in ${relPath}: frontmatter id "${validated.id}" must match filename "${slug}.md"`
            );
            hasErrors = true;
          }

          if (!content.trim()) {
            console.error(`❌ Empty markdown body in ${relPath}`);
            hasErrors = true;
          }

          console.log(`  ✓ Validated: ${relPath} (ID: ${validated.id})`);
        } catch (err) {
          console.error(`❌ Validation failed for ${relPath}:`, err);
          hasErrors = true;
        }
      }
    }
  }

  walk(contentDir);

  if (!hasErrors) {
    try {
      const portfolio = loadPortfolioData(contentDir);
      console.log(
        `  ✓ Manifest compiled: ${portfolio.manifest.projects.length} projects, ${portfolio.manifest.sections.length} sections, ${portfolio.manifest.externalLinks.length} external links.`
      );
    } catch (err) {
      console.error('❌ Portfolio manifest compilation failed:', err);
      hasErrors = true;
    }
  }

  if (hasErrors) {
    console.error('\n❌ Knowledge base validation FAILED with errors.');
    process.exit(1);
  }

  console.log(`\n✅ Knowledge base validation SUCCEEDED (${totalFiles} documents verified).`);
}

validateKnowledgeBase();
