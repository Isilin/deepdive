import { describe, expect, it } from 'vite-plus/test';

import { parseSort, sortRows } from './sort';

it('reads a sort from the address', () => {
  const keys = ['nom', 'uba'] as const;
  expect(parseSort('nom', keys)).toBe('nom');
  expect(parseSort('-uba', keys)).toBe('-uba');
  for (const value of ['--uba', 'persona', '-', '', 3, null, undefined]) {
    expect(parseSort(value, keys)).toBeUndefined();
  }
});

describe('sortRows', () => {
  const rows = [
    { name: 'Zoé', uba: 90 },
    { name: 'Élan', uba: null },
    { name: 'éclat', uba: 300 },
    { name: 'Abysse', uba: 90 },
  ];
  const columns = {
    nom: (row: (typeof rows)[number]) => row.name,
    uba: (row: (typeof rows)[number]) => row.uba,
  };
  const names = (sort: 'nom' | '-nom' | 'uba' | '-uba') =>
    sortRows(rows, sort, columns).map(({ name }) => name);

  it('orders words as in French, numbers as numbers', () => {
    expect(names('nom')).toEqual(['Abysse', 'éclat', 'Élan', 'Zoé']);
    expect(names('-nom')).toEqual(['Zoé', 'Élan', 'éclat', 'Abysse']);
    expect(names('uba')).toEqual(['Zoé', 'Abysse', 'éclat', 'Élan']);
  });

  it('leaves the empty ones last, and the equal ones in their order', () => {
    expect(names('-uba')).toEqual(['éclat', 'Zoé', 'Abysse', 'Élan']);
    expect(rows[0]?.name).toBe('Zoé');
  });
});
