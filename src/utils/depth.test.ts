import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { depthOf, transitionBetween } from './depth';

const reduceMotion = (matches: boolean) =>
  vi.stubGlobal('window', { matchMedia: () => ({ matches }) });

afterEach(() => vi.unstubAllGlobals());

describe('depthOf', () => {
  it('counts what is under a place of the menu', () => {
    expect(depthOf('/')).toBe(0);
    expect(depthOf('/programmes')).toBe(0);
    expect(depthOf('/plongees/1')).toBe(1);
    expect(depthOf('/plongees/1/chargement/2/')).toBe(3);
  });
});

describe('transitionBetween', () => {
  it('says which way the page goes', () => {
    reduceMotion(false);
    expect(transitionBetween('/', '/plongees/1')).toEqual(['deeper']);
    expect(transitionBetween('/plongees/1', '/')).toEqual(['higher']);
    expect(transitionBetween('/', '/programmes')).toEqual(['across']);
  });

  it('stays still on the same page, at first, or if motion is unwanted', () => {
    reduceMotion(false);
    expect(transitionBetween('/', '/')).toBe(false);
    expect(transitionBetween(undefined, '/')).toBe(false);
    reduceMotion(true);
    expect(transitionBetween('/', '/plongees/1')).toBe(false);
  });
});
