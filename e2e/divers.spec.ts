import { expect, test } from '@playwright/test';

import { addProfile, signInAsNewPlayer } from './session';

test('a player keeps their sheet, and everyone reads it but the persona', async ({
  page,
  context,
  request,
  browser,
}) => {
  const player = await signInAsNewPlayer(context, request);
  const persona = `Persona ${player.dreadcastId}`;

  await page.goto('/plongeurs');
  await page.getByRole('link', { name: 'Créer ma fiche' }).click();
  await page.getByLabel('UBA naturels').fill('beaucoup');
  await page.getByRole('button', { name: 'Enregistrer la fiche' }).click();
  await expect(page.getByLabel('UBA naturels')).toBeFocused();
  await expect(page.getByText(/^Entrez un nombre entier/)).toBeVisible();
  await page.getByLabel('UBA naturels').fill('225');
  await page.getByLabel(/^Persona/).fill(persona);
  await page.getByRole('button', { name: 'Enregistrer la fiche' }).click();
  await expect(page.getByText('Fiche enregistrée.')).toBeVisible();

  // The first profile is the favorite.
  await page.getByRole('link', { name: 'Ajouter un profil' }).click();
  await expect(page.getByLabel('Profil favori')).toBeDisabled();
  await page.getByLabel('Nom', { exact: true }).fill('Reconnaissance');
  await page.getByLabel('Poste').selectOption('Éclaireur');
  await page.getByLabel('Bonus d’équipement').fill('30');
  // Computed while typing: 255 with the equipment.
  await expect(page.getByText('UBA total : 255')).toBeVisible();
  const catalogue = page.getByRole('region', { name: 'Catalogue' });
  await catalogue.getByLabel('Chercher un programme').fill('Raven');
  await catalogue.getByRole('button', { name: 'Embarquer Raven' }).click();
  await expect(
    page.getByText('2 sur 5').filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Stocker Raven' }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
  const profiles = page.getByRole('list', { name: 'Profils' });
  await expect(
    profiles.getByRole('listitem', { name: 'Reconnaissance' }),
  ).toContainText('UBA total 255, stockage 2 sur 5');

  await addProfile(page, 'Appui', 'Soutien');
  await profiles
    .getByRole('button', { name: 'Mettre Appui en favori' })
    .click();
  await expect(profiles.getByRole('listitem').first()).toContainText(
    'AppuiSoutienFavori',
  );
  await profiles.getByRole('button', { name: 'Supprimer Appui' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(profiles.getByRole('listitem')).toHaveCount(1);
  await expect(profiles).toContainText('Favori');

  await page.goto('/plongeurs');
  await page.getByRole('link', { name: 'Ma fiche' }).click();
  const sheet = page.getByRole('dialog', { name: player.name });
  await expect(sheet.getByText(persona)).toBeVisible();
  await expect(sheet.getByText('Reconnaissance')).toBeVisible();

  await page.goto('/plongeurs');
  await page.getByLabel('Chercher un plongeur').fill(player.dreadcastId);
  const row = page.locator('main li').getByRole('link');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Éclaireur');
  await row.click();
  await expect(page).toHaveURL(`/plongeurs?plongeur=${player.dreadcastId}`);

  const other = await browser.newContext();
  await signInAsNewPlayer(other, request);
  const reader = await other.newPage();
  // A link from before the panel.
  await reader.goto(`/plongeurs/${player.dreadcastId}`);
  await expect(reader.getByRole('dialog', { name: player.name })).toBeVisible();
  await expect(reader.getByText('5 classes')).toBeVisible();
  await expect(reader.getByText(persona)).toHaveCount(0);
  await expect(reader.getByText('Reconnaissance')).toHaveCount(0);
  await other.close();
});

test('nobody else can change a sheet', async ({ page, context, request }) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/plongeurs/00003');
  await expect(page.getByRole('dialog', { name: 'Chef test' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Modifier/ })).toHaveCount(0);

  // Neither by its address.
  await page.goto('/plongeurs/00003/modifier');
  await expect(
    page.getByRole('heading', { name: 'Lecture seule' }),
  ).toBeVisible();

  await page.goto('/plongeurs/00006');
  await expect(
    page.getByRole('heading', { name: 'Aucune fiche à cette adresse' }),
  ).toBeVisible();
});

test('no page is wider than the screen', async ({ page, context, request }) => {
  await signInAsNewPlayer(context, request);
  for (const path of [
    '/programmes',
    '/programmes/nouveau',
    '/plongeurs',
    '/plongeurs/00003',
    '/plongeurs/ma-fiche',
    '/plongeurs/00003/modifier',
    '/plongees/nouvelle',
    '/equipes',
    '/equipes/nouvelle',
  ]) {
    await page.goto(path);
    await expect(page.locator('main h2, main li').first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
