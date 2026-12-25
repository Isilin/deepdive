import { describe, expect, it } from 'vite-plus/test';

import { isHttpsUrl, matchesSearch } from './text';

describe('matchesSearch', () => {
  it('ignores accents, case and the order of the words', () => {
    expect(matchesSearch('eclair MHYA', ['Flèche Éclair', 'Mhya'])).toBe(true);
    expect(matchesSearch('eclair zoé', ['Flèche Éclair', 'Mhya'])).toBe(false);
    expect(matchesSearch('  ', ['x'])).toBe(true);
  });
});

describe('isHttpsUrl', () => {
  it.each([
    ['https://exemple.fr/a.png', true],
    ['http://exemple.fr/a.png', false],
    ['exemple.fr', false],
    ['javascript:alert(1)', false],
  ])('%s: %s', (text, expected) => {
    expect(isHttpsUrl(text)).toBe(expected);
  });
});
