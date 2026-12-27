import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

import { accept, addProfile, keepSheet, signInAsNewPlayer } from './session';

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

/** Another player in a browser of their own, beside the one of the test. */
const joinAsAnother = async (browser: Browser, request: APIRequestContext) => {
  const context = await browser.newContext();
  const player = await signInAsNewPlayer(context, request);
  return { page: await context.newPage(), player };
};

const createDive = async (page: Page, name: string) => {
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(heading(page, name)).toBeVisible();
};

const guest = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Invitations' })
    .getByRole('listitem', { name });

const invite = async (page: Page, name: string) => {
  await page.getByLabel('Inviter un plongeur').fill(name);
  await page.getByRole('option', { name }).click();
};

const card = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Équipe' })
    .getByRole('listitem', { name, exact: true });

const expectNoOverflow = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);

test('a dive is written, dated and corrected', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Aucune plongée au journal' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Nouvelle plongée' }).click();
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(page.getByLabel('Nom', { exact: true })).toBeFocused();
  await expect(page.getByText('Nommez la plongée.')).toBeVisible();

  await page.getByLabel('Nom', { exact: true }).fill('Archives');
  await page.getByLabel(/^Date et heure/).fill('2099-03-14T21:30');
  await page.getByLabel(/^Objectif/).fill('Ramener le registre.');
  await page.getByLabel(/^Briefing/).fill('Entrée nord.\nRepli au signal.');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(heading(page, 'Archives')).toBeVisible();
  await expect(page.getByText('Entrée nord.')).toBeVisible();
  await expect(
    page.getByText('samedi 14 mars 2099 à 21:30').first(),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Modifier la plongée' }).click();
  await expect(page.getByLabel(/^Date et heure/)).toHaveValue(
    '2099-03-14T21:30',
  );
  await page.getByLabel(/^Date et heure/).fill('');
  await page.getByRole('button', { name: 'Enregistrer la plongée' }).click();
  await expect(page.getByText('Date à fixer').first()).toBeVisible();

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Date à fixer' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /^Archives/ }).click();

  await page.getByRole('button', { name: 'Supprimer la plongée' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(heading(page, 'Plongées')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Archives/ })).toHaveCount(0);
});

