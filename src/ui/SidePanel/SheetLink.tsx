import { Link, useSearch } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import {
  diverSheet,
  glossarySheet,
  hasSheet,
  programSheet,
  sheetsAfter,
} from '@/utils/sheets';

type SheetLinkProps = {
  className?: string;
  /** When it shows no text. */
  'aria-label'?: string;
  children: ReactNode;
} & ({ program: string } | { diver: string } | { glossary: true });

/** Opens the sheet of a program or a diver, or the glossary, beside the page. */
export const SheetLink = ({
  className,
  children,
  'aria-label': label,
  ...target
}: SheetLinkProps) => {
  const open = useSearch({ strict: false });
  const sheet =
    'program' in target
      ? programSheet(target.program)
      : 'diver' in target
        ? diverSheet(target.diver)
        : glossarySheet;
  const isOpen =
    open.programme === sheet.programme &&
    open.plongeur === sheet.plongeur &&
    open.lexique === sheet.lexique;
  return (
    <Link
      to="."
      search={(current) => ({ ...current, ...sheet })}
      state={(current) => ({
        ...current,
        sheets: sheetsAfter(current.sheets, hasSheet(open)),
      })}
      resetScroll={false}
      className={className}
      aria-label={label}
      aria-current={isOpen ? 'true' : undefined}
    >
      {children}
    </Link>
  );
};
