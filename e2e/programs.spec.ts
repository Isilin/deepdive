import { expect, test, type Page } from '@playwright/test';

import { signInAsNewPlayer } from './session';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

/** The panel beside the page. */
const sheet = (page: Page, name: string) =>
  page.getByRole('dialog', { name, exact: true });

const createProgram = async (page: Page, name: string) => {
  await page.goto('/programmes/nouveau');
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await page.getByLabel('Type', { exact: true }).selectOption('Killer');
  await page.getByLabel(/^Classe/).selectOption('II');
  await page.getByLabel(/^Effet/).fill('Coupe la liaison.');
  await page.getByRole('button', { name: 'Créer le programme' }).click();
  await expect(sheet(page, name)).toBeVisible();
};

test('the shared catalogue holds the imported programs, and filters them', async ({
  page,
  context,
  request,
}, testInfo) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/programmes');
  const rows = page.locator('main li');
  await expect.poll(() => rows.count()).toBeGreaterThanOrEqual(59);

  // Key by key: the filter lives in the address.
  const search = page.getByLabel('Chercher un programme');
  await search.pressSequentially('ecuil');
  for (let step = 0; step < 3; step += 1) {
    await search.press('ArrowLeft');
  }
  await search.pressSequentially('ure');
  await expect(search).toHaveValue('ecureuil');
  await expect(rows).toHaveCount(2);
  // Folded on a phone, which says how many are set.
  const more = page.getByRole('button', { name: /^Filtres/ });
  if (testInfo.project.name === 'phone') {
    await more.click();
  }
  await page
    .getByLabel('Auteur', { exact: true })
    .selectOption('Ollivia Astra');
  await expect(rows).toHaveCount(1);
  if (testInfo.project.name === 'phone') {
    await expect(more).toHaveText('Filtres (1)');
  } else {
    await expect(more).toHaveCount(0);
  }

  // The address keeps the filters.
  await page.reload();
  await expect(rows).toHaveCount(1);
  await rows.getByRole('link').click();
  await expect(sheet(page, 'SQRL')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Corriger' })).toHaveCount(0);
  // The panel is in the address, and going back closes it.
  await page.reload();
  await expect(sheet(page, 'SQRL')).toBeVisible();
  await page.goBack();
  await expect(sheet(page, 'SQRL')).toHaveCount(0);
  await expect(rows).toHaveCount(1);
  await rows.getByRole('link').click();
  await page.keyboard.press('Escape');
  await expect(sheet(page, 'SQRL')).toHaveCount(0);
  await expect(rows.getByRole('link')).toBeFocused();

  await page.getByLabel('Chercher un programme').fill('zzz');
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect.poll(() => rows.count()).toBeGreaterThanOrEqual(59);
});

test('a list is sorted by its columns', async ({
  page,
  context,
  request,
}, testInfo) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/programmes');
  const first = page.locator('main li').first();
  if (testInfo.project.name === 'phone') {
    await page.getByLabel('Trier par', { exact: true }).selectOption('classe');
    await page
      .getByRole('button', { name: 'Ordre croissant, inverser' })
      .click();
  } else {
    await page.getByRole('button', { name: 'Trier par : Classe' }).click();
    await expect(first).toContainText('Classe I');
    await page
      .getByRole('button', { name: 'Trier par : Classe, croissant' })
      .click();
  }
  await expect(page).toHaveURL('/programmes?tri=-classe');
  await expect(first).toContainText(/Classe (IV|V)/);
  await page.reload();
  await expect(first).toContainText(/Classe (IV|V)/);
});

