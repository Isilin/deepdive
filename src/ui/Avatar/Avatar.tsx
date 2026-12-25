import { useState } from 'react';

import styles from './Avatar.module.css';

interface AvatarProps {
  name: string;
  url: string | null;
  size?: 'sm' | 'md' | 'lg';
}

/** Portrait of a diver, or the first letter of their name. Decorative. */
export const Avatar = ({ name, url, size = 'sm' }: AvatarProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span className={styles.avatar} data-size={size} aria-hidden="true">
      {url && url !== failedUrl ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        (name.trim().at(0) ?? '').toUpperCase()
      )}
    </span>
  );
};
