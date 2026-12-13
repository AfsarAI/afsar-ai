import type { Metadata } from 'next';
import {
  getAllowedOwner,
  getServerAdminSession,
  isAdminAuthConfigured,
  isGitHubOAuthConfigured,
  isPassphraseAuthConfigured,
} from '@/lib/admin/auth';
import { AdminLoginView } from '@/components/admin/admin-login-view';
import { AdminStudioClient } from '@/components/admin/admin-studio-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Studio | Portfolio Management',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

interface AdminPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const session = await getServerAdminSession();
  const params = await searchParams;

  if (!session) {
    return (
      <AdminLoginView
        authConfigured={isAdminAuthConfigured()}
        passphraseEnabled={isPassphraseAuthConfigured()}
        oauthEnabled={isGitHubOAuthConfigured()}
        allowedOwner={getAllowedOwner()}
        initialError={params?.error || null}
      />
    );
  }

  return <AdminStudioClient owner={session.sub} method={session.method} />;
}
