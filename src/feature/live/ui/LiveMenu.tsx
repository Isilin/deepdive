import { Menu } from '@base-ui/react/menu';
import { useState } from 'react';

import { useResetDive, type FollowedDive } from '../services/live.api';
import { BriefingDialog } from './BriefingDialog';
import { CloseDialog } from './CloseButton';
import { ObserversDialog } from './ObserversDialog';
import { StartDialog } from './StartDialog';
import { TeamDialog } from './TeamDialog';

import {
  buttonClass,
  ConfirmDialog,
  MenuDangerItem,
  menuItemClass,
  MenuPopup,
  UpDownIcon,
} from '@/ui';

/** What those who run the dive can still change once it has started. */
export const LiveMenu = ({
  live,
  isLost,
  hasClose,
}: {
  live: FollowedDive;
  isLost: boolean;
  /** Closing has no button of its own beside it. */
  hasClose: boolean;
}) => {
  const { id } = live;
  const reset = useResetDive(id);
  const [asking, setAsking] = useState<
    'close' | 'team' | 'observers' | 'start' | 'briefing' | 'reset' | null
  >(null);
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
          {hasClose ? (
            <Menu.Item
              className={menuItemClass}
              onClick={() => setAsking('close')}
            >
              Clôturer la plongée
            </Menu.Item>
          ) : null}
          <Menu.Item
            className={menuItemClass}
            onClick={() => setAsking('team')}
          >
            Équipe et postes
          </Menu.Item>
          <Menu.Item
            className={menuItemClass}
            onClick={() => setAsking('observers')}
          >
            Observateurs et lien
          </Menu.Item>
          <Menu.Item
            className={menuItemClass}
            onClick={() => setAsking('start')}
          >
            Corriger l’heure de début
          </Menu.Item>
          <Menu.Item
            className={menuItemClass}
            onClick={() => setAsking('briefing')}
          >
            Modifier le briefing
          </Menu.Item>
          <MenuDangerItem
            onClick={() => {
              reset.reset();
              setAsking('reset');
            }}
          >
            Revenir à la préparation
          </MenuDangerItem>
        </MenuPopup>
      </Menu.Root>
      <CloseDialog
        id={id}
        objective={live.objective}
        open={asking === 'close'}
        onOpenChange={close}
      />
      <TeamDialog id={id} open={asking === 'team'} onOpenChange={close} />
      <ObserversDialog
        id={id}
        open={asking === 'observers'}
        onOpenChange={close}
      />
      <StartDialog live={live} open={asking === 'start'} onOpenChange={close} />
      <BriefingDialog
        id={id}
        open={asking === 'briefing'}
        onOpenChange={close}
      />
      <ConfirmDialog
        open={asking === 'reset'}
        onOpenChange={close}
        title="Revenir à la préparation ?"
        confirmLabel="Revenir à la préparation"
        isDestructive
        pendingLabel="Retour en préparation…"
        isPending={reset.isPending}
        error={reset.error?.message}
        onConfirm={() => reset.mutate()}
      >
        <p>
          Le direct s’arrête pour toute l’équipe. Le timer, les PV, les échanges
          et le journal sont perdus ; les corrections de l’équipe et des
          chargements restent.
        </p>
      </ConfirmDialog>
    </>
  );
};
