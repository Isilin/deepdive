import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

import { accept, signInAsNewPlayer } from './session';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const confirm = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
const journal = (page: Page) => page.getByRole('list', { name: 'Journal' });

const expectNoOverflow = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);

const joinAsAnother = async (browser: Browser, request: APIRequestContext) => {
  const context = await browser.newContext();
  const player = await signInAsNewPlayer(context, request);
  return { page: await context.newPage(), player };
};

const launch = async (
  page: Page,
  dive: string,
  guest?: { page: Page; player: { name: string } },
) => {
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill(dive);
  await page.getByLabel(/^Briefing/).fill('Entrée par le conduit');
  await button(page, 'Créer la plongée').click();
  await expect(heading(page, dive)).toBeVisible();
  if (guest) {
    const { name } = guest.player;
    await page.getByLabel('Inviter un plongeur').fill(name);
    await page.getByRole('option', { name }).click();
    await expect(
      page.getByRole('list', { name: 'Invitations' }).getByText(name),
    ).toBeVisible();
    await accept(guest.page, dive);
  }
  await button(page, 'Lancer la plongée').click();
  await confirm(page, 'Lancer');
  await expect(page.getByRole('timer')).toBeVisible();
};

const close = async (page: Page) => {
  await button(page, 'Clôturer').click();
  await confirm(page, 'Clôturer');
  await expect(page.getByRole('heading', { name: 'Bilan' })).toBeVisible();
};

test('a dive is closed, told, shared, then the link is cut', async ({
  page,
  context,
  request,
  browser,
}) => {
  test.slow();
  const chief = await signInAsNewPlayer(context, request);
  const diver = await joinAsAnother(browser, request);
  await launch(page, 'Retour', diver);
  await page
    .getByRole('button', { name: `Retirer 1 PV à ${chief.name}` })
    .click();
  await expect(page.getByText(/tombe à 2 PV/)).toBeVisible();

  await diver.page.goto(page.url());
  await expect(diver.page.getByRole('timer')).toBeVisible();
  await expect(button(diver.page, 'Clôturer')).toHaveCount(0);

  await expectNoOverflow(page);
  await close(page);
  // Everyone leaves the live screen.
  await expect(
    diver.page.getByRole('heading', { name: 'Bilan' }),
  ).toBeVisible();
  await expect(
    diver.page.getByText('Pas de compte rendu pour l’instant.'),
  ).toBeVisible();
  await expect(button(diver.page, 'Créer un lien')).toHaveCount(0);

  await expect(journal(page).getByRole('listitem')).toHaveText([
    /lance la plongée$/,
    /tombe à 2 PV$/,
    /clôture la plongée$/,
  ]);
  await page.getByLabel('Lignes du journal').selectOption(chief.name);
  await expect(journal(page).getByRole('listitem')).toHaveCount(1);
  await page.getByLabel('Lignes du journal').selectOption(diver.player.name);
  await expect(page.getByText('Rien au journal')).toBeVisible();

  await button(page, 'Rédiger le compte rendu').click();
  await page.getByLabel('Ce qu’il faut retenir').fill('Fichier ramené.');
  await button(page, 'Annuler').click();
  await button(page, 'Continuer à écrire').click();
  await button(page, 'Enregistrer').click();
  await expect(page.getByText('Fichier ramené.')).toBeVisible();
  await expect(diver.page.getByText('Fichier ramené.')).toBeVisible({
    timeout: 10_000,
  });

  await button(page, 'Créer un lien').click();
  const link = await page.getByLabel('Lien de lecture').inputValue();
  await expectNoOverflow(page);

  // Without an account.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(heading(visitor, 'Retour')).toBeVisible();
  await expect(visitor.getByText('Fichier ramené.')).toBeVisible();
  await expect(journal(visitor).getByRole('listitem')).toHaveCount(3);
  await expect(visitor.getByRole('navigation')).toHaveCount(0);
  await expect(visitor.getByText('Entrée par le conduit')).toHaveCount(0);
  await expect(button(visitor, 'Organiser')).toHaveCount(0);
  await expect(visitor.locator('meta[name=robots]')).toHaveAttribute(
    'content',
    'noindex',
  );
  await expectNoOverflow(visitor);

  await button(page, 'Couper le lien').click();
  await confirm(page, 'Couper le lien');
  await expect(button(page, 'Créer un lien')).toBeVisible();
  await visitor.reload();
  await expect(
    visitor.getByRole('heading', { name: 'Ce lien ne mène plus à rien' }),
  ).toBeVisible();
  // The way to the app asks who they are.
  await visitor.getByRole('link', { name: 'Ouvrir DC DeepDive' }).click();
  await expect(heading(visitor, 'Identifiez-vous')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Terminées' })).toBeVisible();
  await visitor.context().close();
  await diver.page.context().close();
});

test('a dive closed too soon is reopened, and one is deleted', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await launch(page, 'Trop tôt');
  await close(page);
  await button(page, 'Organiser').click();
  await page.getByRole('menuitem', { name: 'Rouvrir la plongée' }).click();
  await confirm(page, 'Rouvrir');
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByText(/rouvre la plongée/)).toBeVisible();

  await close(page);
  await expect(journal(page).getByRole('listitem')).toHaveCount(4);
  await button(page, 'Organiser').click();
  await page.getByRole('menuitem', { name: 'Supprimer la plongée' }).click();
  await confirm(page, 'Supprimer');
  await expect(
    page.getByRole('heading', { name: 'Aucune plongée au journal' }),
  ).toBeVisible();
});

test('a report is not lost by leaving the page', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await launch(page, 'Brouillon');
  await close(page);
  await button(page, 'Rédiger le compte rendu').click();
  await page.getByLabel('Ce qu’il faut retenir').fill('À finir');
  await page.getByRole('link', { name: 'Programmes' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' }),
  ).toBeVisible();
  await button(page, 'Rester').click();
  await expect(page.getByLabel('Ce qu’il faut retenir')).toHaveValue('À finir');
});
