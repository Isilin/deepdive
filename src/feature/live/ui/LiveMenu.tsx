import { Dialog } from '@base-ui/react/dialog';
import { Menu } from '@base-ui/react/menu';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { useResetDive } from '../services/live.api';
import styles from './LiveMenu.module.css';

import { useAuthUser } from '@/feature/auth';
import { diveQuery, diverName, PlaceSelects } from '@/feature/dive';
import {
  buttonClass,
  ConfirmDialog,
  menuItemClass,
  MenuPopup,
  Modal,
  QueryState,
  UpDownIcon,
} from '@/ui';
import Routes from '@/utils/routes';

/** What those who run the dive can still change once it has started. */
export const LiveMenu = ({ id, isLost }: { id: string; isLost: boolean }) => {
  const reset = useResetDive(id);
  const [asking, setAsking] = useState<'places' | 'reset' | null>(null);
  const close = (open: boolean) => {
    if (!open) {
      setAsking(null);
    }
  };

  return (
    <>
      <Menu.Root>
        <Menu.Trigger className={buttonClass('secondary')} disabled={isLost}>
          Organiser
          <UpDownIcon width={16} height={16} />
        </Menu.Trigger>
        <MenuPopup>
          <Menu.Item
            className={menuItemClass}
            onClick={() => setAsking('places')}
          >
            Changer les postes
          </Menu.Item>
          <Menu.LinkItem
            className={menuItemClass}
            closeOnClick
            render={<Link to={Routes.editDive} params={{ id }} />}
          >
            Modifier le briefing
          </Menu.LinkItem>
          <Menu.Item
            className={menuItemClass}
            onClick={() => {
              reset.reset();
              setAsking('reset');
            }}
          >
            Remettre à zéro
          </Menu.Item>
        </MenuPopup>
      </Menu.Root>
      <Dialog.Root open={asking === 'places'} onOpenChange={close}>
        <Modal>
          <Modal.Header>
            <Modal.Title>Changer les postes</Modal.Title>
          </Modal.Header>
          <Modal.Content>
            <Places id={id} />
          </Modal.Content>
        </Modal>
      </Dialog.Root>
      <ConfirmDialog
        open={asking === 'reset'}
        onOpenChange={close}
        title="Remettre la plongée à zéro ?"
        confirmLabel="Remettre à zéro"
        pendingLabel="Remise à zéro…"
        isPending={reset.isPending}
        error={reset.error?.message}
        onConfirm={() => reset.mutate()}
      >
        <p>
          Elle revient en préparation pour toute l’équipe, avec les chargements
          d’avant le lancement. Le timer, les PV et le journal sont perdus.
        </p>
      </ConfirmDialog>
    </>
  );
};

const Places = ({ id }: { id: string }) => {
  const user = useAuthUser();
  const query = useQuery(diveQuery(id));
  return (
    <QueryState query={query} loading="Lecture de l’équipe…">
      {(dive) => (
        <>
          <p className={styles.hint}>
            Qui devient opérateur sort de la Matrice : ses programmes sont
            coupés.
          </p>
          <ul className={styles.members}>
            {dive?.members.map((member) => (
              <li key={member.dreadcastId}>
                <b>{diverName(member)}</b>
                <PlaceSelects
                  diveId={id}
                  dreadcastId={member.dreadcastId}
                  name={diverName(member)}
                  roles={member.roles}
                  isOwnHand={
                    member.dreadcastId === user?.dreadcastId &&
                    !dive.access.remove
                  }
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </QueryState>
  );
};
