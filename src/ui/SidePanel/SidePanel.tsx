import { Dialog } from '@base-ui/react/dialog';
import type { ReactNode } from 'react';

import { CloseIcon } from '../Icon';
import styles from './SidePanel.module.css';

import { useMediaQuery } from '@/utils/media';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A sheet beside the page, which stays in use: another line of a list
 * replaces the sheet. On a phone it covers the page. It starts under what the
 * page keeps in sight (`--sheet-top`): the clock and the alerts of a dive.
 */
export const SidePanel = ({ open, onClose, children }: SidePanelProps) => {
  const coversPage = useMediaQuery('(max-width: 760px)');
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      modal={coversPage}
      // On a phone, all that shows around it is what it must not hide.
      disablePointerDismissal={!coversPage}
    >
      <Dialog.Portal>
        <Dialog.Popup
          className={styles.panel}
          data-beside={!coversPage || undefined}
        >
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

interface SheetProps {
  title: string;
  /** One line of context under the title. */
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** What a side panel shows: its title, what can be done, then the rest. */
export const Sheet = ({ title, subtitle, actions, children }: SheetProps) => (
  <>
    <header className={styles.header}>
      <div className={styles.heading}>
        <Dialog.Title className={styles.title}>{title}</Dialog.Title>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <Dialog.Close className={styles.dismiss} aria-label="Fermer la fiche">
        <CloseIcon />
      </Dialog.Close>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
    <div className={styles.body}>{children}</div>
  </>
);