test('an author writes a program, then its next version', async ({
  page,
  context,
  request,
}) => {
  const player = await signInAsNewPlayer(context, request);
  const name = `Lame ${player.dreadcastId}`;

  await page.goto('/programmes/nouveau');
  await page.getByRole('button', { name: 'Créer le programme' }).click();
  await expect(page.getByText('Nommez le programme.')).toBeVisible();
  await expect(page.getByLabel('Nom', { exact: true })).toBeFocused();

  await createProgram(page, name);
  await page.getByRole('link', { name: 'Nouvelle version' }).click();
  await expect(page.getByLabel('Numéro de version')).toHaveValue('V2');
  await page.getByLabel(/^Classe/).selectOption('III');
  await page
    .getByLabel(/^Ce que cette version change/)
    .fill('Une classe de plus.');
  await page.getByRole('button', { name: 'Publier la version' }).click();

  await expect(page.getByText('Killer, classe III, V2')).toBeVisible();
  const opened = sheet(page, name);
  await opened.getByText(/^V1/).click();
  await expect(opened.getByText('Coupe la liaison.')).toHaveCount(2);

  await page.getByRole('button', { name: 'Supprimer le programme' }).click();
  await page
    .getByRole('dialog', { name: /^Supprimer/ })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Aucun programme à vous' }),
  ).toBeVisible();
});

test('a personal program is given, then taken back', async ({
  page,
  context,
  request,
  browser,
}) => {
  const friendContext = await browser.newContext();
  const friend = await signInAsNewPlayer(friendContext, request);
  const player = await signInAsNewPlayer(context, request);
  const name = `Secret ${player.dreadcastId}`;
  await createProgram(page, name);
  const url = page.url();

  const friendPage = await friendContext.newPage();
  await friendPage.goto(url);
  await expect(
    friendPage.getByRole('heading', { name: 'Programme introuvable' }),
  ).toBeVisible();

  await page.getByLabel('Donner à un plongeur').fill(friend.dreadcastId);
  await page.getByRole('option', { name: friend.name }).click();
  await expect(
    page.getByRole('button', { name: `Reprendre à ${friend.name}` }),
  ).toBeVisible();
  await friendPage.goto('/programmes?vue=miens');
  await expect(friendPage.getByRole('link', { name })).toContainText('Donné');

  await page
    .getByRole('button', { name: `Reprendre à ${friend.name}` })
    .click();
  await expect(
    page.getByRole('button', { name: `Reprendre à ${friend.name}` }),
  ).toHaveCount(0);
  await friendPage.reload();
  await expect(
    friendPage.getByRole('heading', { name: 'Aucun programme à vous' }),
  ).toBeVisible();
  await friendContext.close();
});

test('leaving a form asks before losing what was typed', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/programmes/nouveau');
  await page.getByLabel('Nom', { exact: true }).fill('Brouillon');
  await page.getByRole('link', { name: 'Annuler' }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Quitter sans enregistrer ?',
  });
  await dialog.getByRole('button', { name: 'Rester' }).click();
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue(
    'Brouillon',
  );
  await page.getByRole('link', { name: 'Annuler' }).click();
  await dialog.getByRole('button', { name: 'Quitter' }).click();
  await expect(heading(page, 'Programmes')).toBeVisible();
});

test('an admin links an imported author to their account', async ({
  page,
  request,
  browser,
}, testInfo) => {
  // One author per project: they share the server.
  const author = testInfo.project.name === 'phone' ? 'Thalya' : 'Kemelvor';
  const authorContext = await browser.newContext();
  const player = await signInAsNewPlayer(authorContext, request);

  // The local API signs the visitor in as the test admin.
  await page.goto('/programmes');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('link', { name: 'Rattacher les auteurs' }).click();
  await page.getByLabel(`Compte de ${author}`).fill(player.dreadcastId);
  await page.getByRole('option', { name: player.name }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Rattacher' })
    .click();
  await expect(
    page.getByText(`${author} est rattaché à ${player.name}`),
  ).toBeVisible();
  await expect(page.getByLabel(`Compte de ${author}`)).toHaveCount(0);

  const authorPage = await authorContext.newPage();
  await authorPage.goto('/programmes?vue=miens');
  await authorPage.locator('main li').getByRole('link').first().click();
  await expect(
    authorPage.getByRole('link', { name: 'Corriger' }),
  ).toBeVisible();
  await authorContext.close();
});
