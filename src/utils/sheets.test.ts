import { expect, it } from 'vite-plus/test';

import {
  diverSheet,
  glossarySheet,
  parseSheet,
  programSheet,
  sheetsAfter,
} from './sheets';

it('reads the open sheet from the address', () => {
  expect(parseSheet(programSheet('a1'))).toEqual({ programme: 'a1' });
  expect(parseSheet(diverSheet('12345'))).toEqual({ plongeur: 12345 });
  // Ids are names, not numbers: the zeros count.
  expect(parseSheet(diverSheet('00003'))).toEqual({ plongeur: '00003' });
  expect(parseSheet(glossarySheet)).toEqual({ lexique: true });
  expect(parseSheet({ plongeur: 12345, lexique: true })).toEqual({
    plongeur: 12345,
  });
  expect(parseSheet({ programme: 'a1', plongeur: 12345 })).toEqual({
    programme: 'a1',
  });
  for (const search of [{}, { plongeur: 'moi' }, { programme: 3 }]) {
    expect(parseSheet(search)).toEqual({});
  }
});

it('closing a sheet goes back over all those opened from the page', () => {
  expect(sheetsAfter(undefined, false)).toBe(1);
  expect(sheetsAfter(1, true)).toBe(2);
  // Reached with its sheet open: there is no page alone behind it.
  expect(sheetsAfter(undefined, true)).toBeUndefined();
});
