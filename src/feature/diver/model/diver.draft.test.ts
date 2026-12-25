import { describe, expect, it } from 'vite-plus/test';

import { checkDiverDraft, parseUba, toDiverDraft } from './diver.draft';

describe('parseUba', () => {
  it.each([
    ['', 0],
    [' 220 ', 220],
    ['2000', 2000],
    ['2001', null],
    ['-1', null],
    ['1,5', null],
    ['abc', null],
  ])('reads "%s" as %s', (text, expected) => {
    expect(parseUba(text)).toBe(expected);
  });
});

describe('checkDiverDraft', () => {
  it('gives what to send', () => {
    expect(
      checkDiverDraft({
        ...toDiverDraft(),
        persona: ' v4r ',
        specialties: ['chef'],
        naturalUba: '180',
      }),
    ).toEqual({
      payload: {
        persona: 'v4r',
        avatarUrl: null,
        specialties: ['chef'],
        naturalUba: 180,
        equipmentUba: 0,
      },
    });
  });

  it('names every problem at once', () => {
    const result = checkDiverDraft({
      persona: '',
      avatarUrl: 'http://exemple.fr/a.png',
      specialties: [],
      naturalUba: 'x',
      equipmentUba: '9999',
    });
    expect('errors' in result && Object.keys(result.errors)).toEqual([
      'persona',
      'avatarUrl',
      'naturalUba',
      'equipmentUba',
    ]);
  });
});
