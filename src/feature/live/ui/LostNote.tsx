import styles from './LostNote.module.css';

/** In a dialog, which hides the one of the screen. */
export const LostNote = ({ isLost }: { isLost: boolean }) => (
  <output className={styles.lost}>
    {isLost ? (
      <>
        <b>Connexion perdue.</b> Les commandes reviendront avec elle.
      </>
    ) : null}
  </output>
);
