import { expect, test } from '@playwright/test';

import { signInAsNewPlayer } from './session';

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
  await page.getByRole('button', { name: 'Enregistrer ma fiche' }).click();
  await expect(page.getByLabel('Persona', { exact: true })).toBeFocused();
  await expect(page.getByText(/^Entrez un nombre entier/)).toBeVisible();

  await page.getByLabel('Persona', { exact: true }).fill(persona);
  await page.getByLabel('Éclaireur').check();
  await page.getByLabel('UBA naturels').fill('225');
  await page.getByLabel('Bonus d’équipement').fill('30');
  // Computed while typing: 255 with the equipment, 225 without.
  await expect(page.getByText('UBA total : 255')).toBeVisible();
  await expect(page.getByText('5 classes')).toBeVisible();
  await expect(page.getByText('3 classes')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer ma fiche' }).click();

  const sheet = page.getByRole('dialog', { name: player.name });
  await expect(sheet.getByText(persona)).toBeVisible();
  await page.getByRole('link', { name: 'Modifier ma fiche' }).click();
  await expect(page.getByLabel('Éclaireur')).toBeChecked();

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
  await other.close();
});

test('nobody else can change a sheet', async ({ page, context, request }) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/plongeurs/00003');
  await expect(page.getByRole('dialog', { name: 'Chef test' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Modifier/ })).toHaveCount(0);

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
