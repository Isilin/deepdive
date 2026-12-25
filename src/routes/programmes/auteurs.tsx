import { createFileRoute } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { AuthorLinks } from '@/feature/program';
import { NotFoundPage, PageBody, PageHeader } from '@/ui';

const AuthorsPage = () => {
  const user = useAuthUser();
  if (user?.role !== 'admin') {
    return <NotFoundPage />;
  }
  return (
    <>
      <PageHeader
        title="Rattacher les auteurs"
        subtitle="Noms du catalogue libre qui n’ont pas encore de compte."
      />
      <PageBody>
        <AuthorLinks />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/programmes/auteurs')({
  component: AuthorsPage,
});
