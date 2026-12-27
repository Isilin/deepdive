import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { diverQuery } from '@/feature/diver';
import { DiverEditor } from '@/feature/profile';
import { PageBody, PageHeader } from '@/ui';
import { withDe } from '@/utils/text';

const EditDiverPage = () => {
  const { dreadcastId } = Route.useParams();
  const { data: sheet } = useQuery(diverQuery(dreadcastId));
  const isOwn = useAuthUser()?.dreadcastId === dreadcastId;
  return (
    <>
      <PageHeader
        title={sheet ? `Fiche ${withDe(sheet.name)}` : 'Fiche'}
        subtitle={
          sheet?.access.edit
            ? 'Vos modifications sont signées et datées.'
            : undefined
        }
      />
      <PageBody>
        <DiverEditor
          key={dreadcastId}
          dreadcastId={dreadcastId}
          isOwn={isOwn}
        />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/$dreadcastId/modifier')({
  component: EditDiverPage,
});
