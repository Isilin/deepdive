import { useRef, useState, type ComponentProps } from 'react';

import { SelectInput } from './Field';
import styles from './Field.module.css';

interface ChoiceSelectProps extends Omit<
  ComponentProps<'select'>,
  'value' | 'defaultValue' | 'onChange' | 'multiple'
> {
  value: string;
  onChoose: (value: string) => void;
}

/** Keys that open the list instead of changing the value. */
const opens = ({ key, altKey }: { key: string; altKey: boolean }) =>
  key === ' ' || key === 'Enter' || key === 'F4' || altKey;

/**
 * A select that acts as soon as one chooses. Arrow keys go through values
 * nobody wants: those wait for Enter, or for the field to be left. Escape
 * gives them up.
 */
export const ChoiceSelect = ({
  value,
  onChoose,
  className,
  ...props
}: ChoiceSelectProps) => {
  /** Gone to with the arrows, not chosen yet. */
  const [aimed, setAimed] = useState<string | null>(null);
  const isBrowsing = useRef(false);
  const isAiming = aimed !== null && aimed !== value;

  const choose = (next: string) => {
    isBrowsing.current = false;
    setAimed(null);
    if (next !== value) {
      onChoose(next);
    }
  };

  return (
    <span className={[styles.choose, className].filter(Boolean).join(' ')}>
      <SelectInput
        {...props}
        value={aimed ?? value}
        onPointerDown={() => {
          isBrowsing.current = false;
        }}
        onKeyDown={(event) => {
          if (isAiming && (event.key === 'Enter' || event.key === 'Escape')) {
            event.preventDefault();
            // Not the dialog around it.
            event.stopPropagation();
            choose(event.key === 'Enter' ? aimed : value);
            return;
          }
          isBrowsing.current = !opens(event);
        }}
        onChange={({ target }) => {
          if (isBrowsing.current) {
            setAimed(target.value);
          } else {
            choose(target.value);
          }
        }}
        onBlur={({ target }) => {
          // The window went behind another one: the field is not left.
          if (isAiming && document.activeElement !== target) {
            choose(aimed);
          }
        }}
      />
      <output className={styles.toConfirm}>
        {isAiming ? 'Entrée pour valider' : null}
      </output>
    </span>
  );
};
