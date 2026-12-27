import { describe, expect, it } from 'vite-plus/test';

import { checkProfileDraft, toProfileDraft } from './profile.draft';

describe('checkProfileDraft', () => {
  it('gives what to send', () => {
    expect(
      checkProfileDraft({
        ...toProfileDraft(),
        name: ' Appui ',
        role: 'soutien',
      }),
    ).toEqual({
      payload: {
        name: 'Appui',
        role: 'soutien',
        equipmentUba: 0,
        isFavorite: false,
        programs: [],
      },
    });
  });

  it('names every problem at once', () => {
    const result = checkProfileDraft({
      ...toProfileDraft(),
      equipmentUba: '1,5',
    });
    expect('errors' in result && Object.keys(result.errors)).toEqual([
      'name',
      'equipmentUba',
    ]);
  });
});
