import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';

import { diveQuery, Observers } from '@/feature/dive';
import { Modal, QueryState } from '@/ui';

interface ObserversDialogProps {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Someone may accept while it is open. */
const REFRESH = 3_000;

/** Who watches the dive, once it has started. */
export const ObserversDialog = ({
  id,
  open,
  onOpenChange,
}: ObserversDialogProps) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Modal>
      <Modal.Header>
        <Modal.Title>Observateurs et lien</Modal.Title>
      </Modal.Header>
      <Modal.Content>
        <Content id={id} />
      </Modal.Content>
    </Modal>
  </Dialog.Root>
);

const Content = ({ id }: { id: string }) => {
  const query = useQuery({ ...diveQuery(id), refetchInterval: REFRESH });
  return (
    <QueryState query={query} loading="Lecture des observateurs…">
      {(dive) => (dive ? <Observers dive={dive} /> : null)}
    </QueryState>
  );
};
