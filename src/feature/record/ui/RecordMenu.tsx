import { Menu } from '@base-ui/react/menu';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { useDeleteDive, useDiveStep, type DiveDetail } from '@/feature/dive';
import {
  buttonClass,
  ConfirmDialog,
  MenuDangerItem,
  menuItemClass,
  MenuPopup,
  UpDownIcon,
} from '@/ui';
import Routes from '@/utils/routes';

/** What those who run the dive can still change once it is closed. */
export const RecordMenu = ({ dive }: { dive: DiveDetail }) => {
  const { id } = dive;
  const navigate = useNavigate();
  const step = useDiveStep(id);
  const remove = useDeleteDive(id);
  const [asking, setAsking] = useState<'reopen' | 'delete' | null>(null);
  const close = (open: boolean) => {
    if (!open) {
      setAsking(null);
    }
  };

  return (
    <>
      <Menu.Root>
        <Menu.Trigger className={buttonClass('secondary')}>
          Organiser
          <UpDownIcon width={16} height={16} />
        </Menu.Trigger>
        <MenuPopup>
          <Menu.LinkItem
            className={menuItemClass}
            closeOnClick
            render={<Link to={Routes.newDive} search={{ plongee: id }} />}
          >
            Préparer une plongée semblable
          </Menu.LinkItem>
          <Menu.LinkItem
            className={menuItemClass}
            closeOnClick
            render={<Link to={Routes.editDive} params={{ id }} />}
          >
            Modifier la plongée
          </Menu.LinkItem>
          <Menu.Item
            className={menuItemClass}
            onClick={() => {
              step.reset();
              setAsking('reopen');
            }}
          >
            Rouvrir la plongée
          </Menu.Item>
          {dive.access.remove ? (
            <MenuDangerItem
              onClick={() => {
                remove.reset();
                setAsking('delete');
              }}
            >
              Supprimer la plongée
            </MenuDangerItem>
          ) : null}
        </MenuPopup>
      </Menu.Root>
      <ConfirmDialog
        open={asking === 'reopen'}
        onOpenChange={close}
        title="Rouvrir la plongée ?"
        confirmLabel="Rouvrir"
        pendingLabel="Réouverture…"
        isPending={step.isPending}
        error={step.error?.message}
        onConfirm={() => step.mutate({ step: 'reopen' })}
      >
        <p>
          Le direct reprend pour toute l’équipe et le timer compte depuis le
          lancement, comme s’il ne s’était pas arrêté. Le compte rendu est gardé
          ; l’issue sera à redonner à la clôture.
          {dive.isShared
            ? ' Le lien de partage montre de nouveau le direct.'
            : null}
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={asking === 'delete'}
        onOpenChange={close}
        title={`Supprimer ${dive.name} ?`}
        confirmLabel="Supprimer"
        isDestructive
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => void navigate({ to: Routes.dives, replace: true }),
          })
        }
      >
        <p>
          Le compte rendu et le journal disparaissent pour toute l’équipe, et
          pour ceux qui ont le lien. Rien ne permet de les récupérer.
        </p>
      </ConfirmDialog>
    </>
  );
};
