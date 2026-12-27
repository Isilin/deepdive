import { describe, expect, it } from 'vite-plus/test';

import { checkDiverDraft, parseUba } from './diver.draft';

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
  const draft = { persona: ' v4r ', avatarUrl: '', naturalUba: '180' };

  it('gives what to send', () => {
    expect(checkDiverDraft(draft, true)).toEqual({
      payload: {
        naturalUba: 180,
        identity: { persona: 'v4r', avatarUrl: null },
      },
    });
    expect(checkDiverDraft({ ...draft, persona: ' ' }, true)).toMatchObject({
      payload: { identity: { persona: null } },
    });
  });

  it('says nothing of a persona the caller does not know', () => {
    expect(checkDiverDraft(draft, false)).toEqual({
      payload: { naturalUba: 180 },
    });
  });

  it('names every problem at once', () => {
    const result = checkDiverDraft(
      {
        persona: 'x'.repeat(61),
        avatarUrl: 'http://exemple.fr/a.png',
        naturalUba: 'x',
      },
      true,
    );
    expect('errors' in result && Object.keys(result.errors)).toEqual([
      'persona',
      'avatarUrl',
      'naturalUba',
    ]);
  });
});
