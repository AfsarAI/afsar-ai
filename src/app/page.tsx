import { loadPortfolioData } from '@/lib/content/portfolio-data';
import { PortfolioClientView } from '@/components/portfolio/portfolio-client-view';

export const dynamic = 'force-static';

export default function HomePage() {
  const portfolio = loadPortfolioData();
  return <PortfolioClientView portfolio={portfolio} />;
}
