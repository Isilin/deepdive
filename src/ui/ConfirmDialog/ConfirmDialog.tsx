import { Dialog } from '@base-ui/react/dialog';
import { useRef, type FormEvent, type ReactNode } from 'react';

import { Button } from '../Button';
import { Modal } from '../Modal';
import { ErrorText } from '../Text';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen, and what cannot be undone. */
  children: ReactNode;
  /** What must be answered before confirming. */
  fields?: ReactNode;
  /**
   * It opens on its field, to be typed at once. Not when Enter would then end
   * something: a key held down would confirm it.
   */
  startsInField?: boolean;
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
  startsInField = false,
  isReady = true,
  confirmLabel,
  isDestructive = false,
  pendingLabel,
  cancelLabel,
  onConfirm,
  isPending = false,
  error,
}: ConfirmDialogProps) => {
  const form = useRef<HTMLFormElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A form may hold this dialog: it is not the one sent.
    event.stopPropagation();
    if (isReady && !isPending) {
      onConfirm();
    }
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Modal
        size="sm"
        initialFocus={(opened) =>
          // By thumb, the keyboard of the phone would hide the rest.
          startsInField && opened !== 'touch'
            ? (form.current?.querySelector<HTMLElement>('input') ?? true)
            : true
        }
      >
        <Modal.Header>
          <Modal.Title>{title}</Modal.Title>
        </Modal.Header>
        <form className={styles.form} noValidate ref={form} onSubmit={submit}>
          <Modal.Content>
            <Modal.Description render={<div className={styles.text} />}>
              {children}
            </Modal.Description>
            {fields ? <div className={styles.fields}>{fields}</div> : null}
            <ErrorText className={styles.error}>{error}</ErrorText>
          </Modal.Content>
          <Modal.Footer>
            <Modal.Close label={cancelLabel} disabled={isPending} />
            <Button
              type="submit"
              variant={isDestructive ? 'danger' : 'primary'}
              disabled={!isReady}
              isPending={isPending}
            >
              {isPending ? pendingLabel : confirmLabel}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </Dialog.Root>
  );
};