test('the team, its places and its loadouts', async ({
  page,
  context,
  request,
  browser,
}) => {
  test.slow();
  const chief = await signInAsNewPlayer(context, request);
  const diver = await joinAsAnother(browser, request);
  const { name } = diver.player;
  const persona = `Raie ${diver.player.dreadcastId}`;
  await keepSheet(diver.page, persona, 'Éclaireur');

  await createDive(page, 'Descente');
  const diveUrl = page.url();
  // Not in the team: the dive does not exist.
  await diver.page.goto(diveUrl);
  await expect(
    diver.page.getByRole('heading', { name: 'Plongée introuvable' }),
  ).toBeVisible();

  await invite(page, name);
  await expect(guest(page, name)).toContainText('En attente');
  // They read what it is about, not the briefing nor the rest.
  await diver.page.goto('/');
  await expect(
    diver.page.getByText(`Invitation de ${chief.name}`),
  ).toBeVisible();
  await expect(diver.page.getByText('Votre poste : Éclaireur')).toBeVisible();
  await expectNoOverflow(diver.page);
  await diver.page.getByRole('button', { name: 'Refuser Descente' }).click();
  await expect(diver.page.getByText(/^Invitation de/)).toHaveCount(0);
  await expect(guest(page, name)).toContainText('Refusée', { timeout: 10_000 });
  await expectNoOverflow(page);
  await page
    .getByRole('button', { name: `Inviter ${name} de nouveau` })
    .click();
  await accept(diver.page, 'Descente');
  const row = card(page, name);
  await expect(row.getByLabel(`Poste de ${name}`)).toHaveValue('eclaireur', {
    timeout: 10_000,
  });
  await expect(page.getByText(persona)).toHaveCount(0);
  // Their sheet opens beside the dive.
  await row.getByRole('link', { name }).click();
  await expect(page.getByRole('dialog', { name })).toContainText('UBA total');
  await expectNoOverflow(page);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row).toBeVisible();
  // One leader: taking the lead relieves the former one.
  const lead = (player: string) =>
    page.getByRole('checkbox', { name: `Chef de plongée : ${player}` });
  await lead(chief.name).check();
  await lead(name).check();
  await expect(lead(chief.name)).not.toBeChecked();
  await expect(row.getByLabel(`Poste de ${name}`)).toHaveValue('eclaireur');
  await lead(chief.name).check();
  await expect(lead(name)).not.toBeChecked();
  // The operator does nothing else: someone takes the lead after them.
  const own = page.getByLabel(`Poste de ${chief.name}`);
  await own.selectOption('operateur');
  const dialog = page.getByRole('dialog', { name: 'Passer le rôle de chef' });
  const pass = dialog.getByRole('button', { name: 'Passer le rôle' });
  await expect(pass).toBeDisabled();
  await dialog.getByLabel('Nouveau chef de plongée').selectOption(name);
  await expectNoOverflow(page);
  await pass.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Hors de la Matrice')).toBeVisible();
  await expect(lead(chief.name)).toBeDisabled();
  await expect(lead(name)).toBeChecked();
  await lead(name).uncheck();
  await expect(lead(name)).not.toBeChecked();

  // The diver takes a program of class II, then a second one.
  await diver.page.goto('/');
  await diver.page.getByRole('link', { name: /^Descente/ }).click();
  await expect(
    diver.page.getByRole('link', { name: 'Modifier la plongée' }),
  ).toHaveCount(0);
  await diver.page
    .getByRole('link', { name: 'Choisir les programmes' })
    .click();
  const catalogue = diver.page.getByRole('region', { name: 'Catalogue' });
  await catalogue.getByLabel('Chercher un programme').fill('Neon Edge');
  await catalogue
    .getByRole('button', { name: 'Embarquer Neon Edge', exact: true })
    .click();
  await expect(catalogue.getByText('Embarqué', { exact: true })).toBeVisible();
  await catalogue.getByLabel('Chercher un programme').fill('Raven');
  await catalogue.getByRole('button', { name: 'Embarquer Raven' }).click();
  await expect(
    diver.page.getByText('Dépassé de 1').filter({ visible: true }).first(),
  ).toBeVisible();
  await expectNoOverflow(diver.page);
  await diver.page.getByRole('link', { name: 'Retour à la plongée' }).click();
  await expect(
    diver.page.getByText(`${name} dépasse son stockage de 1 classe.`),
  ).toBeVisible();

  // Another profile takes the place of that loadout, once confirmed.
  await addProfile(diver.page, 'Repli', 'Mobilité', '101');
  await diver.page.goto(diveUrl);
  const profile = diver.page.getByLabel(`Profil de ${name}`);
  await profile.selectOption('Repli (Mobilité)');
  await expectNoOverflow(diver.page);
  await diver.page.getByRole('button', { name: 'Remplacer' }).click();
  await expect(diver.page.getByText('Profil non favori')).toBeVisible();
  await expect(diver.page.getByText('0 sur 5')).toBeVisible();
  await profile.selectOption('Principal (Éclaireur)');
  await expect(diver.page.getByText('Profil non favori')).toHaveCount(0);
  await diver.page
    .getByRole('link', { name: 'Choisir les programmes' })
    .click();
  for (const program of ['Neon Edge', 'Raven']) {
    await catalogue.getByLabel('Chercher un programme').fill(program);
    await catalogue
      .getByRole('button', { name: `Embarquer ${program}`, exact: true })
      .click();
    await expect(
      catalogue.getByText('Embarqué', { exact: true }),
    ).toBeVisible();
  }

  // The operator sees it and moves one to the storage.
  await page.reload();
  await row.getByRole('button', { name: 'Stocker Raven' }).click();
  await expect(
    row.getByRole('button', { name: 'Embarquer Raven' }),
  ).toBeVisible();
  await expect(row.getByText('2 sur 3')).toBeVisible();
  await expectNoOverflow(page);
  // They correct the sheet, signed; the persona waits for the dive.
  await row.getByRole('link', { name, exact: true }).click();
  await page.getByRole('link', { name: 'Modifier la fiche' }).click();
  await expect(page.getByText('Sa persona est secrète')).toBeVisible();
  await expect(page.getByText(persona)).toHaveCount(0);
  await page.getByLabel('UBA naturels').fill('201');
  await page.getByRole('button', { name: 'Enregistrer la fiche' }).click();
  await expect(
    page.getByText(`${chief.name} a modifié la fiche`),
  ).toBeVisible();
  await expectNoOverflow(page);
  await page.goto(diveUrl);
  await expect(row.getByText('2 sur 4')).toBeVisible();

  await diver.page.goto(diveUrl);
  await diver.page.getByRole('button', { name: 'Quitter l’équipe' }).click();
  await diver.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Quitter' })
    .click();
  await expect(heading(diver.page, 'Plongées')).toBeVisible();
  await page.reload();
  await expect(card(page, chief.name)).toBeVisible();
  await expect(row).toHaveCount(0);
  await diver.page.context().close();
});

