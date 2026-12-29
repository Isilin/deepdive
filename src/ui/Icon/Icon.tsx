import type { ComponentProps, PropsWithChildren } from 'react';

type IconProps = Omit<ComponentProps<'svg'>, 'children'>;

/** One family: 24px box, 1.75 stroke, round ends, colour of the text. */
const Icon = ({ children, ...props }: PropsWithChildren<IconProps>) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    {children}
  </svg>
);

/** Mark of the app: three chevrons going down, narrower with the depth. */
export const LogoMark = (props: IconProps) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 22 22"
    fill="none"
    stroke="var(--accent)"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    <path d="M3 4l8 5 8-5M5 11l6 4 6-4M8 17.5l3 2 3-2" />
  </svg>
);

/** Dives: down, to the bottom line. */
export const DiveIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3v12M7 10.5l5 5 5-5M5 20.5h14" />
  </Icon>
);

/** Saved teams: two people. */
export const CrewIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="9" cy="8" r="3.25" />
    <path d="M3 19.5c.6-3.4 2.8-5.25 6-5.25s5.4 1.85 6 5.25" />
    <path d="M15.75 5.1a3.25 3.25 0 010 5.8M17.5 14.7c1.9.700 3.1 2.3 3.5 4.8" />
  </Icon>
);

/** Programs: a chip. */
export const ProgramIcon = (props: IconProps) => (
  <Icon {...props}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
  </Icon>
);

/** Divers: an identity card. */
export const DiverIcon = (props: IconProps) => (
  <Icon {...props}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="8.75" cy="10.5" r="1.9" />
    <path d="M5.9 15.8c.4-1.5 1.4-2.3 2.85-2.3s2.45.8 2.85 2.3M14.5 10h3.5M14.5 14h3.5" />
  </Icon>
);

export const CloseIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const CheckIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const InfoIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 7.75v.01" />
  </Icon>
);

export const MinusIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 12h12" />
  </Icon>
);

export const PlusIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6 12h12M12 6v12" />
  </Icon>
);

/** Sorted from the smallest up; turned over for the other way. */
export const ArrowIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Icon>
);

/** Something opens from here, up or down. */
export const UpDownIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4" />
  </Icon>
);
