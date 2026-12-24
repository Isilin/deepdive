import { describe, expect, it } from 'vite-plus/test';

import { defaultRoles, managesDive, storageUsed } from './dive.rules.js';

describe('defaultRoles', () => {
  it('takes the first two specialties', () => {
    expect(defaultRoles(['chef', 'offensif', 'soutien'], [])).toEqual([
      'chef',
      'offensif',
    ]);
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
