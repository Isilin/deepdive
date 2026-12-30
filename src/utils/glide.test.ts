import { describe, expect, it } from 'vite-plus/test';

import { glideFrom } from './glide';

describe('glideFrom', () => {
  it('starts a line where it was', () => {
    expect(glideFrom(40, 0)).toBe(40);
    expect(glideFrom(0, 40)).toBe(-40);
    expect(glideFrom(40, 40)).toBe(0);
  });

  it('never crosses the page', () => {
    expect(glideFrom(2000, 0)).toBe(72);
    expect(glideFrom(0, 2000)).toBe(-72);
  });
});
