import { Note } from '../Text';
import { SheetLink } from './SheetLink';
import styles from './SidePanel.module.css';

/** The way to the words of the app, where a newcomer meets them. */
export const GlossaryNote = ({ className }: { className?: string }) => (
  <Note className={className}>
    Un mot vous échappe ?{' '}
    <SheetLink glossary className={styles.glossary}>
      Ouvrir le lexique
    </SheetLink>
  </Note>
);