test('a team is kept and dives again', async ({
  page,
  context,
  request,
  browser,
}) => {
  const chief = await signInAsNewPlayer(context, request);
  const other = await joinAsAnother(browser, request);

  // On their list: no invitation between them.
  await other.page.goto('/plongeurs/ma-fiche');
  await other.page.getByLabel('Faire confiance à un joueur').fill(chief.name);
  await other.page.getByRole('option', { name: chief.name }).click();
  await expect(
    other.page.getByRole('list', { name: 'Liste de confiance' }),
  ).toContainText(chief.name);
  await expectNoOverflow(other.page);

  await createDive(page, 'Première');
  await invite(page, other.player.name);
  await card(page, other.player.name)
    .getByLabel(`Poste de ${other.player.name}`)
    .selectOption('defensif');
  await expect(page.getByLabel(`Poste de ${other.player.name}`)).toBeEnabled();
  await page.getByLabel('En faire une équipe').fill('Duo de nuit');
  await page.getByRole('button', { name: 'Créer', exact: true }).click();
  await expect(page.getByText(/^Duo de nuit est dans vos/)).toBeVisible();

  await page.goto('/equipes');
  await page.getByRole('link', { name: /^Duo de nuit/ }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Duo de jour');
  await page.getByRole('button', { name: 'Enregistrer l’équipe' }).click();
  await expect(
    page.getByRole('link', { name: /^Duo de jour 1 en attente/ }),
  ).toBeVisible();
  // Trust is for the dives: a team always asks.
  await other.page.goto('/');
  await expect(
    other.page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Équipes 1 invitation' }),
  ).toBeVisible();
  await accept(other.page, 'Duo de jour', '/equipes');
  await expectNoOverflow(other.page);
  await page.getByRole('link', { name: /^Duo de jour/ }).click();
  await page.getByRole('link', { name: 'Préparer une plongée' }).click();
  await expect(page.getByRole('combobox', { name: /^Équipe/ })).toHaveText(
    /Duo de jour/,
  );
  // Who that is, before the dive exists.
  const preview = page.getByRole('list', { name: 'Équipe Duo de jour' });
  await expect(preview.getByRole('listitem')).toHaveCount(2);
  await expect(preview).toContainText(`${other.player.name}Défensif`);
  await page.getByLabel('Nom', { exact: true }).fill('Seconde');
  await page.getByRole('button', { name: 'Créer la plongée' }).click();
  await expect(card(page, chief.name)).toBeVisible();
  await expect(
    page.getByLabel(`Poste de ${other.player.name}`, { exact: true }),
  ).toHaveValue('defensif');

  // The same before it joins a dive.
  await page.getByLabel('Charger une équipe').selectOption('Duo de jour');
  await expect(preview.getByText('Déjà dans l’équipe')).toHaveCount(2);

  // Read by its members, who may leave it.
  await other.page.goto('/equipes');
  await other.page.getByRole('link', { name: /^Duo de jour/ }).click();
  await expect(
    other.page.getByText(`Équipe menée par ${chief.name}.`),
  ).toBeVisible();
  await other.page.getByRole('button', { name: 'Quitter l’équipe' }).click();
  await other.page
    .getByRole('dialog')
    .getByRole('button', { name: 'Quitter' })
    .click();
  await expect(
    other.page.getByRole('heading', { name: 'Aucune équipe' }),
  ).toBeVisible();
  await other.page.context().close();

  await page.goto('/equipes');
  await page.getByRole('link', { name: /^Duo de jour/ }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Aucune équipe' }),
  ).toBeVisible();
});

test('typing is not lost by leaving a form', async ({
  page,
  context,
  request,
}) => {
  await signInAsNewPlayer(context, request);
  await page.goto('/plongees/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Brouillon');
  await page.getByRole('link', { name: 'Annuler' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL('/plongees/nouvelle');
});
