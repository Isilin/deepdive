import { describe, expect, it } from 'vite-plus/test';

import {
  checkProgramDraft,
  toProgramDraft,
  toSubmission,
} from './program.draft';
import {
  countFilters,
  filterPrograms,
  parseProgramFilters,
  programsInView,
  sortPrograms,
  type ProgramSort,
} from './program.filters';
import { formatClass, formatDate, nextVersionLabel } from './program.format';

import type { ProgramSummary } from '@server/feature/program/program.schema';

const program = (change: Partial<ProgramSummary>): ProgramSummary => ({
  id: 'x',
  name: 'Raven',
  type: 'Analyseur',
  visibility: 'libre',
  versionNumber: 1,
  versionLabel: 'V1',
  class: 2,
  classMin: null,
  classMax: null,
  variableCpu: false,
  scope: null,
  description: 'Un oiseau aux plumes sombres.',
  effect: 'Révèle un point faible.',
  validated: true,
  authors: [{ name: 'Hina Asano', dreadcastId: null }],
  relation: null,
  canEdit: false,
  ...change,
});

describe('format', () => {
  it('writes classes as the players do', () => {
    expect(formatClass(program({}))).toBe('II');
    expect(formatClass(program({ classMin: 1, classMax: 3 }))).toBe('I-III');
  });

  it('suggests the next version', () => {
    expect(['V1', 'V9', '2.0', 'bêta'].map(nextVersionLabel)).toEqual([
      'V2',
      'V10',
      '2.1',
      'bêta 2',
    ]);
  });

  it('reads the timestamps of the database', () => {
    expect(formatDate('2026-12-24 12:22:12.123+00')).toBe('24 décembre 2026');
    expect(formatDate('?')).toBe('');
  });
});

describe('filters', () => {
  it('keeps from the address only what exists', () => {
    expect(
      parseProgramFilters({
        vue: 'miens',
        type: 'Virus',
        classe: '3',
        portee: 'groupe',
        q: 2,
      }),
    ).toEqual({ vue: 'miens', classe: 3, portee: 'groupe', q: '2' });
    expect(parseProgramFilters({ classe: 99, vue: 'x', q: '' })).toEqual({});
  });

  it('narrows the catalogue', () => {
    const programs = [
      program({ id: 'raven' }),
      program({ id: 'blip', name: 'BLIP', type: 'Booster', class: 1 }),
      program({ id: 'mine', visibility: 'perso', relation: 'author' }),
    ];
    const ids = (list: ReadonlyArray<ProgramSummary>) =>
      list.map(({ id }) => id);
    expect(ids(programsInView(programs, {}))).toEqual(['raven', 'blip']);
    expect(ids(programsInView(programs, { vue: 'miens' }))).toEqual(['mine']);
    expect(ids(filterPrograms(programs, { classe: 1 }))).toEqual(['blip']);
    expect(ids(filterPrograms(programs, { q: 'asano oiseau' }))).toHaveLength(
      3,
    );
    expect(
      ids(filterPrograms(programs, { type: 'Booster', q: 'raven' })),
    ).toEqual([]);
  });

  it('counts those set beside the search', () => {
    expect(countFilters({ q: 'raven', vue: 'miens', tri: '-nom' })).toBe(0);
    expect(countFilters({ q: 'raven', type: 'Booster', classe: 1 })).toBe(2);
  });

  it('sorts by a column, then by name', () => {
    const programs = [
      program({ name: 'Raven' }),
      program({ name: 'Blip', class: 1, scope: 'soi' }),
      program({ name: 'Lame', authors: [] }),
    ];
    const names = (sort?: ProgramSort) =>
      sortPrograms(programs, sort).map(({ name }) => name);
    expect(names()).toEqual(['Blip', 'Lame', 'Raven']);
    expect(names('-classe')).toEqual(['Lame', 'Raven', 'Blip']);
    // Without a scope or an author: last.
    expect(names('portee')).toEqual(['Blip', 'Lame', 'Raven']);
    expect(names('-auteurs')).toEqual(['Blip', 'Raven', 'Lame']);
  });
});

describe('draft', () => {
  const valid = {
    ...toProgramDraft('create'),
    name: ' Raven ',
    type: 'Analyseur' as const,
  };

  it('gives what to send', () => {
    expect(checkProgramDraft(valid, 'create')).toEqual({});
    expect(toSubmission(valid, 'create')).toMatchObject({
      mode: 'create',
      payload: {
        name: 'Raven',
        visibility: 'perso',
        imageUrl: null,
        version: { label: 'V1', class: 1, classMin: null, scope: null },
      },
    });
  });

  it('names what is missing or wrong', () => {
    expect(
      Object.keys(
        checkProgramDraft(
          {
            ...valid,
            name: '',
            type: '',
            sourceUrl: 'exemple.fr',
            label: ' ',
            classMin: 3,
            classMax: 2,
          },
          'create',
        ),
      ),
    ).toEqual(['name', 'type', 'sourceUrl', 'label', 'classMax']);
    expect(
      checkProgramDraft({ ...valid, classMin: 1 }, 'create').classMax,
    ).toBeDefined();
  });
});
