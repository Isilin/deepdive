import { Link, useSearch } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { diverSheet, programSheet } from '@/utils/sheets';

type SheetLinkProps = {
  className?: string;
  children: ReactNode;
} & ({ program: string } | { diver: string });

/** Opens the sheet of a program or of a diver beside the page. */
export const SheetLink = ({
  className,
  children,
  ...target
}: SheetLinkProps) => {
  const open = useSearch({ strict: false });
  const sheet =
    'program' in target
      ? programSheet(target.program)
      : diverSheet(target.diver);
  const isOpen =
    open.programme === sheet.programme && open.plongeur === sheet.plongeur;
  return (
    <Link
      to="."
      search={(current) => ({ ...current, ...sheet })}
      resetScroll={false}
      className={className}
      aria-current={isOpen ? 'true' : undefined}
    >
      {children}
    </Link>
  );
};
