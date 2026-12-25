import { describe, expect, it } from 'vite-plus/test';

import { diverCpu, diverStorage } from './diver.rules.js';

describe('diverStorage', () => {
  it.each([
    [0, 0],
    [149, 0],
    [150, 3],
    [200, 3],
    [201, 4],
    [250, 4],
    [251, 5],
    [301, 6],
    [351, 7],
    [401, 8],
    [451, 9],
    [500, 9],
    [501, 10],
    [2000, 10],
  ])('gives, for %i UBA with the equipment, %i classes', (uba, classes) => {
    expect(diverStorage({ naturalUba: uba, equipmentUba: 0 })).toBe(classes);
  });

  it('counts the equipment', () => {
    expect(diverStorage({ naturalUba: 140, equipmentUba: 61 })).toBe(4);
  });
});

describe('diverCpu', () => {
  it.each([
    [149, 0],
    [150, 1],
    [179, 1],
    [180, 2],
    [224, 2],
    [225, 3],
    [258, 3],
    [259, 4],
  ])('gives, for %i natural UBA, %i active classes', (uba, classes) => {
    expect(diverCpu({ naturalUba: uba })).toBe(classes);
  });
});
