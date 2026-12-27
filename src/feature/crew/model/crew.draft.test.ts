import { expect, it } from 'vite-plus/test';

import {
  checkCrewDraft,
  givePlaces,
  toCrewDraft,
  toCrewPayload,
} from './crew.draft';

const alice = {
  dreadcastId: '10001',
  name: 'Alice',
  roles: ['chef' as const],
};

it('needs a name and someone in it', () => {
  expect(checkCrewDraft(toCrewDraft())).toEqual({
    name: 'Nommez l’équipe type.',
    members: 'Ajoutez au moins un plongeur.',
  });
  expect(checkCrewDraft({ name: 'x'.repeat(81), members: [alice] })).toEqual({
    name: 'Raccourcissez : 80 caractères au plus.',
  });
  expect(checkCrewDraft({ name: 'Duo', members: [alice] })).toEqual({});
});

it('has one leader: the last one chosen', () => {
  const bob = { dreadcastId: '10002', name: 'Bob', roles: [] };
  expect(givePlaces([alice, bob], bob, ['chef', 'soutien'])).toEqual([
    { ...alice, roles: [] },
    { ...bob, roles: ['chef', 'soutien'] },
  ]);
  expect(givePlaces([alice, bob], bob, ['soutien'])[0]).toBe(alice);
});

it('sends who and where, nothing else', () => {
  expect(toCrewPayload({ name: ' Duo ', members: [alice] })).toEqual({
    name: 'Duo',
    members: [{ dreadcastId: '10001', roles: ['chef'] }],
  });
});
