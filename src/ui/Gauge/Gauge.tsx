import styles from './Gauge.module.css';

interface GaugeProps {
  label: string;
  used: number;
  /** null: unknown, only what is used is said. */
  max: number | null;
  /** Says what is left too. */
  showLeft?: boolean;
  /** What the action under the pointer would take: outlined, not said. */
  aimed?: number;
}

/**
 * One cell per class, filled as they are taken. Going over is said and
 * shown, never prevented.
 */
export const Gauge = ({
  label,
  used,
  max,
  showLeft = false,
  aimed = 0,
}: GaugeProps) => {
  const over = max === null ? 0 : Math.max(0, used - max);
  return (
    <div className={styles.gauge}>
      <p className={styles.text}>
        <span>{label}</span>{' '}
        <b>
          {used}
          {max === null ? '' : ` sur ${max}`}
        </b>{' '}
        {over > 0 ? (
          <strong className={styles.over}>Dépassé de {over}</strong>
        ) : showLeft && max !== null ? (
          <span>Reste {max - used}</span>
        ) : null}
      </p>
      {max === null ? null : (
        <span className={styles.cells} aria-hidden="true">
          {Array.from({ length: Math.max(used + aimed, max) }, (_, index) => (
            <span
              key={index}
              data-state={
                index >= max ? 'over' : index < used ? 'used' : undefined
              }
              data-aimed={(index >= used && index < used + aimed) || undefined}
            />
          ))}
        </span>
      )}
    </div>
  );
};
