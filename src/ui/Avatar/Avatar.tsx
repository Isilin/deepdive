import { useState } from 'react';

import styles from './Avatar.module.css';

/** Portrait of a player in the game. Its address follows the case of the name. */
const playerAvatarUrl = (name: string) =>
  `https://www.dreadcast.net/images/avatars/${encodeURIComponent(name)}.png`;

interface AvatarProps {
  name: string;
  url: string | null;
  size?: 'sm' | 'md' | 'lg';
}

/** A portrait, or the first letter of the name. Decorative. */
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

/** Portrait of the player, by the name of their character. */
export const PlayerAvatar = (props: Omit<AvatarProps, 'url'>) => (
  <Avatar {...props} url={playerAvatarUrl(props.name)} />
);
