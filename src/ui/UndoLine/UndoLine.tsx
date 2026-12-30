import { useEffect, useRef, type ReactNode } from 'react';

import { TextButton } from '../Button';
import styles from './UndoLine.module.css';

/** Takes the place of what was pressed, for as long as it can be undone. */
export const UndoLine = ({
  onUndo,
  children,
}: {
  onUndo: () => void;
  children: ReactNode;
}) => {
  const undo = useRef<HTMLButtonElement>(null);
  // What was pressed took the focus away with it.
  useEffect(() => undo.current?.focus({ preventScroll: true }), []);
  return (
    <output className={styles.line}>
      {children}
      <TextButton ref={undo} onClick={onUndo}>
        Annuler
      </TextButton>
    </output>
  );
};
