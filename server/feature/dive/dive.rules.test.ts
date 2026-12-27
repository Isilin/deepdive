import { describe, expect, it } from 'vite-plus/test';

import {
  areMemberRoles,
  byName,
  cpuChoices,
  defaultRoles,
  managesDive,
  storageUsed,
  successorsOf,
} from './dive.rules.js';

describe('defaultRoles', () => {
  it('takes the lead and one place', () => {
    expect(defaultRoles(['chef', 'offensif', 'soutien'], [])).toEqual([
      'chef',
      'offensif',
    ]);
    expect(defaultRoles(['offensif', 'soutien', 'chef'], [])).toEqual([
      'chef',
      'offensif',
    ]);
    expect(defaultRoles(['soutien', 'defensif'], [])).toEqual(['soutien']);
    expect(defaultRoles([], [])).toEqual([]);
  });

  it('proposes one leader and one operator per dive', () => {
    expect(
      defaultRoles(['chef', 'operateur', 'soutien'], ['chef', 'operateur']),
    ).toEqual(['soutien']);
    // Several scouts are fine.
    expect(defaultRoles(['eclaireur'], ['eclaireur'])).toEqual(['eclaireur']);
  });

  it('leaves the operator out of the Matrix', () => {
    expect(defaultRoles(['operateur', 'eclaireur'], [])).toEqual(['operateur']);
    expect(defaultRoles(['chef', 'operateur', 'soutien'], [])).toEqual([
      'chef',
      'soutien',
    ]);
  });
});

it('holds one place, the lead on top of it, the operator apart', () => {
  for (const roles of [
    [],
    ['chef'],
    ['operateur'],
    ['soutien'],
    ['chef', 'soutien'],
  ] as const) {
    expect(areMemberRoles(roles), roles.join()).toBe(true);
  }
  for (const roles of [
    ['soutien', 'defensif'],
    ['soutien', 'chef'],
    ['chef', 'operateur'],
    ['operateur', 'soutien'],
    ['chef', 'chef'],
    ['chef', 'soutien', 'mobilite'],
  ] as const) {
    expect(areMemberRoles(roles), roles.join()).toBe(false);
  }
});

it('finds who can lead after someone', () => {
  const team = [
    { dreadcastId: '1', roles: ['chef'] as const },
    { dreadcastId: '2', roles: ['operateur'] as const },
    { dreadcastId: '3', roles: [] },
  ];
  expect(successorsOf(team, '1')).toEqual([team[2]]);
  expect(successorsOf(team.slice(0, 2), '1')).toEqual([]);
});

it('lets the leader and the operator run the dive', () => {
  expect(managesDive(['offensif', 'chef'])).toBe(true);
  expect(managesDive(['operateur'])).toBe(true);
  expect(managesDive(['eclaireur', 'soutien'])).toBe(false);
  expect(managesDive([])).toBe(false);
});

it('counts the implant only', () => {
  expect(
    storageUsed([
      { location: 'embarque', class: 3 },
      { location: 'embarque', class: 2 },
      { location: 'stocke', class: 4 },
    ]),
  ).toBe(5);
});

describe('cpuChoices', () => {
  const program = {
    class: 2,
    classMin: null,
    classMax: null,
    variableCpu: false,
  };

  it('is the class, unless the CPU is variable', () => {
    expect(cpuChoices(program)).toEqual([2]);
    // A range is only indicative.
    expect(cpuChoices({ ...program, classMin: 1, classMax: 3 })).toEqual([2]);
    expect(
      cpuChoices({ ...program, classMin: 1, classMax: 3, variableCpu: true }),
    ).toEqual([1, 2, 3]);
    expect(cpuChoices({ ...program, variableCpu: true })).toEqual([1, 2, 3, 4]);
  });
});

it('sorts the names as a French reader would', () => {
  const names = ['Zone', 'Lame', 'écran', 'Dôme'];
  expect(
    byName(names.map((name) => ({ name }))).map(({ name }) => name),
  ).toEqual(['Dôme', 'écran', 'Lame', 'Zone']);
});
