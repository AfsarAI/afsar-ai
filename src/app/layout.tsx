import type { Metadata } from 'next';
import './globals.css';
import { loadPortfolioManifest } from '@/lib/content/portfolio-data';

export async function generateMetadata(): Promise<Metadata> {
  const manifest = loadPortfolioManifest();
  const ownerName = manifest.owner.name || 'Mohd Afsar';
  const ownerShort = manifest.owner.shortName || 'Afsar';
  const projectKeywords = manifest.projects.flatMap((p) => [
    p.title.split(/\s+[—–]\s+/)[0].trim(),
    ...(p.tags || []).slice(0, 3),
  ]);
  const githubUrl =
    manifest.externalLinks.find((l) => l.platform === 'github')?.url ||
    'https://github.com/AfsarAI';

  const summaryOrg = [manifest.owner.university, manifest.owner.organization]
    .filter(Boolean)
    .join(' · ');

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: `${ownerName} — AI & Full Stack Engineer${manifest.owner.university ? ` | ${manifest.owner.university}` : ''}`,
    description: `AI-native portfolio for ${ownerName}.${summaryOrg ? ` ${summaryOrg}.` : ''} Explore ${manifest.stats.projectCount} engineered systems, research, and experience with ${ownerShort} AI.`,
    keywords: Array.from(
      new Set([
        ownerName,
        `${ownerShort} AI`,
        'Full Stack Engineer',
        'AI Engineer',
        ...projectKeywords,
      ])
    ).slice(0, 18),
    authors: [{ name: ownerName, url: githubUrl }],
    creator: ownerName,
    openGraph: {
      type: 'website',
      locale: 'en_US',
      url: '/',
      title: `${ownerName} — AI & Full Stack Engineer`,
      description: `Grounded AI-native interactive portfolio of ${ownerName}. Explore projects, research, and experience with AI assistance.`,
      siteName: `${ownerName} Portfolio`,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${ownerName} — AI & Full Stack Engineer`,
      description: `Grounded AI-native interactive portfolio of ${ownerName}. Explore projects, research, and experience with AI assistance.`,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const manifest = loadPortfolioManifest();
  const sameAs = manifest.externalLinks
    .filter((l) => l.url.startsWith('http://') || l.url.startsWith('https://'))
    .map((l) => l.url);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: manifest.owner.name,
    alternateName: manifest.owner.shortName,
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    jobTitle: 'AI & Full Stack Engineer',
    ...(manifest.owner.organization
      ? {
          worksFor: {
            '@type': 'Organization',
            name: manifest.owner.organization,
          },
        }
      : {}),
    ...(manifest.owner.university
      ? {
          alumniOf: {
            '@type': 'CollegeOrUniversity',
            name: manifest.owner.university,
          },
        }
      : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };

  return (
    <html lang="en" className="dark scroll-smooth" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-foreground antialiased selection:bg-accent/25 selection:text-accent-light"
      >
        {children}
      </body>
    </html>
  );
}
