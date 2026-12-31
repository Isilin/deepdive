import { useId, type ComponentProps, type ReactNode, type Ref } from 'react';

import styles from './Field.module.css';

interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

interface FieldProps {
  label: string;
  /** What to type, or what the value does. */
  hint?: ReactNode;
  /** Problem and way out, under the control. */
  error?: string;
  /** Worth a second look; nothing is refused. */
  warning?: string;
  /** Said after the label: most fields of a form are required. */
  optional?: boolean;
  /** Receives what ties the control to its label, hint and error. */
  children: (control: ControlProps) => ReactNode;
}

export const Field = ({
  label,
  hint,
  error,
  warning,
  optional,
  children,
}: FieldProps) => {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const warningId = `${id}-warning`;
  const describedBy =
    [error && errorId, warning && warningId, hint && hintId]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {optional ? <span className={styles.optional}>facultatif</span> : null}
      </label>
      {children({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
      })}
      {error ? (
        <p className={styles.error} id={errorId}>
          {error}
        </p>
      ) : null}
      {warning ? (
        <p className={styles.warning} id={warningId}>
          {warning}
        </p>
      ) : null}
      {hint ? (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
};

const join = (...names: Array<string | undefined>) =>
  names.filter(Boolean).join(' ');

export const TextInput = ({ className, ...props }: ComponentProps<'input'>) => (
  <input
    type="text"
    autoComplete="off"
    className={join(styles.control, className)}
    {...props}
  />
);

export const TextArea = ({
  className,
  ...props
}: ComponentProps<'textarea'>) => (
  <textarea
    rows={4}
    className={join(styles.control, styles.area, className)}
    {...props}
  />
);

export const SelectInput = ({
  className,
  ...props
}: ComponentProps<'select'>) => (
  <select
    className={join(styles.control, styles.select, className)}
    {...props}
  />
);

interface CheckFieldProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: string;
  hint?: ReactNode;
}

/** A yes or no, its label on the right. */
export const CheckField = ({ label, hint, ...props }: CheckFieldProps) => {
  const id = useId();
  return (
    <div className={styles.check}>
      <input
        type="checkbox"
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...props}
      />
      <div>
        <label htmlFor={id}>{label}</label>
        {hint ? (
          <p className={styles.hint} id={`${id}-hint`}>
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
};

interface ChoiceGroupProps<T extends string> {
  legend: string;
  hint?: ReactNode;
  options: ReadonlyArray<{ value: T; label: string }>;
  selected: ReadonlyArray<T>;
  onToggle: (value: T) => void;
  /** One choice among several, or any number of them. */
  type?: 'radio' | 'checkbox';
}

/** Choices laid out in the open, when there are few of them. */
export const ChoiceGroup = <T extends string>({
  legend,
  hint,
  options,
  selected,
  onToggle,
  type = 'checkbox',
}: ChoiceGroupProps<T>) => {
  const name = useId();
  return (
    <fieldset className={styles.group}>
      <legend className={styles.label}>{legend}</legend>
      <div className={styles.choices}>
        {options.map(({ value, label }) => (
          <label key={value} className={styles.choice}>
            <input
              type={type}
              name={name}
              value={value}
              checked={selected.includes(value)}
              onChange={() => onToggle(value)}
            />
            {label}
          </label>
        ))}
      </div>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
    </fieldset>
  );
};

/** Fields one under the other, in a panel. */
export const Fields = ({
  ref,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) => (
  <div className={styles.fields} ref={ref}>
    {children}
  </div>
);

/** The same, for a `<form>` that is the stack itself. */
export const fieldsClass = styles.fields;

/** Fields side by side while there is room. */
export const FieldRow = ({ children }: { children: ReactNode }) => (
  <div className={styles.row}>{children}</div>
);

/** A form in one column, its actions at the end. */
export const FormActions = ({
  error,
  isUnsaved,
  children,
}: {
  /** What went wrong when sending. */
  error?: string | null;
  /**
   * Whether changes wait to be saved. For a form that looks like those that
   * save at once.
   */
  isUnsaved?: boolean;
  children: ReactNode;
}) => (
  <div className={styles.footer}>
    {error ? (
      <p className={styles.failure} role="alert">
        {error}
      </p>
    ) : null}
    {isUnsaved === undefined ? null : (
      <output className={styles.unsaved}>
        {isUnsaved ? 'Modifications non enregistrées' : null}
      </output>
    )}
    <div className={styles.actions}>{children}</div>
  </div>
);
