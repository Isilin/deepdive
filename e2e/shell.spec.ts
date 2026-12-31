import { expect, test } from '@playwright/test';

import { signInAsNewPlayer } from './session';

const heading = { level: 1 } as const;

test('a visitor signs in and comes back to the page they wanted', async ({
  page,
}) => {
  await page.goto('/programmes');
  await expect(
    page.getByRole('heading', { ...heading, name: 'Identifiez-vous' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);

  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Programmes' }),
  ).toBeVisible();
  await expect(page).toHaveURL('/programmes');
  await expect(page).toHaveTitle('Programmes · DC DeepDive');

  await page.getByRole('button', { name: 'Compte de Admin test' }).click();
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Identifiez-vous' }),
  ).toBeVisible();
});

test('the menu leads to the four places of the app', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Menu principal' });

  for (const name of ['Équipes', 'Programmes', 'Plongeurs', 'Plongées']) {
    const entry = menu.getByRole('link', { name });
    await entry.click();
    await expect(page.getByRole('heading', { ...heading, name })).toBeVisible();
    await expect(entry).toHaveAttribute('aria-current', 'page');
    await expect(menu.locator('[aria-current=page]')).toHaveCount(1);
    await expect(entry).toBeInViewport({ ratio: 1 });
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a dead link keeps the menu', async ({ page, context, request }) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/nulle-part');
  await expect(
    page.getByRole('heading', { ...heading, name: 'Page introuvable' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Retour aux plongées' }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Plongées' }),
  ).toBeVisible();
});

test('a silent server is not a sign-out', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/plongeurs');
  await expect(page.getByRole('alert')).toContainText('Liaison coupée');

  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Plongeurs' }),
  ).toBeVisible();
});

test('the test accounts switch in one click', async ({ page }) => {
  await page.goto('/');
  const open = () =>
    page.getByRole('button', { name: 'Comptes de test' }).click();
  const dialog = page.getByRole('dialog', { name: 'Comptes de test' });

  await open();
  await dialog.getByRole('button', { name: /^Chef test/ }).click();
  await expect(
    page.getByRole('button', { name: 'Compte de Chef test' }),
  ).toBeVisible();

  await open();
  await expect(
    dialog.getByRole('button', { name: /^Chef test/ }),
  ).toHaveAttribute('aria-current', 'true');
  await dialog.getByRole('button', { name: /^Visiteur/ }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Identifiez-vous' }),
  ).toBeVisible();
});

test('a refused sign-in says so and lets try again', async ({ page }) => {
  await page.goto('/?connexion=echec');
  await expect(
    page.getByRole('heading', { ...heading, name: 'Connexion refusée' }),
  ).toBeVisible();
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(
    page.getByRole('heading', { ...heading, name: 'Plongées' }),
  ).toBeVisible();
});

test('a closed sheet is not met again by going back', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/');
  await page.getByRole('link', { name: 'Programmes' }).click();
  await page.getByRole('link', { name: /^Raven/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/\/programmes$/);
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Plongées' }),
  ).toBeVisible();
});

test('a lost connection is said on any page, then forgotten', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Coupure');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Coupure' }),
  ).toBeVisible();
  await page.route('**/api/dives/*', (route) => route.abort());
  const lost = page.getByText('Connexion perdue.');
  await expect(lost).toBeVisible({ timeout: 15_000 });
  await page.unroute('**/api/dives/*');
  await expect(lost).toHaveCount(0, { timeout: 15_000 });
});
