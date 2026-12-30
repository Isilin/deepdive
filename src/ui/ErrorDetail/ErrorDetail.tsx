import { useState } from 'react';

import { Button } from '../Button';
import styles from './ErrorDetail.module.css';

/** What the browser says of a failure: folded, for whoever will fix it. */
export const ErrorDetail = ({ message }: { message: string }) => {
  const [said, setSaid] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setSaid('Détail copié.');
    } catch {
      setSaid('Copie refusée par le navigateur : sélectionnez le texte.');
    }
  };
  return (
    <details className={styles.detail}>
      <summary>Détail technique</summary>
      <p>{message}</p>
      <Button onClick={() => void copy()}>Copier le détail</Button>{' '}
      <output>{said}</output>
    </details>
  );
};
