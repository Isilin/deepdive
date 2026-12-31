import { Dialog } from '@base-ui/react/dialog';
import { useState, type ComponentProps, type PropsWithChildren } from 'react';

import { buttonClass } from '../Button';
import { CloseIcon } from '../Icon';
import styles from './Modal.module.css';

import { useKeyboardInset } from '@/utils/keyboard';
import { originOfLastPress } from '@/utils/press';

type ModalSize = 'sm' | 'md' | 'lg';

interface ModalProps {
  /**
   * Width for the content: sm for a confirmation, md for a form, lg for a
   * table or a list of builds.
   */
  size?: ModalSize;
  /** What takes the focus as it opens; the first button otherwise. */
  initialFocus?: ComponentProps<typeof Dialog.Popup>['initialFocus'];
}

/** Only while the dialog is open. */
const AboveKeyboard = () => {
  useKeyboardInset();
  return null;
};

/** Mounted as the dialog opens: it comes out of what was just pressed. */
const Popup = ({
  size,
  initialFocus,
  children,
}: PropsWithChildren<ModalProps>) => {
  const [transformOrigin] = useState(originOfLastPress);
  return (
    <Dialog.Popup
      className={styles.popup}
      data-size={size}
      initialFocus={initialFocus}
      style={{ transformOrigin }}
    >
      <AboveKeyboard />
      {children}
    </Dialog.Popup>
  );
};

export const Modal = ({
  size = 'md',
  initialFocus,
  children,
}: PropsWithChildren<ModalProps>) => {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className={styles.backdrop} />
      <Popup size={size} initialFocus={initialFocus}>
        {children}
      </Popup>
    </Dialog.Portal>
  );
};

interface CloseProps {
  /** "Annuler" next to an action, "Fermer" alone. */
  label?: string;
  disabled?: boolean;
}

/** Secondary button of the footer, next to the dialog's action. */
Modal.Close = ({ label = 'Annuler', disabled }: CloseProps) => (
  <Dialog.Close className={buttonClass('secondary')} disabled={disabled}>
    {label}
  </Dialog.Close>
);
Modal.Description = Dialog.Description;
Modal.Title = ({ children }: PropsWithChildren) => (
  <Dialog.Title className={styles.title}>{children}</Dialog.Title>
);
/** Title row, with the × that closes every dialog. */
Modal.Header = ({ children }: PropsWithChildren) => {
  return (
    <div className={styles.header}>
      {children}
      <Dialog.Close className={styles.dismiss} aria-label="Fermer">
        <CloseIcon />
      </Dialog.Close>
    </div>
  );
};
/** Only for actions: a dialog without any closes through its ×. */
Modal.Footer = ({ children }: PropsWithChildren) => {
  return <div className={styles.footer}>{children}</div>;
};
Modal.Content = ({ children }: PropsWithChildren) => {
  return <div className={styles.content}>{children}</div>;
};
