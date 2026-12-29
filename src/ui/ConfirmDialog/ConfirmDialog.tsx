import { Dialog } from '@base-ui/react/dialog';
import type { ReactNode } from 'react';

import { Button } from '../Button';
import { Modal } from '../Modal';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, and what cannot be undone. */
  children: ReactNode;
  /** What must be answered before confirming. */
  fields?: ReactNode;
  /** false: the fields still lack an answer. */
  isReady?: boolean;
  confirmLabel: string;
  /** Something is lost for good: the button says so by its colour too. */
  isDestructive?: boolean;
  /** The confirm button while it works. */
  pendingLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  isPending?: boolean;
  error?: string | null;
}

/** Asks before an action that others will feel, or that is final. */
export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  children,
  fields,
  isReady = true,
  confirmLabel,
  isDestructive = false,
  pendingLabel,
  cancelLabel,
  onConfirm,
  isPending = false,
  error,
}: ConfirmDialogProps) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Modal size="sm">
      <Modal.Header>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Content>
        <Modal.Description render={<div className={styles.text} />}>
          {children}
        </Modal.Description>
        {fields ? <div className={styles.fields}>{fields}</div> : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </Modal.Content>
      <Modal.Footer>
        <Modal.Close label={cancelLabel} disabled={isPending} />
        <Button
          variant={isDestructive ? 'danger' : 'primary'}
          disabled={isPending || !isReady}
          onClick={onConfirm}
        >
          {isPending ? pendingLabel : confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  </Dialog.Root>
);
